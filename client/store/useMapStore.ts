"use client";

import { create } from "zustand";

export interface MapBuildingPin {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  isSaved?: boolean;
  isClaimed?: boolean;
  isManagedByMe?: boolean;
  availableUnitCount?: number;
  saveCount?: number;
}

export interface MapDestinationPin {
  id: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  mode: "walk" | "bike" | "transit" | "drive";
  tripsPerWeek: number;
}

export interface MapRouteLine {
  id: string;
  from: [number, number];
  to: [number, number];
  label: string;
  mode: "walk" | "bike" | "transit" | "drive";
}

interface MapPadding {
  left: number;
  right: number;
}

interface MapState {
  buildings: MapBuildingPin[];
  destinations: MapDestinationPin[];
  routes: MapRouteLine[];
  selectedPlaceId: string | null;
  hoveredPlaceId: string | null;
  focusPoint: { lat: number; lon: number; zoom?: number; nonce: number } | null;
  fitNonce: number;
  padding: MapPadding;

  setBuildings: (buildings: MapBuildingPin[], triggerFit?: boolean) => void;
  setDestinations: (destinations: MapDestinationPin[], triggerFit?: boolean) => void;
  setRoutes: (routes: MapRouteLine[]) => void;
  setSelectedPlaceId: (placeId: string | null) => void;
  setHoveredPlaceId: (placeId: string | null) => void;
  focusOn: (lat: number, lon: number, zoom?: number) => void;
  setPadding: (padding: MapPadding) => void;
}

export const useMapStore = create<MapState>((set) => ({
  buildings: [],
  destinations: [],
  routes: [],
  selectedPlaceId: null,
  hoveredPlaceId: null,
  focusPoint: null,
  fitNonce: 0,
  padding: { left: 360, right: 24 },

  setBuildings: (buildings, triggerFit = false) =>
    set((s) => ({
      buildings,
      fitNonce: triggerFit ? s.fitNonce + 1 : s.fitNonce,
    })),

  setDestinations: (destinations, triggerFit = false) =>
    set((s) => ({
      destinations,
      fitNonce: triggerFit ? s.fitNonce + 1 : s.fitNonce,
    })),

  setRoutes: (routes) => set({ routes }),
  setSelectedPlaceId: (selectedPlaceId) => set({ selectedPlaceId }),
  setHoveredPlaceId: (hoveredPlaceId) => set({ hoveredPlaceId }),
  focusOn: (lat, lon, zoom = 15) =>
    set((s) => ({
      focusPoint: { lat, lon, zoom, nonce: (s.focusPoint?.nonce ?? 0) + 1 },
    })),
  setPadding: (padding) => set({ padding }),
}));
