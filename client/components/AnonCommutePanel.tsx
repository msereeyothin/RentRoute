"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  FiPlus,
  FiTrash2,
  FiAlertCircle,
  FiClock,
  FiNavigation,
} from "react-icons/fi";
import { autocompleteAddress } from "@/services/buildingService";
import {
  previewCommute,
  type AnonDestination,
} from "@/services/destinationService";
import { getApiErrorMessage } from "@/services/api";
import { useMapStore } from "@/store/useMapStore";
import { formatMinutes } from "@/lib/format";
import type {
  BuildingCommuteRanking,
  BuildingSummary,
  TravelMode,
} from "@/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

const MAX_ANON_DESTINATIONS = 3;
const STORAGE_KEY = "rentroute_anon_destinations";
const EMPTY_JSON = "[]";

const MODES: { value: TravelMode; label: string }[] = [
  { value: "transit", label: "Transit" },
  { value: "walk", label: "Walk" },
  { value: "bike", label: "Bike" },
  { value: "drive", label: "Drive" },
];

const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function getRawSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || EMPTY_JSON;
  } catch {
    return EMPTY_JSON;
  }
}

function getServerSnapshot(): string {
  return EMPTY_JSON;
}

function writeAnonDestinations(list: AnonDestination[]) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(list.slice(0, MAX_ANON_DESTINATIONS))
    );
  } catch {
    // Ignore storage quota errors
  }
  listeners.forEach((fn) => fn());
}

interface AnonCommutePanelProps {
  building: BuildingSummary;
  returnPath: string;
}

