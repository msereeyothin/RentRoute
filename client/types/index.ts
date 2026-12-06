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
  _id: string;
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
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
