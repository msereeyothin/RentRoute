import { TourRequestModel } from "./model.js";
import { PUBLIC_USER_PROJECTION, isValidObjectId } from "../users/dao.js";

export type InquiryStatus = "PENDING" | "ACCEPTED" | "DECLINED";

export default function InquiriesDao() {
  const findForRenter = (renterId: string, status?: InquiryStatus) => {
    if (!isValidObjectId(renterId)) return Promise.resolve([]);
    const filter: Record<string, unknown> = { renter: renterId };
    if (status) filter.status = status;
    return TourRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .populate("building", "placeId name address lat lon")
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .populate("unit", "unitNumber bedrooms bathrooms availableDate status")
      .lean();
  };

  const findForLandlord = (landlordId: string, status?: InquiryStatus) => {
    if (!isValidObjectId(landlordId)) return Promise.resolve([]);
    const filter: Record<string, unknown> = { landlord: landlordId };
    if (status) filter.status = status;
    return TourRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .populate("building", "placeId name address lat lon")
      .populate("renter", PUBLIC_USER_PROJECTION)
      .populate("unit", "unitNumber bedrooms bathrooms availableDate status")
      .lean();
  };

  const createInquiry = async (data: {
    renter: string;
    landlord: string;
    building: unknown;
    unit?: string | null;
    preferredDate: Date;
    message: string;
  }) => {
    const created = await TourRequestModel.create({
      renter: data.renter,
      landlord: data.landlord,
      building: data.building,
      unit: data.unit && isValidObjectId(data.unit) ? data.unit : null,
      preferredDate: data.preferredDate,
      message: data.message,
      status: "PENDING",
    });
    return TourRequestModel.findById(created._id)
      .populate("building", "placeId name address lat lon")
      .populate("landlord", PUBLIC_USER_PROJECTION)
      .populate("unit", "unitNumber bedrooms bathrooms availableDate status")
      .lean();
  };

  const respondToInquiry = (
    inquiryId: string,
    landlordId: string,
    status: "ACCEPTED" | "DECLINED",
    responseNote: string
  ) => {
    if (!isValidObjectId(inquiryId)) return Promise.resolve(null);
    return TourRequestModel.findOneAndUpdate(
      { _id: inquiryId, landlord: landlordId },
      { $set: { status, responseNote } },
      { new: true }
    )
      .populate("building", "placeId name address lat lon")
      .populate("renter", PUBLIC_USER_PROJECTION)
      .populate("unit", "unitNumber bedrooms bathrooms availableDate status")
      .lean();
  };

  const cancelInquiry = (inquiryId: string, renterId: string) => {
    if (!isValidObjectId(inquiryId)) return Promise.resolve(null);
    return TourRequestModel.findOneAndDelete({
      _id: inquiryId,
      renter: renterId,
      status: "PENDING",
    }).lean();
  };

  return {
    findForRenter,
    findForLandlord,
    createInquiry,
    respondToInquiry,
    cancelInquiry,
  };
}
