import { api } from "./api";
import type {
  CommuteResponse,
  DestinationItem,
  DestinationPayload,
} from "@/types";

export async function getDestinations(uid: string): Promise<DestinationItem[]> {
  const { data } = await api.get<DestinationItem[]>(
    `/api/users/${uid}/destinations`
  );
  return data;
}

export async function createDestination(
  uid: string,
  payload: DestinationPayload
): Promise<DestinationItem> {
  const { data } = await api.post<DestinationItem>(
    `/api/users/${uid}/destinations`,
    payload
  );
  return data;
}

export async function updateDestination(
  uid: string,
  did: string,
  updates: Partial<DestinationPayload>
): Promise<DestinationItem> {
  const { data } = await api.put<DestinationItem>(
    `/api/users/${uid}/destinations/${did}`,
    updates
  );
  return data;
}

export async function deleteDestination(
  uid: string,
  did: string
): Promise<void> {
  await api.delete(`/api/users/${uid}/destinations/${did}`);
}

export async function getCommutes(
  uid: string,
  buildingPlaceIds?: string[]
): Promise<CommuteResponse> {
  const params =
    buildingPlaceIds && buildingPlaceIds.length > 0
      ? { buildings: buildingPlaceIds.join(",") }
      : undefined;
  const { data } = await api.get<CommuteResponse>(
    `/api/users/${uid}/commutes`,
    { params }
  );
  return data;
}
