import { api } from "./api";
import type { InquiryStatus, TourRequestItem } from "@/types";

export async function getInquiries(
  uid: string,
  status?: InquiryStatus
): Promise<TourRequestItem[]> {
  const { data } = await api.get<TourRequestItem[]>(
    `/api/users/${uid}/inquiries`,
    status ? { params: { status } } : undefined
  );
  return data;
}

export async function createTourRequest(
  placeId: string,
  payload: {
    unitId?: string;
    preferredDate: string;
    message?: string;
  }
): Promise<TourRequestItem> {
  const { data } = await api.post<TourRequestItem>(
    `/api/buildings/${encodeURIComponent(placeId)}/inquiries`,
    payload
  );
  return data;
}

export async function respondToInquiry(
  inquiryId: string,
  status: "ACCEPTED" | "DECLINED",
  responseNote?: string
): Promise<TourRequestItem> {
  const { data } = await api.put<TourRequestItem>(
    `/api/inquiries/${inquiryId}`,
    { status, responseNote }
  );
  return data;
}

export async function cancelInquiry(inquiryId: string): Promise<void> {
  await api.delete(`/api/inquiries/${inquiryId}`);
}
