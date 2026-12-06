import mongoose from "mongoose";

export const tourRequestSchema = new mongoose.Schema(
  {
    renter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    building: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Building",
      required: true,
    },
    unit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "UnitListing",
      default: null,
    },
    preferredDate: {
      type: Date,
      required: true,
    },
    message: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "DECLINED"],
      default: "PENDING",
    },
    responseNote: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    collection: "tour_requests",
    timestamps: { createdAt: true, updatedAt: true },
  }
);
