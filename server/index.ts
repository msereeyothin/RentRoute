import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import session from "express-session";
import MongoStore from "connect-mongo";
import UserRoutes from "./users/routes.js";
import HomeRoutes from "./home/routes.js";
import BuildingRoutes from "./buildings/routes.js";
import DestinationRoutes from "./destinations/routes.js";
import CommuteRoutes from "./commutes/routes.js";
import UnitRoutes from "./units/routes.js";
import InquiryRoutes from "./inquiries/routes.js";

// Ensure all domain & association models are registered with Mongoose
import "./users/model.js";
import "./buildings/model.js";
import "./destinations/model.js";
import "./units/model.js";
import "./inquiries/model.js";
import "./commutes/model.js";

const CONNECTION_STRING =
  process.env.DATABASE_CONNECTION_STRING || "mongodb://127.0.0.1:27017/rentroute";
const PORT = process.env.PORT || 4000;

// Start connecting once per (serverless) instance; requests wait on it below.
const mongoReady = mongoose.connect(CONNECTION_STRING);

const app = express();

app.use(
  cors({
    credentials: true,
    origin: process.env.CLIENT_URL || "http://localhost:3000",
  })
);

const sessionOptions: session.SessionOptions = {
  secret: process.env.SESSION_SECRET || "rentroute-dev-secret",
  resave: false,
  saveUninitialized: false,
  // Sessions live in Mongo so they survive across serverless instances.
  store: MongoStore.create({
    clientPromise: mongoReady.then((m) => m.connection.getClient()),
  }),
};

if (process.env.SERVER_ENV !== "development") {
  sessionOptions.proxy = true;
  sessionOptions.cookie = {
    sameSite: "none",
    secure: true,
  };
}

app.use(async (_req, _res, next) => {
  try {
    await mongoReady;
    next();
  } catch (err) {
    next(err);
  }
});
app.use(session(sessionOptions));
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    dbState: mongoose.connection.readyState,
  });
});

UserRoutes(app);
HomeRoutes(app);
BuildingRoutes(app);
DestinationRoutes(app);
CommuteRoutes(app);
UnitRoutes(app);
InquiryRoutes(app);

// On Vercel the exported app is the function handler; locally we listen.
if (!process.env.VERCEL) {
  mongoReady
    .then(() => {
      console.log("Connected to MongoDB");
      app.listen(PORT, () => {
        console.log(`RentRoute server running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error("Failed to start server:", err);
      process.exit(1);
    });
}

export default app;
