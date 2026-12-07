import { api } from "./api";
import type {
  BuildingDetailsResponse,
  BuildingSummary,
  ManagedBuildingItem,
  SavedBuildingEntry,
  SearchResponse,
} from "@/types";

export async function searchBuildings(criteria: string): Promise<SearchResponse> {
  const { data } = await api.get<SearchResponse>("/api/search", {
    params: { criteria },
  });
  return data;
}

export async function autocompleteAddress(
  text: string
): Promise<BuildingSummary[]> {
  const { data } = await api.get<BuildingSummary[]>("/api/autocomplete", {
    params: { text },
  });
  return data;
}

export async function getAllBuildings(): Promise<ManagedBuildingItem[]> {
  const { data } = await api.get<ManagedBuildingItem[]>("/api/buildings");
  return data;
}

export async function getBuildingDetails(
  placeId: string
): Promise<BuildingDetailsResponse> {
  const { data } = await api.get<BuildingDetailsResponse>(
    `/api/buildings/${encodeURIComponent(placeId)}`
  );
  return data;
}

export async function saveBuilding(
  uid: string,
  building: { placeId: string; name: string; address: string; lat: number; lon: number }
): Promise<void> {
  await api.post(
    `/api/users/${uid}/saved/${encodeURIComponent(building.placeId)}`,
    building
  );
}

export async function unsaveBuilding(
  uid: string,
  placeId: string
): Promise<void> {
  await api.delete(
    `/api/users/${uid}/saved/${encodeURIComponent(placeId)}`
  );
}

export async function claimBuilding(building: {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
}): Promise<void> {
  await api.post(
    `/api/buildings/${encodeURIComponent(building.placeId)}/claim`,
    building
  );
}

export async function unclaimBuilding(placeId: string): Promise<void> {
  await api.delete(
    `/api/buildings/${encodeURIComponent(placeId)}/claim`
  );
}

export async function updateBuildingAmenities(
  placeId: string,
  amenities: string[],
  transitNotes: string
): Promise<void> {
  await api.put(
    `/api/buildings/${encodeURIComponent(placeId)}/amenities`,
    { amenities, transitNotes }
  );
}

export async function getSavedBuildings(
  uid: string
): Promise<SavedBuildingEntry[]> {
  const { data } = await api.get<SavedBuildingEntry[]>(
    `/api/users/${uid}/saved`
  );
  return data;
}

export async function getLandlordBuildings(
  uid: string
): Promise<ManagedBuildingItem[]> {
  const { data } = await api.get<ManagedBuildingItem[]>(
    `/api/users/${uid}/buildings`
  );
  return data;
}
