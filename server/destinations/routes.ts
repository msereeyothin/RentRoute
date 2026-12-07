import type { Express, Request, Response } from "express";
import DestinationsDao, { type TravelMode } from "./dao.js";
import { requireRenter, requireSelf } from "../middleware/auth.js";

const VALID_MODES = new Set<TravelMode>(["walk", "bike", "transit", "drive"]);
export const MAX_RENTER_DESTINATIONS = 5;

export default function DestinationRoutes(app: Express) {
  const dao = DestinationsDao();

  const listDestinations = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const list = await dao.findByRenter(uid);
      res.json(list);
    } catch (err) {
      console.error("List destinations error:", err);
      res.status(500).json({ message: "Unable to load destinations." });
    }
  };

  const createDestination = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const { name, address, lat, lon, tripsPerWeek, mode } = req.body ?? {};

      const trimmedName = typeof name === "string" ? name.trim() : "";
      const trimmedAddr = typeof address === "string" ? address.trim() : "";
      const numLat = Number(lat);
      const numLon = Number(lon);
      const numTrips = Number(tripsPerWeek);

      if (!trimmedName) {
        res.status(400).json({ message: "Destination name is required." });
        return;
      }
      if (!trimmedAddr || Number.isNaN(numLat) || Number.isNaN(numLon)) {
        res.status(400).json({
          message: "Select a valid address with coordinates from suggestions.",
        });
        return;
      }
      if (!Number.isFinite(numTrips) || numTrips < 1 || numTrips > 21) {
        res
          .status(400)
          .json({ message: "Trips per week must be between 1 and 21." });
        return;
      }
      if (!VALID_MODES.has(mode)) {
        res.status(400).json({
          message: "Mode must be walk, bike, transit, or drive.",
        });
        return;
      }

      const existing = await dao.findByRenter(uid);
      if (existing.length >= MAX_RENTER_DESTINATIONS) {
        res.status(400).json({
          message: `You can save up to ${MAX_RENTER_DESTINATIONS} destinations. Delete one to add another.`,
        });
        return;
      }

      const created = await dao.createDestination(uid, {
        name: trimmedName,
        address: trimmedAddr,
        lat: numLat,
        lon: numLon,
        tripsPerWeek: Math.round(numTrips),
        mode,
      });

      res.status(201).json(created);
    } catch (err) {
      console.error("Create destination error:", err);
      res.status(500).json({ message: "Unable to create destination." });
    }
  };

  const updateDestination = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const did = String(req.params.did);
      const { name, address, lat, lon, tripsPerWeek, mode } = req.body ?? {};

      const updates: Record<string, unknown> = {};
      if (typeof name === "string" && name.trim()) updates.name = name.trim();
      if (typeof address === "string" && address.trim()) {
        updates.address = address.trim();
      }
      if (lat !== undefined && !Number.isNaN(Number(lat))) {
        updates.lat = Number(lat);
      }
      if (lon !== undefined && !Number.isNaN(Number(lon))) {
        updates.lon = Number(lon);
      }
      if (tripsPerWeek !== undefined) {
        const numTrips = Number(tripsPerWeek);
        if (!Number.isFinite(numTrips) || numTrips < 1 || numTrips > 21) {
          res
            .status(400)
            .json({ message: "Trips per week must be between 1 and 21." });
          return;
        }
        updates.tripsPerWeek = Math.round(numTrips);
      }
      if (mode !== undefined) {
        if (!VALID_MODES.has(mode)) {
          res.status(400).json({
            message: "Mode must be walk, bike, transit, or drive.",
          });
          return;
        }
        updates.mode = mode;
      }

      const updated = await dao.updateDestination(uid, did, updates);
      if (!updated) {
        res.status(404).json({ message: "Destination not found." });
        return;
      }
      res.json(updated);
    } catch (err) {
      console.error("Update destination error:", err);
      res.status(500).json({ message: "Unable to update destination." });
    }
  };

  const deleteDestination = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const did = String(req.params.did);
      const deleted = await dao.deleteDestination(uid, did);
      if (!deleted) {
        res.status(404).json({ message: "Destination not found." });
        return;
      }
      res.sendStatus(204);
    } catch (err) {
      console.error("Delete destination error:", err);
      res.status(500).json({ message: "Unable to delete destination." });
    }
  };

  app.get(
    "/api/users/:uid/destinations",
    requireRenter,
    requireSelf,
    listDestinations
  );
  app.post(
    "/api/users/:uid/destinations",
    requireRenter,
    requireSelf,
    createDestination
  );
  app.put(
    "/api/users/:uid/destinations/:did",
    requireRenter,
    requireSelf,
    updateDestination
  );
  app.delete(
    "/api/users/:uid/destinations/:did",
    requireRenter,
    requireSelf,
    deleteDestination
  );
}
