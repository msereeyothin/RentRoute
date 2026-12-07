import mongoose from "mongoose";
import { destinationSchema } from "./schema.js";

export const DestinationModel =
  mongoose.models.Destination ||
  mongoose.model("Destination", destinationSchema);

export default DestinationModel;
