import mongoose from "mongoose";
import { userSchema, renterSchema, landlordSchema } from "./schema";

export const UserModel =
  mongoose.models.User || mongoose.model("User", userSchema);

export const RenterModel =
  UserModel.discriminators?.RENTER ||
  UserModel.discriminator("RENTER", renterSchema);

export const LandlordModel =
  UserModel.discriminators?.LANDLORD ||
  UserModel.discriminator("LANDLORD", landlordSchema);

const followSchema = new mongoose.Schema(
  {
    follower: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    followee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    collection: "follows",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

followSchema.index({ follower: 1, followee: 1 }, { unique: true });

export const FollowModel =
  mongoose.models.Follow || mongoose.model("Follow", followSchema);

export default UserModel;