export default function AnonCommutePanel({
  building,
  returnPath,
}: AnonCommutePanelProps) {
  const rawJson = useSyncExternalStore(
    subscribe,
    getRawSnapshot,
    getServerSnapshot
  );

  const destinations = useMemo<AnonDestination[]>(() => {
    try {
      const parsed = JSON.parse(rawJson);
      return Array.isArray(parsed)
        ? parsed.slice(0, MAX_ANON_DESTINATIONS)
        : [];
    } catch {
      return [];
    }
  }, [rawJson]);

  const setDestinationsOnMap = useMapStore((s) => s.setDestinations);
  const setRoutes = useMapStore((s) => s.setRoutes);
  const focusOn = useMapStore((s) => s.focusOn);

  // Add destination mini-form state
  const [name, setName] = useState("");
  const [addrQuery, setAddrQuery] = useState("");
  const [suggestions, setSuggestions] = useState<BuildingSummary[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<BuildingSummary | null>(
    null
  );
  const [tripsPerWeek, setTripsPerWeek] = useState(5);
  const [mode, setMode] = useState<TravelMode>("transit");

  // Preview calculation state
  const [result, setResult] = useState<BuildingCommuteRanking | null>(null);
  const [resultKey, setResultKey] = useState<string>("");
  const [usedFallback, setUsedFallback] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentFingerprint = `${building.placeId}:${rawJson}`;
  const isStale = Boolean(result) && resultKey !== currentFingerprint;

  // Keep anonymous destination pins visible on the central map
  useEffect(() => {
    setDestinationsOnMap(
      destinations.map((d) => ({
        id: d.id,
        name: d.name,
        address: d.address,
        lat: d.lat,
        lon: d.lon,
        mode: d.mode,
        tripsPerWeek: d.tripsPerWeek,
      })),
      false
    );
  }, [destinations, setDestinationsOnMap]);

  // Clear routes when building or destinations change until user clicks Calculate
  useEffect(() => {
    if (!result || resultKey !== currentFingerprint) {
      setRoutes([]);
    }
  }, [result, resultKey, currentFingerprint, setRoutes]);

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

  const atLimit = destinations.length >= MAX_ANON_DESTINATIONS;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (atLimit) return;

    if (!name.trim()) {
      setError("Enter a label (e.g. Campus, Work, Gym).");
      return;
    }

    let chosen = selectedPlace;
    if (!chosen) {
      if (addrQuery.trim().length < 3) {
        setError("Type an address and select a suggestion.");
        return;
      }
      try {
        const res = await autocompleteAddress(addrQuery.trim());
        chosen = res[0] ?? null;
      } catch {
        chosen = null;
      }
      if (!chosen) {
        setError("Could not locate that address. Pick one from suggestions.");
        return;
      }
    }

    const next: AnonDestination[] = [
      ...destinations,
      {
        id: `anon-${Date.now()}`,
        name: name.trim(),
        address: chosen.address,
        lat: chosen.lat,
        lon: chosen.lon,
        tripsPerWeek,
        mode,
      },
    ];
    writeAnonDestinations(next);
    setName("");
    setAddrQuery("");
    setSelectedPlace(null);
    setSuggestions([]);
    setTripsPerWeek(3);
  };

  const handleUpdate = (
    id: string,
    updates: Partial<{ tripsPerWeek: number; mode: TravelMode }>
  ) => {
    const next = destinations.map((d) =>
      d.id === id ? { ...d, ...updates } : d
    );
    writeAnonDestinations(next);
  };

  const handleDelete = (id: string) => {
    const next = destinations.filter((d) => d.id !== id);
    writeAnonDestinations(next);
    if (next.length === 0) {
      setResult(null);
      setResultKey("");
      setRoutes([]);
    }
  };

  const handleCalculate = async () => {
    if (destinations.length === 0) return;
    setError(null);
    setCalculating(true);
    try {
      const data = await previewCommute(building, destinations);
      setResult(data.ranking);
      setResultKey(currentFingerprint);
      setUsedFallback(data.usedFallback);
      setRoutes(
        data.ranking.breakdown.map((leg) => ({
          id: `${data.ranking.placeId}-${leg.destinationId}`,
          from: [data.ranking.lat, data.ranking.lon],
          to: [leg.lat, leg.lon],
          label: `${leg.name}: ${leg.oneWayMinutes} min (${leg.mode})`,
          mode: leg.mode,
        }))
      );
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to calculate weekly commute right now.")
      );
    } finally {
      setCalculating(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Try it now — add up to {MAX_ANON_DESTINATIONS} places
        </span>
        <Badge variant="outline" className="font-mono text-[11px]">
          {destinations.length}/{MAX_ANON_DESTINATIONS}
        </Badge>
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

      {/* Calculated Commute Breakdown */}
      {result && result.placeId === building.placeId && (
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-lg border bg-card p-3">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <FiClock className="h-3.5 w-3.5" />
              Weekly Total
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-foreground">
              {formatMinutes(result.weeklyMinutes)}
            </span>
          </div>

          <div className="rounded-lg border bg-card px-3 py-2 text-xs">
            <table className="w-full">
              <thead>
                <tr className="border-b text-[11px] text-muted-foreground">
                  <th className="py-1 text-left font-medium">Place</th>
                  <th className="py-1 text-right font-medium">1-Way</th>
                  <th className="py-1 text-right font-medium">Weekly</th>
                </tr>
              </thead>
              <tbody>
                {result.breakdown.map((leg) => (
                  <tr
                    key={leg.destinationId}
                    className="border-b border-border/50 last:border-b-0"
                  >
                    <td className="py-1.5">
                      <div className="font-medium text-foreground">
                        {leg.name}
                      </div>
                      <div className="capitalize text-[11px] text-muted-foreground">
                        {leg.mode} · {leg.tripsPerWeek}×/wk RT
                      </div>
                    </td>
                    <td className="py-1.5 text-right font-mono tabular-nums text-muted-foreground">
                      {leg.oneWayMinutes} min
                    </td>
                    <td className="py-1.5 pl-2 text-right font-mono tabular-nums font-semibold text-foreground">
                      {formatMinutes(leg.weeklyMinutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {usedFallback && (
            <p className="text-[11px] text-muted-foreground">
              Some legs used distance estimates.
            </p>
          )}
        </div>
      )}

      {/* Explicit Calculate / Recalculate Button */}
      {destinations.length > 0 && (
        <Button
          type="button"
          size="sm"
          className="w-full"
          disabled={calculating}
          onClick={handleCalculate}
        >
          <FiNavigation className="h-3.5 w-3.5" />
          {calculating
            ? "Calculating..."
            : isStale || !result || result.placeId !== building.placeId
              ? "Calculate Weekly Commute"
              : "Recalculate Weekly Commute"}
        </Button>
      )}

      {/* Existing Temporary Destinations */}
      {destinations.length > 0 && (
        <div className="space-y-1.5">
          {destinations.map((d) => (
            <div
              key={d.id}
              className="rounded-md border bg-card p-2.5 text-xs space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => focusOn(d.lat, d.lon, 15)}
                  className="min-w-0 text-left"
                >
                  <div className="truncate font-semibold text-foreground hover:underline">
                    {d.name}
                  </div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    {d.address}
                  </div>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remove ${d.name}`}
                  onClick={() => handleDelete(d.id)}
                  className="text-destructive hover:text-destructive"
                >
                  <FiTrash2 className="h-3 w-3" />
                </Button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t">
                <select
                  aria-label={`Mode for ${d.name}`}
                  value={d.mode}
                  onChange={(e) =>
                    handleUpdate(d.id, { mode: e.target.value as TravelMode })
                  }
                  className="h-6 rounded border border-input bg-background px-1.5 text-[11px] capitalize"
                >
                  {MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={d.tripsPerWeek <= 1}
                    onClick={() =>
                      handleUpdate(d.id, {
                        tripsPerWeek: Math.max(1, d.tripsPerWeek - 1),
                      })
                    }
                  >
                    −
                  </Button>
                  <span className="w-11 text-center font-mono tabular-nums text-[11px]">
                    {d.tripsPerWeek}×/wk
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={d.tripsPerWeek >= 21}
                    onClick={() =>
                      handleUpdate(d.id, {
                        tripsPerWeek: Math.min(21, d.tripsPerWeek + 1),
                      })
                    }
                  >
                    +
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Temporary Destination Form (up to 3) */}
      {!atLimit ? (
        <form
          onSubmit={handleAdd}
          className="space-y-2 rounded-lg border bg-muted/30 p-3 text-xs"
        >
          <div className="space-y-1">
            <Label htmlFor="anon-dest-name" className="text-xs">
              Destination Label
            </Label>
            <Input
              id="anon-dest-name"
              type="text"
              placeholder="e.g. Campus, Work, Gym"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="relative space-y-1">
            <Label htmlFor="anon-dest-addr" className="text-xs">
              Address
            </Label>
            <Input
              id="anon-dest-addr"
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
              <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-40 overflow-y-auto rounded-md border bg-background shadow-md">
                {suggestions.map((s) => (
                  <button
                    key={s.placeId}
                    type="button"
                    onClick={() => {
                      setSelectedPlace(s);
                      setAddrQuery(s.address);
                      setSuggestions([]);
                    }}
                    className="block w-full border-b px-2.5 py-1.5 text-left text-xs last:border-b-0 hover:bg-muted"
                  >
                    <div className="font-medium text-foreground">{s.name}</div>
                    <div className="truncate text-[11px] text-muted-foreground">
                      {s.address}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="anon-dest-trips" className="text-xs">
                Trips / Wk
              </Label>
              <Input
                id="anon-dest-trips"
                type="number"
                min={1}
                max={21}
                value={tripsPerWeek}
                onChange={(e) => setTripsPerWeek(Number(e.target.value) || 1)}
                className="text-right font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="anon-dest-mode" className="text-xs">
                Mode
              </Label>
              <select
                id="anon-dest-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as TravelMode)}
                className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                {MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Button type="submit" size="sm" variant="outline" className="w-full">
            <FiPlus className="h-3.5 w-3.5" />
            Add Destination
          </Button>
        </form>
      ) : (
        <div className="rounded-lg border border-dashed bg-muted/30 p-3 text-xs text-muted-foreground space-y-2">
          <p>
            You&apos;ve reached the 3-destination guest limit. Create a free
            Renter account for up to 5 saved destinations, bookmarked
            apartments, and 5-building side-by-side comparison.
          </p>
          <div className="flex gap-2">
            <Link
              href={`/register?next=${encodeURIComponent(returnPath)}`}
              className={buttonVariants({ variant: "default", size: "xs" })}
            >
              Register
            </Link>
            <Link
              href={`/login?next=${encodeURIComponent(returnPath)}`}
              className={buttonVariants({ variant: "outline", size: "xs" })}
            >
              Log in
            </Link>
          </div>
        </div>
      )}

      {!atLimit && (
        <p className="text-[11px] text-muted-foreground">
          Want to save buildings and compare up to 5 apartments side-by-side?{" "}
          <Link
            href={`/register?next=${encodeURIComponent(returnPath)}`}
            className="font-medium text-primary hover:underline"
          >
            Create a Renter account
          </Link>
          .
        </p>
      )}
    </div>
  );
}
