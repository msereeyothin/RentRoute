import type { Express, Request, Response } from "express";
import { CommuteCacheModel } from "./model.js";
import DestinationsDao, { type TravelMode } from "../destinations/dao.js";
import BuildingsDao from "../buildings/dao.js";
import { getPlaceDetails } from "../services/geoapify.js";
import {
  computeOneWayMinutesMultiBatch,
  type TravelTimeSearchTask,
} from "../services/traveltime.js";
import { requireRenter, requireSelf } from "../middleware/auth.js";

export const MAX_COMPARE_BUILDINGS = 5;
export const MAX_ANON_DESTINATIONS = 3;

const VALID_MODES = new Set<TravelMode>(["walk", "bike", "transit", "drive"]);
const MAX_PREVIEW_CACHE_ENTRIES = 500;
const previewCommuteCache = new Map<string, number>();

function makeCoordKey(
  bLat: number,
  bLon: number,
  dLat: number,
  dLon: number,
  mode: TravelMode
): string {
  return `${bLat.toFixed(4)},${bLon.toFixed(4)}->${dLat.toFixed(4)},${dLon.toFixed(4)}:${mode}`;
}

function setPreviewCache(key: string, minutes: number) {
  if (previewCommuteCache.size >= MAX_PREVIEW_CACHE_ENTRIES) {
    const oldestKey = previewCommuteCache.keys().next().value;
    if (oldestKey !== undefined) previewCommuteCache.delete(oldestKey);
  }
  previewCommuteCache.set(key, minutes);
}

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
        .filter(Boolean); // remove empty strings

      // Get the user's destinations for this operation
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

      // Begin commute fetching sequence
      if (requestedPlaceIds.length > MAX_COMPARE_BUILDINGS) {
        res.status(400).json({
          message: `You can compare at most ${MAX_COMPARE_BUILDINGS} buildings at a time.`,
        });
        return;
      }

      if (requestedPlaceIds.length > 0) {
        const cached = await buildingsDao.findByPlaceIds(requestedPlaceIds);
        const byPlaceId = new Map(cached.map((b) => [b.placeId, b]));

        for (const placeId of requestedPlaceIds) {
          let doc = byPlaceId.get(placeId);
          if (!doc) {
            const remote = await getPlaceDetails(placeId).catch(() => null);
            if (remote) {
              // use geoapify data as source of truth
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
        targetBuildings = saved
          .slice(0, MAX_COMPARE_BUILDINGS)
          .map(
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

  // POST /api/commutes/preview (Public — 1 building, up to 3 destinations, coordinate-cached)
  const previewCommute = async (req: Request, res: Response) => {
    try {
      const { building, destinations } = req.body ?? {};

      const bLat = Number(building?.lat);
      const bLon = Number(building?.lon);
      if (
        !building ||
        typeof building.placeId !== "string" ||
        Number.isNaN(bLat) ||
        Number.isNaN(bLon)
      ) {
        res.status(400).json({ message: "A valid building with coordinates is required." });
        return;
      }

      if (!Array.isArray(destinations) || destinations.length === 0) {
        res.status(400).json({ message: "Add at least 1 destination to calculate commutes." });
        return;
      }

      if (destinations.length > MAX_ANON_DESTINATIONS) {
        res.status(400).json({
          message: `Anonymous preview is limited to ${MAX_ANON_DESTINATIONS} destinations. Sign up for up to 5 saved destinations.`,
        });
        return;
      }

      const normalizedDests: Array<{
        id: string;
        name: string;
        address: string;
        lat: number;
        lon: number;
        tripsPerWeek: number;
        mode: TravelMode;
      }> = [];

      for (let i = 0; i < destinations.length; i += 1) {
        const d = destinations[i];
        const lat = Number(d?.lat);
        const lon = Number(d?.lon);
        const trips = Number(d?.tripsPerWeek);
        const mode = d?.mode as TravelMode;

        if (
          typeof d?.name !== "string" ||
          !d.name.trim() ||
          Number.isNaN(lat) ||
          Number.isNaN(lon) ||
          !Number.isFinite(trips) ||
          trips < 1 ||
          trips > 21 ||
          !VALID_MODES.has(mode)
        ) {
          res.status(400).json({ message: "One or more destinations are invalid." });
          return;
        }

        normalizedDests.push({
          id: typeof d.id === "string" && d.id ? d.id : `anon-d-${i}`,
          name: d.name.trim(),
          address: typeof d.address === "string" ? d.address.trim() : "",
          lat,
          lon,
          tripsPerWeek: Math.round(trips),
          mode,
        });
      }

      // Check coordinate-rounded preview cache first; batch misses by travel mode (<= 3 modes -> 1 TravelTime call)
      const minutesByDestId = new Map<string, number>();
      const missingByMode = new Map<TravelMode, typeof normalizedDests>();

      for (const d of normalizedDests) {
        const key = makeCoordKey(bLat, bLon, d.lat, d.lon, d.mode);
        const cached = previewCommuteCache.get(key);
        if (cached !== undefined) {
          minutesByDestId.set(d.id, cached);
        } else {
          const group = missingByMode.get(d.mode) ?? [];
          group.push(d);
          missingByMode.set(d.mode, group);
        }
      }

      let usedFallback = false;
      let cacheHit = true;

      if (missingByMode.size > 0) {
        cacheHit = false;
        const tasks: TravelTimeSearchTask[] = [];
        for (const [mode, group] of missingByMode.entries()) {
          tasks.push({
            searchId: `preview-${mode}`,
            origin: { id: "preview-origin", lat: bLat, lon: bLon },
            destinations: group.map((d) => ({ id: d.id, lat: d.lat, lon: d.lon })),
            mode,
          });
        }

        const batch = await computeOneWayMinutesMultiBatch(tasks);
        usedFallback = batch.usedFallback;

        for (const [mode, group] of missingByMode.entries()) {
          const result = batch.resultsBySearchId.get(`preview-${mode}`);
          if (!result) continue;
          for (const d of group) {
            const mins = result.minutesByDestId.get(d.id) ?? 10;
            minutesByDestId.set(d.id, mins);
            if (!result.fallbackDestIds.has(d.id)) {
              setPreviewCache(makeCoordKey(bLat, bLon, d.lat, d.lon, mode), mins);
            }
          }
        }
      }

      let weeklyMinutes = 0;
      const breakdown = normalizedDests.map((d) => {
        const oneWayMinutes = minutesByDestId.get(d.id) ?? 0;
        const weeklyForDest = oneWayMinutes * 2 * d.tripsPerWeek;
        weeklyMinutes += weeklyForDest;
        return {
          destinationId: d.id,
          name: d.name,
          address: d.address,
          lat: d.lat,
          lon: d.lon,
          mode: d.mode,
          tripsPerWeek: d.tripsPerWeek,
          oneWayMinutes,
          weeklyMinutes: weeklyForDest,
        };
      });

      res.json({
        ranking: {
          placeId: building.placeId,
          name: typeof building.name === "string" ? building.name : "",
          address: typeof building.address === "string" ? building.address : "",
          lat: bLat,
          lon: bLon,
          weeklyMinutes,
          breakdown,
        },
        usedFallback,
        cacheHit,
      });
    } catch (err) {
      console.error("Preview commute error:", err);
      res.status(500).json({ message: "Unable to calculate preview commute." });
    }
  };

  app.post("/api/commutes/preview", previewCommute);
  app.get(
    "/api/users/:uid/commutes",
    requireRenter,
    requireSelf,
    getCommutes
  );
}
