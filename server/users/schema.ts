import mongoose from "mongoose";

export const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      immutable: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    role: {
      type: String,
      enum: ["RENTER", "LANDLORD"],
      required: true,
      immutable: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    bio: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    collection: "users",
    discriminatorKey: "role",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

export const renterSchema = new mongoose.Schema({
  budget: {
    type: Number,
    min: 0,
  },
  moveInDate: {
    type: Date,
  },
});

export const landlordSchema = new mongoose.Schema({
  companyName: {
    type: String,
    default: "",
    trim: true,
  },
  officePhone: {
    type: String,
    default: "",
    trim: true,
  },
  licenseNumber: {
    type: String,
    default: "",
    trim: true,
  },
});
