import { api } from "./api";
import type {
  AppUser,
  HomeFeedResponse,
  LoginPayload,
  RegisterPayload,
} from "@/types";

export async function register(payload: RegisterPayload): Promise<AppUser> {
  const { data } = await api.post<AppUser>("/api/users/register", payload);
  return data;
}

export async function login(payload: LoginPayload): Promise<AppUser> {
  const { data } = await api.post<AppUser>("/api/users/login", payload);
  return data;
}

export async function logout(): Promise<void> {
  await api.post("/api/users/logout");
}

export async function getMe(): Promise<AppUser> {
  const { data } = await api.get<AppUser>("/api/users/me");
  return data;
}

export async function getPublicProfile(uid: string): Promise<AppUser> {
  const { data } = await api.get<AppUser>(`/api/users/${uid}`);
  return data;
}

export async function updateProfile(
  uid: string,
  updates: Partial<AppUser>
): Promise<AppUser> {
  const { data } = await api.put<AppUser>(`/api/users/${uid}`, updates);
  return data;
}

export async function getHomeFeed(): Promise<HomeFeedResponse> {
  const { data } = await api.get<HomeFeedResponse>("/api/home");
  return data;
}
