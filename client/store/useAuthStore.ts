"use client";

import { create } from "zustand";
import * as userService from "@/services/userService";
import type { AppUser, LoginPayload, RegisterPayload } from "@/types";

interface AuthState {
  currentUser: AppUser | null;
  isHydrated: boolean;
  isLoading: boolean;
  hydrate: () => Promise<void>;
  login: (payload: LoginPayload) => Promise<AppUser>;
  register: (payload: RegisterPayload) => Promise<AppUser>;
  logout: () => Promise<void>;
  setCurrentUser: (user: AppUser | null) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  currentUser: null,
  isHydrated: false,
  isLoading: false,

  // Re-syncs the Express session cookie into in-memory Zustand state after a page reload.
  hydrate: async () => {
    if (get().isHydrated || get().isLoading) return;
    set({ isLoading: true });
    try {
      const user = await userService.getMe();
      set({ currentUser: user, isHydrated: true, isLoading: false });
    } catch {
      set({ currentUser: null, isHydrated: true, isLoading: false });
    }
  },

  login: async (payload) => {
    set({ isLoading: true });
    try {
      const user = await userService.login(payload);
      set({ currentUser: user, isHydrated: true, isLoading: false });
      return user;
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  register: async (payload) => {
    set({ isLoading: true });
    try {
      const user = await userService.register(payload);
      set({ currentUser: user, isHydrated: true, isLoading: false });
      return user;
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await userService.logout();
    } finally {
      set({ currentUser: null, isHydrated: true, isLoading: false });
    }
  },

  setCurrentUser: (user) => set({ currentUser: user }),
}));
