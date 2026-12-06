import mongoose from "mongoose";

export const destinationSchema = new mongoose.Schema(
  {
    renter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    lat: {
      type: Number,
      required: true,
    },
    lon: {
      type: Number,
      required: true,
    },
    tripsPerWeek: {
      type: Number,
      required: true,
      min: 1,
      max: 21,
    },
    mode: {
      type: String,
      enum: ["walk", "bike", "transit", "drive"],
      required: true,
      default: "transit",
    },
  },
  {
    collection: "destinations",
    timestamps: true,
  }
);
