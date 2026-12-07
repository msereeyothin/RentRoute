import mongoose from "mongoose";
import { commuteCacheSchema } from "./schema.js";

export const CommuteCacheModel =
  mongoose.models.CommuteCache ||
  mongoose.model("CommuteCache", commuteCacheSchema);

export default CommuteCacheModel;
