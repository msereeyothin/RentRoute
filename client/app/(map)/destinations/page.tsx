"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FiMapPin,
  FiPlus,
  FiTrash2,
  FiAlertCircle,
  FiCompass,
} from "react-icons/fi";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import { autocompleteAddress } from "@/services/buildingService";
import {
  createDestination,
  deleteDestination,
  getDestinations,
  updateDestination,
} from "@/services/destinationService";
import { getApiErrorMessage } from "@/services/api";
import type {
  BuildingSummary,
  DestinationItem,
  TravelMode,
  UserRole,
} from "@/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

const MAX_RENTER_DESTINATIONS = 5;
const RENTER_ROLES: UserRole[] = ["RENTER"];

const MODES: { value: TravelMode; label: string }[] = [
  { value: "transit", label: "Transit" },
  { value: "walk", label: "Walk" },
  { value: "bike", label: "Bike" },
  { value: "drive", label: "Drive" },
];

function DestinationsWorkspace() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const setBuildings = useMapStore((s) => s.setBuildings);
  const setDestinationsOnMap = useMapStore((s) => s.setDestinations);
  const setRoutes = useMapStore((s) => s.setRoutes);
  const setSelectedPlaceId = useMapStore((s) => s.setSelectedPlaceId);
  const focusOn = useMapStore((s) => s.focusOn);
  const setPadding = useMapStore((s) => s.setPadding);

  const [destinations, setDestinations] = useState<DestinationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Add destination form state
  const [name, setName] = useState("");
  const [addrQuery, setAddrQuery] = useState("");
  const [suggestions, setSuggestions] = useState<BuildingSummary[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<BuildingSummary | null>(
    null
  );
  const [tripsPerWeek, setTripsPerWeek] = useState(5);
  const [mode, setMode] = useState<TravelMode>("transit");
  const [submitting, setSubmitting] = useState(false);

  const syncDestinationsToMap = (list: DestinationItem[], fit = true) => {
    setBuildings([], false);
    setSelectedPlaceId(null);
    setRoutes([]);
    setPadding({ left: 420, right: 32 });
    setDestinationsOnMap(
      list.map((d) => ({
        id: d._id,
        name: d.name,
        address: d.address,
        lat: d.lat,
        lon: d.lon,
        mode: d.mode,
        tripsPerWeek: d.tripsPerWeek,
      })),
      fit
    );
  };

  // Initial fetch of renter destinations
  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    getDestinations(currentUser._id)
      .then((list) => {
        if (!active) return;
        setDestinations(list);
        setBuildings([], false);
        setSelectedPlaceId(null);
        setRoutes([]);
        setPadding({ left: 420, right: 32 });
        setDestinationsOnMap(
          list.map((d) => ({
            id: d._id,
            name: d.name,
            address: d.address,
            lat: d.lat,
            lon: d.lon,
            mode: d.mode,
            tripsPerWeek: d.tripsPerWeek,
          })),
          list.length > 0
        );
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, "Unable to load destinations."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    currentUser,
    setBuildings,
    setDestinationsOnMap,
    setRoutes,
    setSelectedPlaceId,
    setPadding,
  ]);

  // Debounced Geoapify autocomplete
  useEffect(() => {
    const trimmed = addrQuery.trim();
    if (trimmed.length < 3 || selectedPlace?.address === trimmed) {
      return;
    }

    let active = true;
    const timer = setTimeout(() => {
      autocompleteAddress(trimmed)
        .then((res) => {
          if (active) setSuggestions(res);
        })
        .catch(() => {
          if (active) setSuggestions([]);
        });
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [addrQuery, selectedPlace]);

  const atLimit = destinations.length >= MAX_RENTER_DESTINATIONS;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || atLimit) return;
    setError(null);

    if (!name.trim()) {
      setError("Enter a label for this destination (e.g. Campus, Work, Gym).");
      return;
    }

    let chosen = selectedPlace;
    if (!chosen) {
      if (addrQuery.trim().length < 3) {
        setError("Enter an address and select a suggestion.");
        return;
      }
      // Resolve top suggestion automatically if user didn't click dropdown
      try {
        const res = await autocompleteAddress(addrQuery.trim());
        chosen = res[0] ?? null;
      } catch {
        chosen = null;
      }
      if (!chosen) {
        setError(
          "Could not locate that address. Please pick one from the suggestions."
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const created = await createDestination(currentUser._id, {
        name: name.trim(),
        address: chosen.address,
        lat: chosen.lat,
        lon: chosen.lon,
        tripsPerWeek,
        mode,
      });
      const next = [...destinations, created];
      setDestinations(next);
      syncDestinationsToMap(next, true);
      setName("");
      setAddrQuery("");
      setSelectedPlace(null);
      setSuggestions([]);
      setTripsPerWeek(3);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to add destination."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (
    dest: DestinationItem,
    updates: Partial<{ tripsPerWeek: number; mode: TravelMode }>
  ) => {
    if (!currentUser) return;
    setBusyId(dest._id);
    setError(null);
    try {
      const updated = await updateDestination(currentUser._id, dest._id, updates);
      const next = destinations.map((d) => (d._id === dest._id ? updated : d));
      setDestinations(next);
      syncDestinationsToMap(next, false);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update destination."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (destId: string) => {
    if (!currentUser) return;
    setBusyId(destId);
    setError(null);
    try {
      await deleteDestination(currentUser._id, destId);
      const next = destinations.filter((d) => d._id !== destId);
      setDestinations(next);
      syncDestinationsToMap(next, next.length > 0);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to delete destination."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <aside className="flex w-full flex-1 flex-col bg-background/95 backdrop-blur lg:pointer-events-auto lg:h-full lg:w-[32%] lg:min-w-[350px] lg:max-w-[440px] lg:flex-none lg:border-r lg:shadow-lg">
      {/* Header + Add Form */}
      <div className="border-b p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold">My Destinations</h1>
              <Badge variant="outline" className="tabular-nums text-[11px]">
                {destinations.length}/{MAX_RENTER_DESTINATIONS}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Save up to {MAX_RENTER_DESTINATIONS} weekly places.
            </p>
          </div>
          <Link
            href="/compare"
            className={buttonVariants({ variant: "outline", size: "xs" })}
          >
            <FiCompass className="h-3.5 w-3.5" />
            Compare
          </Link>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
          >
            <FiAlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {atLimit ? (
          <div className="rounded-lg border border-dashed bg-muted/30 p-3 text-xs text-muted-foreground">
            Maximum of {MAX_RENTER_DESTINATIONS} destinations reached. Delete one below to add a new place.
          </div>
        ) : (
        <form onSubmit={handleAdd} className="space-y-2.5">
          <div className="space-y-1">
            <Label htmlFor="dest-name" className="text-xs">
              Destination Label
            </Label>
            <Input
              id="dest-name"
              type="text"
              placeholder="e.g. Campus, Work, Gym, Trader Joe's"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="relative space-y-1">
            <Label htmlFor="dest-address" className="text-xs">
              Address
            </Label>
            <Input
              id="dest-address"
              type="text"
              placeholder="Start typing an address..."
              value={addrQuery}
              onChange={(e) => {
                setAddrQuery(e.target.value);
                setSelectedPlace(null);
                if (e.target.value.trim().length < 3) setSuggestions([]);
              }}
              required
            />
            {suggestions.length > 0 && !selectedPlace && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-md border bg-background shadow-md">
                {suggestions.map((s) => (
                  <button
                    key={s.placeId}
                    type="button"
                    onClick={() => {
                      setSelectedPlace(s);
                      setAddrQuery(s.address);
                      setSuggestions([]);
                      focusOn(s.lat, s.lon, 15);
                    }}
                    className="block w-full border-b px-3 py-2 text-left text-xs last:border-b-0 hover:bg-muted"
                  >
                    <div className="font-medium text-foreground">{s.name}</div>
                    <div className="truncate text-muted-foreground">
                      {s.address}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="dest-trips" className="text-xs">
                Round Trips / Week
              </Label>
              <Input
                id="dest-trips"
                type="number"
                min={1}
                max={21}
                placeholder="5"
                value={tripsPerWeek}
                onChange={(e) => setTripsPerWeek(Number(e.target.value) || 1)}
                className="text-right tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="dest-mode" className="text-xs">
                Travel Mode
              </Label>
              <select
                id="dest-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as TravelMode)}
                className="flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Button type="submit" size="sm" className="w-full" disabled={submitting}>
            <FiPlus className="h-4 w-4" />
            {submitting ? "Adding..." : "Add Destination"}
          </Button>
        </form>
        )}
      </div>

      {/* Saved Destinations List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading ? (
          <div className="space-y-2">
            <div className="h-20 animate-pulse rounded-lg border bg-muted/40" />
            <div className="h-20 animate-pulse rounded-lg border bg-muted/40" />
          </div>
        ) : destinations.length === 0 ? (
          <div className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
            <FiMapPin className="mx-auto h-5 w-5" />
            <p className="mt-2 font-medium text-foreground">
              No destinations added yet
            </p>
            <p className="mt-1">
              Add your campus, office, gym, or grocery store above to start ranking apartments by weekly commute.
            </p>
          </div>
        ) : (
          destinations.map((dest) => (
            <div
              key={dest._id}
              className="rounded-lg border bg-card p-3 text-xs space-y-2 transition-colors hover:border-primary/60"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => focusOn(dest.lat, dest.lon, 15)}
                  className="min-w-0 text-left"
                >
                  <div className="truncate text-sm font-semibold text-foreground hover:underline">
                    {dest.name}
                  </div>
                  <div className="truncate text-muted-foreground">
                    {dest.address}
                  </div>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={busyId === dest._id}
                  aria-label={`Delete ${dest.name}`}
                  onClick={() => handleDelete(dest._id)}
                  className="text-destructive hover:text-destructive"
                >
                  <FiTrash2 className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t">
                <div className="flex items-center gap-1">
                  <select
                    aria-label={`Travel mode for ${dest.name}`}
                    value={dest.mode}
                    disabled={busyId === dest._id}
                    onChange={(e) =>
                      handleUpdate(dest, { mode: e.target.value as TravelMode })
                    }
                    className="h-7 rounded border border-input bg-background px-2 text-xs capitalize"
                  >
                    {MODES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={busyId === dest._id || dest.tripsPerWeek <= 1}
                    onClick={() =>
                      handleUpdate(dest, {
                        tripsPerWeek: Math.max(1, dest.tripsPerWeek - 1),
                      })
                    }
                  >
                    −
                  </Button>
                  <Badge variant="secondary" className="tabular-nums">
                    {dest.tripsPerWeek}×/wk
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={busyId === dest._id || dest.tripsPerWeek >= 21}
                    onClick={() =>
                      handleUpdate(dest, {
                        tripsPerWeek: Math.min(21, dest.tripsPerWeek + 1),
                      })
                    }
                  >
                    +
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

export default function DestinationsPage() {
  return (
    <ProtectedRoute allowedRoles={RENTER_ROLES}>
      <DestinationsWorkspace />
    </ProtectedRoute>
  );
}
