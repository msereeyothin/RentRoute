import type { Express, Request, Response } from "express";
import BuildingsDao from "./dao";
import {
  autocompleteAddress,
  getPlaceDetails,
  searchBuildings,
} from "../services/geoapify";
import {
  requireLandlord,
  requireRenter,
  requireSelf,
} from "../middleware/auth";

export default function BuildingRoutes(app: Express) {
  const dao = BuildingsDao();

  // Helper: ensure a building exists locally (either already cached or fetched from Geoapify)
  async function resolveAndCacheBuilding(
    placeId: string,
    fallbackBody?: Partial<{
      name: string;
      address: string;
      lat: number;
      lon: number;
    }>
  ) {
    const existing = await dao.findByPlaceId(placeId);
    if (existing) return existing;

    const remote = await getPlaceDetails(placeId);
    if (remote) {
      return dao.upsertBuilding({
        // Always key by the requested URL placeId so subsequent lookups match consistently
        placeId,
        name: fallbackBody?.name || remote.name,
        address: fallbackBody?.address || remote.address,
        lat: remote.lat,
        lon: remote.lon,
      });
    }

    if (
      fallbackBody?.name &&
      fallbackBody?.address &&
      typeof fallbackBody.lat === "number" &&
      typeof fallbackBody.lon === "number"
    ) {
      return dao.upsertBuilding({
        placeId,
        name: fallbackBody.name,
        address: fallbackBody.address,
        lat: fallbackBody.lat,
        lon: fallbackBody.lon,
      });
    }

    return null;
  }

  // GET /api/search?criteria=...
  const search = async (req: Request, res: Response) => {
    try {
      const criteria =
        typeof req.query.criteria === "string" ? req.query.criteria.trim() : "";
      if (!criteria) {
        res.json({ criteria: "", center: null, results: [] });
        return;
      }

      const { center, results: remoteResults } = await searchBuildings(criteria);
      const placeIds = remoteResults.map((r) => r.placeId);
      const cachedDocs = await dao.findByPlaceIds(placeIds);
      const cachedByPlaceId = new Map(cachedDocs.map((d) => [d.placeId, d]));

      const currentUser = req.session.currentUser;
      const { saveCountById, unitCountById, savedByCurrentRenter } =
        await dao.getLocalStatsForBuildings(
          cachedDocs.map((d) => d._id),
          currentUser?.role === "RENTER" ? currentUser._id : undefined
        );

      const augmented = remoteResults.map((item) => {
        const local = cachedByPlaceId.get(item.placeId);
        const localId = local ? String(local._id) : null;
        const landlordObj = local?.landlord as
          | { _id?: unknown; displayName?: string; companyName?: string }
          | null
          | undefined;
        const landlordId = landlordObj?._id ? String(landlordObj._id) : null;

        return {
          ...item,
          localId,
          saveCount: localId ? saveCountById.get(localId) ?? 0 : 0,
          availableUnitCount: localId ? unitCountById.get(localId) ?? 0 : 0,
          isSaved: localId ? savedByCurrentRenter.has(localId) : false,
          isClaimed: Boolean(landlordId),
          isManagedByMe:
            Boolean(landlordId) &&
            currentUser?.role === "LANDLORD" &&
            landlordId === currentUser._id,
          landlord: landlordObj ?? null,
        };
      });

      res.json({ criteria, center, results: augmented });
    } catch (err) {
      console.error("Search error:", err);
      res.status(502).json({
        message: "Unable to search buildings from Geoapify. Please try again.",
      });
    }
  };

  // GET /api/autocomplete?text=...
  const autocomplete = async (req: Request, res: Response) => {
    try {
      const text =
        typeof req.query.text === "string" ? req.query.text.trim() : "";
      if (text.length < 2) {
        res.json([]);
        return;
      }
      const suggestions = await autocompleteAddress(text);
      res.json(suggestions);
    } catch (err) {
      console.error("Autocomplete error:", err);
      res.status(502).json({ message: "Unable to fetch address suggestions." });
    }
  };

  // GET /api/buildings/:placeId
  const getBuildingDetails = async (req: Request, res: Response) => {
    try {
      const placeId = String(req.params.placeId);
      const [remote, local] = await Promise.all([
        getPlaceDetails(placeId).catch(() => null),
        dao.findByPlaceId(placeId),
      ]);

      if (!remote && !local) {
        res.status(404).json({ message: "Building not found." });
        return;
      }

      const currentUser = req.session.currentUser;
      const [savers, units] = local
        ? await Promise.all([
            dao.getSaversForBuilding(local._id),
            dao.getUnitsForBuilding(local._id),
          ])
        : [[], []];

      const isSaved =
        currentUser?.role === "RENTER"
          ? savers.some(
              (s) => String((s.renter as { _id?: unknown })._id) === currentUser._id
            )
          : false;

      const landlordObj = local?.landlord as { _id?: unknown } | null | undefined;
      const landlordId = landlordObj?._id ? String(landlordObj._id) : null;

      res.json({
        placeId,
        localId: local ? String(local._id) : null,
        name: remote?.name || local!.name,
        address: remote?.address || local!.address,
        lat: remote?.lat ?? local!.lat,
        lon: remote?.lon ?? local!.lon,
        neighborhood: remote?.neighborhood,
        city: remote?.city,
        state: remote?.state,
        postcode: remote?.postcode,
        categories: remote?.categories ?? [],
        landlord: local?.landlord ?? null,
        isClaimed: Boolean(landlordId),
        isManagedByMe:
          Boolean(landlordId) &&
          currentUser?.role === "LANDLORD" &&
          landlordId === currentUser._id,
        amenities: local?.amenities ?? [],
        transitNotes: local?.transitNotes ?? "",
        units,
        saveCount: savers.length,
        savers,
        isSaved,
      });
    } catch (err) {
      console.error("Building details error:", err);
      res.status(500).json({ message: "Unable to load building details." });
    }
  };

  // GET /api/buildings/:placeId/savers
  const getBuildingSavers = async (req: Request, res: Response) => {
    try {
      const local = await dao.findByPlaceId(String(req.params.placeId));
      if (!local) {
        res.json([]);
        return;
      }
      const savers = await dao.getSaversForBuilding(local._id);
      res.json(savers);
    } catch (err) {
      console.error("Get savers error:", err);
      res.status(500).json({ message: "Unable to load savers." });
    }
  };

  // GET /api/users/:uid/saved
  const getUserSaved = async (req: Request, res: Response) => {
    try {
      const saved = await dao.getSavedBuildingsByUser(String(req.params.uid));
      res.json(saved);
    } catch (err) {
      console.error("Get saved buildings error:", err);
      res.status(500).json({ message: "Unable to load saved buildings." });
    }
  };

  // POST /api/users/:uid/saved/:placeId (Renter only, self)
  const saveBuilding = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const placeId = String(req.params.placeId);
      const building = await resolveAndCacheBuilding(placeId, req.body);
      if (!building) {
        res.status(404).json({ message: "Building not found." });
        return;
      }
      const saved = await dao.saveBuilding(uid, building._id);
      res.status(201).json({ saved, building });
    } catch (err) {
      console.error("Save building error:", err);
      res.status(500).json({ message: "Unable to save building." });
    }
  };

  // DELETE /api/users/:uid/saved/:placeId (Renter only, self)
  const unsaveBuilding = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const placeId = String(req.params.placeId);
      const local = await dao.findByPlaceId(placeId);
      if (local) {
        await dao.unsaveBuilding(uid, local._id);
      }
      res.sendStatus(204);
    } catch (err) {
      console.error("Unsave building error:", err);
      res.status(500).json({ message: "Unable to unsave building." });
    }
  };

  // GET /api/users/:uid/buildings (Public — buildings claimed by landlord)
  const getLandlordBuildings = async (req: Request, res: Response) => {
    try {
      const buildings = await dao.getBuildingsByLandlord(String(req.params.uid));
      res.json(buildings);
    } catch (err) {
      console.error("Get landlord buildings error:", err);
      res.status(500).json({ message: "Unable to load managed buildings." });
    }
  };

  // POST /api/buildings/:placeId/claim (Landlord only)
  const claimBuilding = async (req: Request, res: Response) => {
    try {
      const placeId = String(req.params.placeId);
      const landlordId = req.session.currentUser!._id;
      const building = await resolveAndCacheBuilding(placeId, req.body);
      if (!building) {
        res.status(404).json({ message: "Building not found." });
        return;
      }

      const existingLandlord = building.landlord as { _id?: unknown } | null;
      if (
        existingLandlord?._id &&
        String(existingLandlord._id) !== landlordId
      ) {
        res
          .status(409)
          .json({ message: "This building is already claimed by another landlord." });
        return;
      }

      const claimed = await dao.claimBuilding(building._id, landlordId);
      if (!claimed) {
        res
          .status(409)
          .json({ message: "This building is already claimed by another landlord." });
        return;
      }
      res.json(claimed);
    } catch (err) {
      console.error("Claim building error:", err);
      res.status(500).json({ message: "Unable to claim building." });
    }
  };

  // DELETE /api/buildings/:placeId/claim (Landlord only)
  const unclaimBuilding = async (req: Request, res: Response) => {
    try {
      const placeId = String(req.params.placeId);
      const landlordId = req.session.currentUser!._id;
      const local = await dao.findByPlaceId(placeId);
      if (!local) {
        res.status(404).json({ message: "Building not found." });
        return;
      }
      const updated = await dao.unclaimBuilding(local._id, landlordId);
      if (!updated) {
        res
          .status(403)
          .json({ message: "You do not manage this building." });
        return;
      }
      res.json(updated);
    } catch (err) {
      console.error("Unclaim building error:", err);
      res.status(500).json({ message: "Unable to unclaim building." });
    }
  };

  // PUT /api/buildings/:placeId/amenities (Landlord only, owner)
  const updateBuildingAmenities = async (req: Request, res: Response) => {
    try {
      const placeId = String(req.params.placeId);
      const landlordId = req.session.currentUser!._id;
      const local = await dao.findByPlaceId(placeId);
      if (!local) {
        res.status(404).json({ message: "Building not found." });
        return;
      }

      const rawAmenities = Array.isArray(req.body?.amenities)
        ? req.body.amenities
        : [];
      const amenities = rawAmenities
        .filter((item: unknown): item is string => typeof item === "string")
        .map((s: string) => s.trim())
        .filter(Boolean);

      const transitNotes =
        typeof req.body?.transitNotes === "string"
          ? req.body.transitNotes.trim()
          : "";

      const updated = await dao.updateAmenities(
        local._id,
        landlordId,
        amenities,
        transitNotes
      );
      if (!updated) {
        res
          .status(403)
          .json({ message: "Only the claiming landlord can edit amenities." });
        return;
      }
      res.json(updated);
    } catch (err) {
      console.error("Update amenities error:", err);
      res.status(500).json({ message: "Unable to update building amenities." });
    }
  };

  app.get("/api/search", search);
  app.get("/api/autocomplete", autocomplete);
  app.get("/api/buildings/:placeId", getBuildingDetails);
  app.get("/api/buildings/:placeId/savers", getBuildingSavers);
  app.get("/api/users/:uid/saved", getUserSaved);
  app.post(
    "/api/users/:uid/saved/:placeId",
    requireRenter,
    requireSelf,
    saveBuilding
  );
  app.delete(
    "/api/users/:uid/saved/:placeId",
    requireRenter,
    requireSelf,
    unsaveBuilding
  );
  app.get("/api/users/:uid/buildings", getLandlordBuildings);
  app.post("/api/buildings/:placeId/claim", requireLandlord, claimBuilding);
  app.delete("/api/buildings/:placeId/claim", requireLandlord, unclaimBuilding);
  app.put(
    "/api/buildings/:placeId/amenities",
    requireLandlord,
    updateBuildingAmenities
  );
}
