import type { Express, Request, Response } from "express";
import { CommuteCacheModel } from "./model";
import DestinationsDao, { type TravelMode } from "../destinations/dao";
import BuildingsDao from "../buildings/dao";
import { getPlaceDetails } from "../services/geoapify";
import {
  computeOneWayMinutesMultiBatch,
  type TravelTimeSearchTask,
} from "../services/traveltime";
import { requireRenter, requireSelf } from "../middleware/auth";

export default function CommuteRoutes(app: Express) {
  const destinationsDao = DestinationsDao();
  const buildingsDao = BuildingsDao();

  // GET /api/users/:uid/commutes?buildings=placeId1,placeId2,...
  const getCommutes = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const rawBuildings =
        typeof req.query.buildings === "string" ? req.query.buildings : "";
      const requestedPlaceIds = rawBuildings
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const destinations = await destinationsDao.findByRenter(uid);

      // If no specific buildings param given, default to the renter's saved buildings
      let targetBuildings: Array<{
        _id: unknown;
        placeId: string;
        name: string;
        address: string;
        lat: number;
        lon: number;
      }> = [];

      if (requestedPlaceIds.length > 0) {
        const cached = await buildingsDao.findByPlaceIds(requestedPlaceIds);
        const byPlaceId = new Map(cached.map((b) => [b.placeId, b]));

        for (const placeId of requestedPlaceIds) {
          let doc = byPlaceId.get(placeId);
          if (!doc) {
            const remote = await getPlaceDetails(placeId).catch(() => null);
            if (remote) {
              doc = await buildingsDao.upsertBuilding({
                placeId,
                name: remote.name,
                address: remote.address,
                lat: remote.lat,
                lon: remote.lon,
              });
            }
          }
          if (doc) {
            targetBuildings.push(doc);
          }
        }
      } else {
        const saved = await buildingsDao.getSavedBuildingsByUser(uid);
        targetBuildings = saved.map(
          (s) =>
            s.building as unknown as {
              _id: unknown;
              placeId: string;
              name: string;
              address: string;
              lat: number;
              lon: number;
            }
        );
      }

      if (targetBuildings.length === 0 || destinations.length === 0) {
        res.json({
          destinations,
          rankings: targetBuildings.map((b) => ({
            placeId: b.placeId,
            name: b.name,
            address: b.address,
            lat: b.lat,
            lon: b.lon,
            weeklyMinutes: 0,
            breakdown: [],
          })),
          usedFallback: false,
        });
        return;
      }

      // Load existing CommuteCache entries for all requested (building, destination) pairs
      const buildingIds = targetBuildings.map((b) => b._id);
      const destIds = destinations.map((d) => d._id);
      const cachedRows = await CommuteCacheModel.find({
        building: { $in: buildingIds },
        destination: { $in: destIds },
      }).lean();

      const cacheMap = new Map<string, number>();
      for (const row of cachedRows) {
        const key = `${String(row.building)}:${String(row.destination)}:${row.mode}`;
        cacheMap.set(key, row.minutes);
      }

      // Collect all missing (building, mode) searches so TravelTime can execute up to 10 per HTTP request
      const tasks: TravelTimeSearchTask[] = [];
      const taskMeta = new Map<
        string,
        {
          building: (typeof targetBuildings)[number];
          mode: TravelMode;
          missingDests: typeof destinations;
        }
      >();

      for (const b of targetBuildings) {
        const missingByMode = new Map<TravelMode, typeof destinations>();
        for (const d of destinations) {
          const mode = d.mode as TravelMode;
          const key = `${String(b._id)}:${String(d._id)}:${mode}`;
          if (!cacheMap.has(key)) {
            const group = missingByMode.get(mode) ?? [];
            group.push(d);
            missingByMode.set(mode, group);
          }
        }

        for (const [mode, missingDests] of missingByMode.entries()) {
          const searchId = `s-${String(b._id)}-${mode}`;
          tasks.push({
            searchId,
            origin: { id: `b-${String(b._id)}`, lat: b.lat, lon: b.lon },
            destinations: missingDests.map((d) => ({
              id: `d-${String(d._id)}`,
              lat: d.lat,
              lon: d.lon,
            })),
            mode,
          });
          taskMeta.set(searchId, { building: b, mode, missingDests });
        }
      }

      let usedFallback = false;

      if (tasks.length > 0) {
        const { resultsBySearchId, usedFallback: batchUsedFallback } =
          await computeOneWayMinutesMultiBatch(tasks);
        usedFallback = batchUsedFallback;

        const ops = [];
        for (const [searchId, meta] of taskMeta.entries()) {
          const taskResult = resultsBySearchId.get(searchId);
          if (!taskResult) continue;

          for (const d of meta.missingDests) {
            const destLocationId = `d-${String(d._id)}`;
            const minutes = taskResult.minutesByDestId.get(destLocationId) ?? 10;
            const key = `${String(meta.building._id)}:${String(d._id)}:${meta.mode}`;
            cacheMap.set(key, minutes);

            // Cache every genuine TravelTime result (skip caching fallback estimates)
            if (!taskResult.fallbackDestIds.has(destLocationId)) {
              ops.push({
                updateOne: {
                  filter: {
                    building: meta.building._id,
                    destination: d._id,
                    mode: meta.mode,
                  },
                  update: {
                    $set: { minutes, computedAt: new Date() },
                  },
                  upsert: true,
                },
              });
            }
          }
        }

        if (ops.length > 0) {
          await CommuteCacheModel.bulkWrite(ops);
        }
      }

      // Assemble weekly commute breakdown & rank fastest → slowest
      const rankings = targetBuildings
        .map((b) => {
          let weeklyMinutes = 0;
          const breakdown = destinations.map((d) => {
            const mode = d.mode as TravelMode;
            const key = `${String(b._id)}:${String(d._id)}:${mode}`;
            const oneWayMinutes = cacheMap.get(key) ?? 0;
            const weeklyForDest = oneWayMinutes * 2 * d.tripsPerWeek;
            weeklyMinutes += weeklyForDest;
            return {
              destinationId: String(d._id),
              name: d.name,
              address: d.address,
              lat: d.lat,
              lon: d.lon,
              mode,
              tripsPerWeek: d.tripsPerWeek,
              oneWayMinutes,
              weeklyMinutes: weeklyForDest,
            };
          });

          return {
            placeId: b.placeId,
            name: b.name,
            address: b.address,
            lat: b.lat,
            lon: b.lon,
            weeklyMinutes,
            breakdown,
          };
        })
        .sort((a, b) => a.weeklyMinutes - b.weeklyMinutes);

      res.json({
        destinations,
        rankings,
        usedFallback,
      });
    } catch (err) {
      console.error("Get commutes error:", err);
      res.status(500).json({ message: "Unable to calculate weekly commutes." });
    }
  };

  app.get(
    "/api/users/:uid/commutes",
    requireRenter,
    requireSelf,
    getCommutes
  );
}
