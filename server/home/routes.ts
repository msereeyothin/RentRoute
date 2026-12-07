import type { Express, Request, Response } from "express";
import { PUBLIC_USER_PROJECTION } from "../users/dao";
import { UnitListingModel } from "../units/model";
import { BuildingModel } from "../buildings/model";

export default function HomeRoutes(app: Express) {
  // Public dynamic home feed (landlord listings only — no other renters' activity exposed)
  app.get("/api/home", async (_req: Request, res: Response) => {
    try {
      const [recentUnits, claimedBuildings] = await Promise.all([
        UnitListingModel.find({ status: "AVAILABLE" })
          .sort({ createdAt: -1 })
          .limit(6)
          .populate("building", "placeId name address lat lon")
          .populate("landlord", PUBLIC_USER_PROJECTION)
          .lean(),
        BuildingModel.find({ landlord: { $ne: null } })
          .sort({ updatedAt: -1 })
          .limit(6)
          .populate("landlord", PUBLIC_USER_PROJECTION)
          .lean(),
      ]);

      res.json({
        recentUnits,
        claimedBuildings,
      });
    } catch (err) {
      console.error("Home feed error:", err);
      res.status(500).json({ message: "Unable to load home feed." });
    }
  });
}
