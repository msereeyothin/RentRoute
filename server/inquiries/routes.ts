import type { Express, Request, Response } from "express";
import InquiriesDao, { type InquiryStatus } from "./dao.js";
import BuildingsDao from "../buildings/dao.js";
import {
  requireLandlord,
  requireLogin,
  requireRenter,
  requireSelf,
} from "../middleware/auth.js";

const VALID_STATUSES = new Set<InquiryStatus>([
  "PENDING",
  "ACCEPTED",
  "DECLINED",
]);

export default function InquiryRoutes(app: Express) {
  const dao = InquiriesDao();
  const buildingsDao = BuildingsDao();

  // GET /api/users/:uid/inquiries?status=PENDING|ACCEPTED|DECLINED
  const listInquiries = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const role = req.session.currentUser!.role;
      const rawStatus =
        typeof req.query.status === "string"
          ? req.query.status.toUpperCase()
          : "";
      const status = VALID_STATUSES.has(rawStatus as InquiryStatus)
        ? (rawStatus as InquiryStatus)
        : undefined;

      const list =
        role === "LANDLORD"
          ? await dao.findForLandlord(uid, status)
          : await dao.findForRenter(uid, status);
      res.json(list);
    } catch (err) {
      console.error("List inquiries error:", err);
      res.status(500).json({ message: "Unable to load tour requests." });
    }
  };

  // POST /api/buildings/:placeId/inquiries (Renter only)
  const createInquiry = async (req: Request, res: Response) => {
    try {
      const placeId = String(req.params.placeId);
      const renterId = req.session.currentUser!._id;
      const building = await buildingsDao.findByPlaceId(placeId);

      if (!building || !building.landlord) {
        res.status(400).json({
          message:
            "This building has not been claimed by a landlord yet.",
        });
        return;
      }

      const landlordObj = building.landlord as { _id?: unknown };
      const landlordId = String(landlordObj._id);

      const { unitId, preferredDate, message } = req.body ?? {};
      const parsedDate = preferredDate ? new Date(preferredDate) : null;
      if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
        res
          .status(400)
          .json({ message: "Please choose a valid preferred tour date." });
        return;
      }

      const created = await dao.createInquiry({
        renter: renterId,
        landlord: landlordId,
        building: building._id,
        unit: typeof unitId === "string" && unitId ? unitId : null,
        preferredDate: parsedDate,
        message: typeof message === "string" ? message.trim() : "",
      });

      res.status(201).json(created);
    } catch (err) {
      console.error("Create inquiry error:", err);
      res.status(500).json({ message: "Unable to submit tour request." });
    }
  };

  // PUT /api/inquiries/:inquiryId (Landlord only — Accept / Decline)
  const respondInquiry = async (req: Request, res: Response) => {
    try {
      const inquiryId = String(req.params.inquiryId);
      const landlordId = req.session.currentUser!._id;
      const { status, responseNote } = req.body ?? {};

      if (status !== "ACCEPTED" && status !== "DECLINED") {
        res
          .status(400)
          .json({ message: 'Status must be "ACCEPTED" or "DECLINED".' });
        return;
      }

      const updated = await dao.respondToInquiry(
        inquiryId,
        landlordId,
        status,
        typeof responseNote === "string" ? responseNote.trim() : ""
      );
      if (!updated) {
        res.status(404).json({ message: "Tour request not found." });
        return;
      }
      res.json(updated);
    } catch (err) {
      console.error("Respond inquiry error:", err);
      res.status(500).json({ message: "Unable to respond to tour request." });
    }
  };

  // DELETE /api/inquiries/:inquiryId (Renter only — cancel pending)
  const cancelInquiry = async (req: Request, res: Response) => {
    try {
      const inquiryId = String(req.params.inquiryId);
      const renterId = req.session.currentUser!._id;
      const deleted = await dao.cancelInquiry(inquiryId, renterId);
      if (!deleted) {
        res.status(404).json({
          message: "Pending tour request not found or already responded to.",
        });
        return;
      }
      res.sendStatus(204);
    } catch (err) {
      console.error("Cancel inquiry error:", err);
      res.status(500).json({ message: "Unable to cancel tour request." });
    }
  };

  app.get(
    "/api/users/:uid/inquiries",
    requireLogin,
    requireSelf,
    listInquiries
  );
  app.post(
    "/api/buildings/:placeId/inquiries",
    requireRenter,
    createInquiry
  );
  app.put("/api/inquiries/:inquiryId", requireLandlord, respondInquiry);
  app.delete("/api/inquiries/:inquiryId", requireRenter, cancelInquiry);
}
