import { BuildingModel, SavedBuildingModel } from "./model.js";
import { UnitListingModel } from "../units/model.js";
import { PUBLIC_USER_PROJECTION, isValidObjectId } from "../users/dao.js";

export interface UpsertBuildingInput {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
}

export default function BuildingsDao() {
  const findByPlaceId = (placeId: string) =>
    BuildingModel.findOne({ placeId })
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .lean();

  const findByPlaceIds = (placeIds: string[]) =>
    BuildingModel.find({ placeId: { $in: placeIds } })
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .lean();

  const findAllBuildings = () =>
    BuildingModel.find()
      .sort({ name: 1 })
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .lean();

  const findClaimed = (limit: number) =>
    BuildingModel.find({ landlord: { $ne: null } })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .lean();

  const upsertBuilding =(data: UpsertBuildingInput) =>
    BuildingModel.findOneAndUpdate(
      { placeId: data.placeId },
      {
        $setOnInsert: {
          placeId: data.placeId,
          name: data.name,
          address: data.address,
          lat: data.lat,
          lon: data.lon,
        },
      },
      { upsert: true, new: true }
    )
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .lean();

  const getLocalStatsForBuildings = async (
    buildingIds: unknown[],
    currentRenterId?: string
  ) => {
    if (buildingIds.length === 0) {
      return {
        saveCountById: new Map<string, number>(),
        unitCountById: new Map<string, number>(),
        savedByCurrentRenter: new Set<string>(),
      };
    }

    const [saveAgg, unitAgg, renterSaves] = await Promise.all([
      SavedBuildingModel.aggregate<{ _id: unknown; count: number }>([
        { $match: { building: { $in: buildingIds } } },
        { $group: { _id: "$building", count: { $sum: 1 } } },
      ]),
      UnitListingModel.aggregate<{ _id: unknown; count: number }>([
        { $match: { building: { $in: buildingIds }, status: "AVAILABLE" } },
        { $group: { _id: "$building", count: { $sum: 1 } } },
      ]),
      currentRenterId && isValidObjectId(currentRenterId)
        ? SavedBuildingModel.find({
            renter: currentRenterId,
            building: { $in: buildingIds },
          })
            .select("building")
            .lean()
        : Promise.resolve([]),
    ]);

    const saveCountById = new Map<string, number>();
    for (const row of saveAgg) {
      saveCountById.set(String(row._id), row.count);
    }

    const unitCountById = new Map<string, number>();
    for (const row of unitAgg) {
      unitCountById.set(String(row._id), row.count);
    }

    const savedByCurrentRenter = new Set<string>(
      renterSaves.map((s) => String(s.building))
    );

    return { saveCountById, unitCountById, savedByCurrentRenter };
  };

  const getSaversForBuilding = async (buildingId: unknown) => {
    const rows = await SavedBuildingModel.find({ building: buildingId })
      .sort({ createdAt: -1 })
      .populate("renter", PUBLIC_USER_PROJECTION)
      .lean();
    return rows
      .map((r) => ({
        savedAt: r.createdAt,
        renter: r.renter,
      }))
      .filter((r) => Boolean(r.renter));
  };

  const getUnitsForBuilding = (buildingId: unknown) =>
    UnitListingModel.find({ building: buildingId })
      .sort({ status: 1, availableDate: 1 })
      .lean();

  const getSavedBuildingsByUser = async (uid: string) => {
    if (!isValidObjectId(uid)) return [];
    const rows = await SavedBuildingModel.find({ renter: uid })
      .sort({ createdAt: -1 })
      .populate({
        path: "building",
        populate: { path: "landlord", select: PUBLIC_USER_PROJECTION },
      })
      .lean();
    return rows
      .filter((r) => Boolean(r.building))
      .map((r) => ({
        savedAt: r.createdAt,
        building: r.building,
      }));
  };

  const saveBuilding = (renterId: string, buildingId: unknown) =>
    SavedBuildingModel.findOneAndUpdate(
      { renter: renterId, building: buildingId },
      { $setOnInsert: { renter: renterId, building: buildingId } },
      { upsert: true, new: true }
    ).lean();

  const unsaveBuilding = (renterId: string, buildingId: unknown) =>
    SavedBuildingModel.findOneAndDelete({
      renter: renterId,
      building: buildingId,
    }).lean();

  const getBuildingsByLandlord = (landlordId: string) => {
    if (!isValidObjectId(landlordId)) return Promise.resolve([]);
    return BuildingModel.find({ landlord: landlordId })
      .sort({ updatedAt: -1 })
      .lean();
  };

  const claimBuilding = (buildingId: unknown, landlordId: string) =>
    BuildingModel.findOneAndUpdate(
      {
        _id: buildingId,
        $or: [{ landlord: null }, { landlord: { $exists: false } }, { landlord: landlordId }],
      },
      { $set: { landlord: landlordId } },
      { new: true }
    )
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .lean();

  const unclaimBuilding = (buildingId: unknown, landlordId: string) =>
    BuildingModel.findOneAndUpdate(
      { _id: buildingId, landlord: landlordId },
      { $set: { landlord: null } },
      { new: true }
    )
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .lean();

  const updateAmenities = (
    buildingId: unknown,
    landlordId: string,
    amenities: string[],
    transitNotes: string
  ) =>
    BuildingModel.findOneAndUpdate(
      { _id: buildingId, landlord: landlordId },
      { $set: { amenities, transitNotes } },
      { new: true }
    )
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .lean();

  return {
    findByPlaceId,
    findByPlaceIds,
    findAllBuildings,
    findClaimed,
    upsertBuilding,
    getLocalStatsForBuildings,
    getSaversForBuilding,
    getUnitsForBuilding,
    getSavedBuildingsByUser,
    saveBuilding,
    unsaveBuilding,
    getBuildingsByLandlord,
    claimBuilding,
    unclaimBuilding,
    updateAmenities,
  };
}
