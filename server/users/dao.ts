import mongoose from "mongoose";
import { UserModel, RenterModel, LandlordModel, FollowModel } from "./model";
import type { UserRole } from "../middleware/auth";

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

export default function UsersDao() {
  const findByUsername = (username: string) =>
    UserModel.findOne({ username: username.trim() })
      .select(PUBLIC_USER_PROJECTION)
      .lean();

  const findByUsernameWithPassword = (username: string) =>
    UserModel.findOne({ username: username.trim() })
      .select("+passwordHash")
      .lean();

  const findPublicById = (uid: string) => {
    if (!isValidObjectId(uid)) return null;
    return UserModel.findById(uid).select(PUBLIC_USER_PROJECTION).lean();
  };

  const findPrivateById = (uid: string) => {
    if (!isValidObjectId(uid)) return null;
    return UserModel.findById(uid).select(PRIVATE_USER_PROJECTION).lean();
  };

  const findNewestUsers = (limit = 6) =>
    UserModel.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .select(PUBLIC_USER_PROJECTION)
      .lean();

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

  const getFollowing = async (uid: string) => {
    if (!isValidObjectId(uid)) return [];
    const rows = await FollowModel.find({ follower: uid })
      .sort({ createdAt: -1 })
      .populate("followee", PUBLIC_USER_PROJECTION)
      .lean();
    return rows.map((row) => row.followee).filter(Boolean);
  };

  const getFollowers = async (uid: string) => {
    if (!isValidObjectId(uid)) return [];
    const rows = await FollowModel.find({ followee: uid })
      .sort({ createdAt: -1 })
      .populate("follower", PUBLIC_USER_PROJECTION)
      .lean();
    return rows.map((row) => row.follower).filter(Boolean);
  };

  const followUser = async (followerId: string, followeeId: string) => {
    if (!isValidObjectId(followerId) || !isValidObjectId(followeeId)) {
      return null;
    }
    return FollowModel.findOneAndUpdate(
      { follower: followerId, followee: followeeId },
      { $setOnInsert: { follower: followerId, followee: followeeId } },
      { upsert: true, new: true }
    ).lean();
  };

  const unfollowUser = async (followerId: string, followeeId: string) => {
    if (!isValidObjectId(followerId) || !isValidObjectId(followeeId)) {
      return null;
    }
    return FollowModel.findOneAndDelete({
      follower: followerId,
      followee: followeeId,
    }).lean();
  };

  return {
    findByUsername,
    findByUsernameWithPassword,
    findPublicById,
    findPrivateById,
    findNewestUsers,
    createUser,
    updateUser,
    getFollowing,
    getFollowers,
    followUser,
    unfollowUser,
  };
}
