import { UnitListingModel } from "./model.js";
import { PUBLIC_USER_PROJECTION, isValidObjectId } from "../users/dao.js";

export interface UnitInput {
  unitNumber: string;
  bedrooms: number;
  bathrooms: number;
  availableDate: Date;
  status: "AVAILABLE" | "LEASED";
}

export default function UnitsDao() {
  const findByBuilding = (buildingId: unknown) =>
    UnitListingModel.find({ building: buildingId })
      .sort({ status: 1, availableDate: 1 })
      .lean();

  const findRecentAvailable = (limit: number) =>
    UnitListingModel.find({ status: "AVAILABLE" })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate("building", "placeId name address lat lon")
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .lean();

  const findByLandlord =(landlordId: string, onlyAvailable = false) => {
    if (!isValidObjectId(landlordId)) return Promise.resolve([]);
    const filter: Record<string, unknown> = { landlord: landlordId };
    if (onlyAvailable) filter.status = "AVAILABLE";
    return UnitListingModel.find(filter)
      .sort({ createdAt: -1 })
      .populate("building", "placeId name address lat lon")
      .lean();
  };

  const createUnit = (
    buildingId: unknown,
    landlordId: string,
    data: UnitInput
  ) =>
    UnitListingModel.create({
      building: buildingId,
      landlord: landlordId,
      ...data,
    }).then((doc) => doc.toObject());

  const updateUnit = (
    unitId: string,
    landlordId: string,
    updates: Partial<UnitInput>
  ) => {
    if (!isValidObjectId(unitId)) return Promise.resolve(null);
    return UnitListingModel.findOneAndUpdate(
      { _id: unitId, landlord: landlordId },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
  };

  const deleteUnit = (unitId: string, landlordId: string) => {
    if (!isValidObjectId(unitId)) return Promise.resolve(null);
    return UnitListingModel.findOneAndDelete({
      _id: unitId,
      landlord: landlordId,
    }).lean();
  };

  return {
    findByBuilding,
    findRecentAvailable,
    findByLandlord,
    createUnit,
    updateUnit,
    deleteUnit,
  };
}
