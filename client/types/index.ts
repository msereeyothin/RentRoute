export type UserRole = "RENTER" | "LANDLORD";

export interface BaseUser {
  _id: string;
  username: string;
  role: UserRole;
  displayName: string;
  bio?: string;
  createdAt?: string;
  // Private fields (present only on /api/users/me or own update response)
  email?: string;
  phone?: string;
}

export interface RenterUser extends BaseUser {
  role: "RENTER";
  budget?: number;
  moveInDate?: string;
}

export interface LandlordUser extends BaseUser {
  role: "LANDLORD";
  companyName?: string;
  officePhone?: string;
  licenseNumber?: string;
}

export type AppUser = RenterUser | LandlordUser;

export interface RegisterPayload {
  username: string;
  password: string;
  email: string;
  phone?: string;
  role: UserRole;
  displayName?: string;
  bio?: string;
  budget?: number | "";
  moveInDate?: string;
  companyName?: string;
  officePhone?: string;
  licenseNumber?: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface BuildingSummary {
  _id?: string;
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
}

export interface SearchBuildingResult {
  placeId: string;
  localId: string | null;
  name: string;
  address: string;
  lat: number;
  lon: number;
  neighborhood?: string;
  city?: string;
  state?: string;
  postcode?: string;
  categories?: string[];
  saveCount: number;
  availableUnitCount: number;
  isSaved: boolean;
  isClaimed: boolean;
  isManagedByMe: boolean;
  landlord: LandlordUser | null;
}

export interface SearchResponse {
  criteria: string;
  center: { lat: number; lon: number } | null;
  results: SearchBuildingResult[];
}

export interface UnitListingItem {
  _id: string;
  building: string;
  landlord: string;
  unitNumber: string;
  bedrooms: number;
  bathrooms: number;
  availableDate: string;
  status: "AVAILABLE" | "LEASED";
  createdAt?: string;
}

export interface BuildingSaverItem {
  savedAt: string;
  renter: AppUser;
}

export interface BuildingDetailsResponse {
  placeId: string;
  localId: string | null;
  name: string;
  address: string;
  lat: number;
  lon: number;
  neighborhood?: string;
  city?: string;
  state?: string;
  postcode?: string;
  categories?: string[];
  landlord: LandlordUser | null;
  isClaimed: boolean;
  isManagedByMe: boolean;
  amenities: string[];
  transitNotes: string;
  units: UnitListingItem[];
  saveCount: number;
  savers: BuildingSaverItem[];
  isSaved: boolean;
}

export interface HomeUnitItem {
  _id: string;
  unitNumber: string;
  bedrooms: number;
  bathrooms: number;
  availableDate: string;
  status: "AVAILABLE" | "LEASED";
  building: BuildingSummary;
  landlord?: AppUser;
}

export interface HomeSaveItem {
  _id: string;
  createdAt: string;
  building: BuildingSummary;
  renter?: AppUser;
}

export interface HomeFeedResponse {
  recentUnits: HomeUnitItem[];
  recentSaves: HomeSaveItem[];
  newestUsers: AppUser[];
}

export type TravelMode = "walk" | "bike" | "transit" | "drive";

export interface DestinationItem {
  _id: string;
  renter: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  tripsPerWeek: number;
  mode: TravelMode;
  createdAt?: string;
}

export interface DestinationPayload {
  name: string;
  address: string;
  lat: number;
  lon: number;
  tripsPerWeek: number;
  mode: TravelMode;
}

export interface CommuteBreakdownItem {
  destinationId: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  mode: TravelMode;
  tripsPerWeek: number;
  oneWayMinutes: number;
  weeklyMinutes: number;
}

export interface BuildingCommuteRanking {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  weeklyMinutes: number;
  breakdown: CommuteBreakdownItem[];
}

export interface CommuteResponse {
  destinations: DestinationItem[];
  rankings: BuildingCommuteRanking[];
  usedFallback: boolean;
}

export interface ManagedBuildingItem {
  _id: string;
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  amenities: string[];
  transitNotes: string;
  landlord?: string | LandlordUser | null;
}

export interface SavedBuildingEntry {
  savedAt: string;
  building: ManagedBuildingItem;
}

export interface LandlordUnitWithBuilding extends Omit<UnitListingItem, "building"> {
  building: BuildingSummary;
}

export type InquiryStatus = "PENDING" | "ACCEPTED" | "DECLINED";

export interface TourRequestItem {
  _id: string;
  renter?: AppUser;
  landlord?: LandlordUser;
  building: BuildingSummary;
  unit?: UnitListingItem | null;
  preferredDate: string;
  message: string;
  status: InquiryStatus;
  responseNote?: string;
  createdAt: string;
}
