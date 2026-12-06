import mongoose from "mongoose";
import { destinationSchema } from "./schema";

export const DestinationModel =
  mongoose.models.Destination ||
  mongoose.model("Destination", destinationSchema);

export default DestinationModel;
