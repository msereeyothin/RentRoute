import mongoose from "mongoose";
import { userSchema, renterSchema, landlordSchema } from "./schema.js";

export const UserModel =
  mongoose.models.User || mongoose.model("User", userSchema);

export const RenterModel =
  UserModel.discriminators?.RENTER ||
  UserModel.discriminator("RENTER", renterSchema);

export const LandlordModel =
  UserModel.discriminators?.LANDLORD ||
  UserModel.discriminator("LANDLORD", landlordSchema);

export default UserModel;
