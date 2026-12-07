import mongoose from "mongoose";
import { tourRequestSchema } from "./schema.js";

export const TourRequestModel =
  mongoose.models.TourRequest ||
  mongoose.model("TourRequest", tourRequestSchema);

export default TourRequestModel;
