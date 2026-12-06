import mongoose from "mongoose";

export const commuteCacheSchema = new mongoose.Schema(
  {
    building: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Building",
      required: true,
    },
    destination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Destination",
      required: true,
    },
    mode: {
      type: String,
      enum: ["walk", "bike", "transit", "drive"],
      required: true,
    },
    minutes: {
      type: Number,
      required: true,
      min: 0,
    },
    computedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: "commute_cache",
  }
);

commuteCacheSchema.index(
  { building: 1, destination: 1, mode: 1 },
  { unique: true }
);
