import type { Express, Request, Response } from "express";
import UnitsDao from "./dao.js";
import BuildingsDao from "../buildings/dao.js";
import { requireLandlord } from "../middleware/auth.js";

export default function UnitRoutes(app: Express) {
  const dao = UnitsDao();
  const buildingsDao = BuildingsDao();

  // GET /api/buildings/:placeId/units (public)
  const getBuildingUnits = async (req: Request, res: Response) => {
    try {
      const building = await buildingsDao.findByPlaceId(
        String(req.params.placeId)
      );
      if (!building) {
        res.json([]);
        return;
      }
      const units = await dao.findByBuilding(building._id);
      res.json(units);
    } catch (err) {
      console.error("Get building units error:", err);
      res.status(500).json({ message: "Unable to load unit listings." });
    }
  };

  // GET /api/users/:uid/units (public — landlord's listings)
  const getLandlordUnits = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const onlyAvailable = req.query.status === "AVAILABLE";
      const units = await dao.findByLandlord(uid, onlyAvailable);
      res.json(units);
    } catch (err) {
      console.error("Get landlord units error:", err);
      res.status(500).json({ message: "Unable to load landlord unit listings." });
    }
  };

  // POST /api/buildings/:placeId/units (Landlord only, must own building)
  const createUnit = async (req: Request, res: Response) => {
    try {
      const placeId = String(req.params.placeId);
      const landlordId = req.session.currentUser!._id;
      const building = await buildingsDao.findByPlaceId(placeId);

      if (!building) {
        res.status(404).json({ message: "Claim this building before adding units." });
        return;
      }

      const ownerObj = building.landlord as { _id?: unknown } | null;
      if (!ownerObj?._id || String(ownerObj._id) !== landlordId) {
        res.status(403).json({
          message: "Only the claiming landlord can add unit availability.",
        });
        return;
      }

      const { unitNumber, bedrooms, bathrooms, availableDate, status } =
        req.body ?? {};
      const trimmedUnit =
        typeof unitNumber === "string" ? unitNumber.trim() : "";
      const numBeds = Number(bedrooms);
      const numBaths = Number(bathrooms);
      const parsedDate = availableDate ? new Date(availableDate) : null;

      if (!trimmedUnit) {
        res.status(400).json({ message: "Unit number/label is required." });
        return;
      }
      if (Number.isNaN(numBeds) || numBeds < 0) {
        res.status(400).json({ message: "Bedrooms must be 0 or greater." });
        return;
      }
      if (Number.isNaN(numBaths) || numBaths < 0.5) {
        res.status(400).json({ message: "Bathrooms must be at least 0.5." });
        return;
      }
      if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
        res.status(400).json({ message: "A valid available date is required." });
        return;
      }

      const created = await dao.createUnit(building._id, landlordId, {
        unitNumber: trimmedUnit,
        bedrooms: numBeds,
        bathrooms: numBaths,
        availableDate: parsedDate,
        status: status === "LEASED" ? "LEASED" : "AVAILABLE",
      });

      res.status(201).json(created);
    } catch (err) {
      console.error("Create unit error:", err);
      res.status(500).json({ message: "Unable to create unit listing." });
    }
  };

  // PUT /api/units/:unitId (Landlord only, owner)
  const updateUnit = async (req: Request, res: Response) => {
    try {
      const unitId = String(req.params.unitId);
      const landlordId = req.session.currentUser!._id;
      const { unitNumber, bedrooms, bathrooms, availableDate, status } =
        req.body ?? {};

      const updates: Record<string, unknown> = {};
      if (typeof unitNumber === "string" && unitNumber.trim()) {
        updates.unitNumber = unitNumber.trim();
      }
      if (bedrooms !== undefined && !Number.isNaN(Number(bedrooms))) {
        updates.bedrooms = Number(bedrooms);
      }
      if (bathrooms !== undefined && !Number.isNaN(Number(bathrooms))) {
        updates.bathrooms = Number(bathrooms);
      }
      if (availableDate) {
        const d = new Date(availableDate);
        if (!Number.isNaN(d.getTime())) updates.availableDate = d;
      }
      if (status === "AVAILABLE" || status === "LEASED") {
        updates.status = status;
      }

      const updated = await dao.updateUnit(unitId, landlordId, updates);
      if (!updated) {
        res.status(404).json({ message: "Unit listing not found." });
        return;
      }
      res.json(updated);
    } catch (err) {
      console.error("Update unit error:", err);
      res.status(500).json({ message: "Unable to update unit listing." });
    }
  };

  // DELETE /api/units/:unitId (Landlord only, owner)
  const deleteUnit = async (req: Request, res: Response) => {
    try {
      const unitId = String(req.params.unitId);
      const landlordId = req.session.currentUser!._id;
      const deleted = await dao.deleteUnit(unitId, landlordId);
      if (!deleted) {
        res.status(404).json({ message: "Unit listing not found." });
        return;
      }
      res.sendStatus(204);
    } catch (err) {
      console.error("Delete unit error:", err);
      res.status(500).json({ message: "Unable to delete unit listing." });
    }
  };

  app.get("/api/buildings/:placeId/units", getBuildingUnits);
  app.get("/api/users/:uid/units", getLandlordUnits);
  app.post("/api/buildings/:placeId/units", requireLandlord, createUnit);
  app.put("/api/units/:unitId", requireLandlord, updateUnit);
  app.delete("/api/units/:unitId", requireLandlord, deleteUnit);
}
