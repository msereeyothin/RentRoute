import type { Express, Request, Response } from "express";
import UnitsDao from "../units/dao.js";
import BuildingsDao from "../buildings/dao.js";

export default function HomeRoutes(app: Express) {
  const unitsDao = UnitsDao();
  const buildingsDao = BuildingsDao();

  // Public dynamic home feed (landlord listings only — no other renters' activity exposed)
  app.get("/api/home", async (_req: Request, res: Response) => {
    try {
      const [recentUnits, claimedBuildings] = await Promise.all([
        unitsDao.findRecentAvailable(6),
        buildingsDao.findClaimed(6),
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
