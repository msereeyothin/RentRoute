import type { Express, Request, Response } from "express";
import UsersDao, { PUBLIC_USER_PROJECTION } from "../users/dao";
import { SavedBuildingModel } from "../buildings/model";
import { UnitListingModel } from "../units/model";

export default function HomeRoutes(app: Express) {
  const usersDao = UsersDao();

  app.get("/api/home", async (_req: Request, res: Response) => {
    try {
      const [recentUnits, recentSaves, newestUsers] = await Promise.all([
        UnitListingModel.find({ status: "AVAILABLE" })
          .sort({ createdAt: -1 })
          .limit(6)
          .populate("building", "placeId name address lat lon")
          .populate("landlord", PUBLIC_USER_PROJECTION)
          .lean(),
        SavedBuildingModel.find()
          .sort({ createdAt: -1 })
          .limit(6)
          .populate("building", "placeId name address lat lon")
          .populate("renter", PUBLIC_USER_PROJECTION)
          .lean(),
        usersDao.findNewestUsers(6),
      ]);

      res.json({
        recentUnits,
        recentSaves,
        newestUsers,
      });
    } catch (err) {
      console.error("Home feed error:", err);
      res.status(500).json({ message: "Unable to load home feed." });
    }
  });
}
