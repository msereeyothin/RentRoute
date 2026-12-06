import mongoose from "mongoose";

export const buildingSchema = new mongoose.Schema(
  {
    placeId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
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
    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    amenities: {
      type: [String],
      default: [],
    },
    transitNotes: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    collection: "buildings",
    timestamps: true,
  }
);

export const savedBuildingSchema = new mongoose.Schema(
  {
    renter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    building: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Building",
      required: true,
    },
  },
  {
    collection: "saved_buildings",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

savedBuildingSchema.index({ renter: 1, building: 1 }, { unique: true });
