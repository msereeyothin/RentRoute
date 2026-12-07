import mongoose from "mongoose";
import { buildingSchema, savedBuildingSchema } from "./schema.js";

export const BuildingModel =
  mongoose.models.Building || mongoose.model("Building", buildingSchema);

export const SavedBuildingModel =
  mongoose.models.SavedBuilding ||
  mongoose.model("SavedBuilding", savedBuildingSchema);

export default BuildingModel;
