import { DestinationModel } from "./model.js";
import { CommuteCacheModel } from "../commutes/model.js";
import { isValidObjectId } from "../users/dao.js";

export type TravelMode = "walk" | "bike" | "transit" | "drive";

export interface DestinationInput {
  name: string;
  address: string;
  lat: number;
  lon: number;
  tripsPerWeek: number;
  mode: TravelMode;
}

export default function DestinationsDao() {
  const findByRenter = (renterId: string) => {
    if (!isValidObjectId(renterId)) return Promise.resolve([]);
    return DestinationModel.find({ renter: renterId })
      .sort({ createdAt: 1 })
      .lean();
  };

  const createDestination = (renterId: string, data: DestinationInput) =>
    DestinationModel.create({
      renter: renterId,
      ...data,
    }).then((doc) => doc.toObject());

  const updateDestination = async (
    renterId: string,
    destinationId: string,
    updates: Partial<DestinationInput>
  ) => {
    if (!isValidObjectId(destinationId)) return null;
    const updated = await DestinationModel.findOneAndUpdate(
      { _id: destinationId, renter: renterId },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    // Clear cached commutes for this destination when location or mode changed
    if (
      updated &&
      (updates.lat !== undefined ||
        updates.lon !== undefined ||
        updates.address !== undefined ||
        updates.mode !== undefined)
    ) {
      await CommuteCacheModel.deleteMany({ destination: updated._id });
    }
    return updated;
  };

  const deleteDestination = async (renterId: string, destinationId: string) => {
    if (!isValidObjectId(destinationId)) return null;
    const deleted = await DestinationModel.findOneAndDelete({
      _id: destinationId,
      renter: renterId,
    }).lean();
    if (deleted) {
      await CommuteCacheModel.deleteMany({ destination: deleted._id });
    }
    return deleted;
  };

  return {
    findByRenter,
    createDestination,
    updateDestination,
    deleteDestination,
  };
}
