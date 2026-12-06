import mongoose from "mongoose";
import { commuteCacheSchema } from "./schema";

export const CommuteCacheModel =
  mongoose.models.CommuteCache ||
  mongoose.model("CommuteCache", commuteCacheSchema);

export default CommuteCacheModel;
