import { api } from "./api";
import type { LandlordUnitWithBuilding, UnitListingItem } from "@/types";

export interface UnitPayload {
  unitNumber: string;
  bedrooms: number;
  bathrooms: number;
  availableDate: string;
  status: "AVAILABLE" | "LEASED";
}

export async function getBuildingUnits(
  placeId: string
): Promise<UnitListingItem[]> {
  const { data } = await api.get<UnitListingItem[]>(
    `/api/buildings/${encodeURIComponent(placeId)}/units`
  );
  return data;
}

export async function getLandlordUnits(
  uid: string,
  onlyAvailable = false
): Promise<LandlordUnitWithBuilding[]> {
  const { data } = await api.get<LandlordUnitWithBuilding[]>(
    `/api/users/${uid}/units`,
    onlyAvailable ? { params: { status: "AVAILABLE" } } : undefined
  );
  return data;
}

export async function createUnit(
  placeId: string,
  payload: UnitPayload
): Promise<UnitListingItem> {
  const { data } = await api.post<UnitListingItem>(
    `/api/buildings/${encodeURIComponent(placeId)}/units`,
    payload
  );
  return data;
}

export async function updateUnit(
  unitId: string,
  updates: Partial<UnitPayload>
): Promise<UnitListingItem> {
  const { data } = await api.put<UnitListingItem>(
    `/api/units/${unitId}`,
    updates
  );
  return data;
}

export async function deleteUnit(unitId: string): Promise<void> {
  await api.delete(`/api/units/${unitId}`);
}
