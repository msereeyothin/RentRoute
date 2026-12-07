import mongoose from "mongoose";
import { UserModel, RenterModel, LandlordModel } from "./model.js";
import type { UserRole } from "../middleware/auth.js";

export const PUBLIC_USER_PROJECTION = "-passwordHash -email -phone -__v";
export const PRIVATE_USER_PROJECTION = "-passwordHash -__v";

export interface CreateUserInput {
  username: string;
  passwordHash: string;
  email: string;
  phone?: string;
  role: UserRole;
  displayName: string;
  bio?: string;
  // Renter fields
  budget?: number;
  moveInDate?: Date;
  // Landlord fields
  companyName?: string;
  officePhone?: string;
  licenseNumber?: string;
}

export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default function UsersDao() {
  const findByUsername = (username: string) =>
    UserModel.findOne({
      username: new RegExp(`^${escapeRegex(username.trim())}$`, "i"),
    })
      .select(PUBLIC_USER_PROJECTION)
      .lean();

  const findByUsernameWithPassword = (identifier: string) => {
    const trimmed = identifier.trim();
    const query = trimmed.includes("@")
      ? {
          $or: [
            { username: new RegExp(`^${escapeRegex(trimmed)}$`, "i") },
            { email: trimmed.toLowerCase() },
          ],
        }
      : { username: new RegExp(`^${escapeRegex(trimmed)}$`, "i") };
    return UserModel.findOne(query).select("+passwordHash").lean();
  };

  const findPublicById = (uid: string) => {
    if (!isValidObjectId(uid)) return null;
    return UserModel.findById(uid).select(PUBLIC_USER_PROJECTION).lean();
  };

  const findPrivateById = (uid: string) => {
    if (!isValidObjectId(uid)) return null;
    return UserModel.findById(uid).select(PRIVATE_USER_PROJECTION).lean();
  };

  const createUser = async (data: CreateUserInput) => {
    const TargetModel = data.role === "LANDLORD" ? LandlordModel : RenterModel;
    const created = await TargetModel.create(data);
    const obj = created.toObject();
    delete obj.passwordHash;
    delete obj.__v;
    return obj;
  };

  const updateUser = async (
    uid: string,
    role: UserRole,
    updates: Record<string, unknown>
  ) => {
    if (!isValidObjectId(uid)) return null;
    const TargetModel = role === "LANDLORD" ? LandlordModel : RenterModel;

    // Never allow mutating immutable identity fields
    const sanitized: Record<string, unknown> = {};
    const baseAllowed = ["displayName", "bio", "email", "phone"];
    const roleAllowed =
      role === "LANDLORD"
        ? ["companyName", "officePhone", "licenseNumber"]
        : ["budget", "moveInDate"];

    for (const key of [...baseAllowed, ...roleAllowed]) {
      if (updates[key] !== undefined) {
        sanitized[key] = updates[key];
      }
    }

    return TargetModel.findByIdAndUpdate(
      uid,
      { $set: sanitized },
      { new: true, runValidators: true }
    )
      .select(PRIVATE_USER_PROJECTION)
      .lean();
  };

  return {
    findByUsername,
    findByUsernameWithPassword,
    findPublicById,
    findPrivateById,
    createUser,
    updateUser,
  };
}
