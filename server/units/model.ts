import mongoose from "mongoose";
import { unitListingSchema } from "./schema.js";

export const UnitListingModel =
  mongoose.models.UnitListing ||
  mongoose.model("UnitListing", unitListingSchema);

export default UnitListingModel;
