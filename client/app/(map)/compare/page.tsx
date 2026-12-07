"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FiClock,
  FiMapPin,
  FiSearch,
  FiAlertCircle,
  FiArrowRight,
} from "react-icons/fi";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import { getSavedBuildings } from "@/services/buildingService";
import { getCommutes } from "@/services/destinationService";
import { getApiErrorMessage } from "@/services/api";
import { formatMinutes } from "@/lib/format";
import type {
  BuildingCommuteRanking,
  DestinationItem,
  SavedBuildingEntry,
  UserRole,
} from "@/types";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MAX_COMPARE_BUILDINGS = 5;
const RENTER_ROLES: UserRole[] = ["RENTER"];

function CompareWorkspace({
  idsParam,
  hasIdsParam,
}: {
  idsParam: string;
  hasIdsParam: boolean;
}) {
  const router = useRouter();
  const currentUser = useAuthStore((s) => s.currentUser);

  const setBuildings = useMapStore((s) => s.setBuildings);
  const setDestinationsOnMap = useMapStore((s) => s.setDestinations);
  const setRoutes = useMapStore((s) => s.setRoutes);
  const selectedPlaceId = useMapStore((s) => s.selectedPlaceId);
  const setSelectedPlaceId = useMapStore((s) => s.setSelectedPlaceId);
  const setPadding = useMapStore((s) => s.setPadding);

  const [saved, setSaved] = useState<SavedBuildingEntry[]>([]);
  const [destinations, setDestinations] = useState<DestinationItem[]>([]);
  const [rankings, setRankings] = useState<BuildingCommuteRanking[]>([]);
  const [usedFallback, setUsedFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const urlIds = useMemo(
    () =>
      idsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [idsParam]
  );

  // Load saved buildings and commute rankings for URL-selected IDs (or all saved by default)
  useEffect(() => {
    if (!currentUser) return;
    let active = true;

    getSavedBuildings(currentUser._id)
      .then(async (savedEntries) => {
        if (!active) return;
        setSaved(savedEntries);

        const savedPlaceIds = savedEntries.map((s) => s.building.placeId);
        const activeIds = (
          hasIdsParam
            ? urlIds.filter((id) => savedPlaceIds.includes(id))
            : savedPlaceIds
        ).slice(0, MAX_COMPARE_BUILDINGS);

        if (activeIds.length === 0) {
          setRankings([]);
          setSelectedPlaceId(null);
          setBuildings([], false);
          setDestinationsOnMap([], false);
          setRoutes([]);
          return;
        }

        const commuteData = await getCommutes(currentUser._id, activeIds);
        if (!active) return;

        setDestinations(commuteData.destinations);
        setRankings(commuteData.rankings);
        setUsedFallback(commuteData.usedFallback);

        setPadding({ left: 430, right: 32 });
        setBuildings(
          commuteData.rankings.map((r) => ({
            placeId: r.placeId,
            name: r.name,
            address: r.address,
            lat: r.lat,
            lon: r.lon,
            isSaved: true,
          })),
          true
        );
        setDestinationsOnMap(
          commuteData.destinations.map((d) => ({
            id: d._id,
            name: d.name,
            address: d.address,
            lat: d.lat,
            lon: d.lon,
            mode: d.mode,
            tripsPerWeek: d.tripsPerWeek,
          })),
          false
        );

        // Automatically highlight routes for the #1 ranked building
        const top = commuteData.rankings[0];
        if (top) {
          setSelectedPlaceId(top.placeId);
          setRoutes(
            top.breakdown.map((b) => ({
              id: `${top.placeId}-${b.destinationId}`,
              from: [top.lat, top.lon],
              to: [b.lat, b.lon],
              label: `${b.name}: ${b.oneWayMinutes} min (${b.mode}) · ${formatMinutes(b.weeklyMinutes)}/wk`,
              mode: b.mode,
            }))
          );
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            getApiErrorMessage(err, "Unable to calculate commute comparison.")
          );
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
    hasIdsParam,
    urlIds,
    setBuildings,
    setDestinationsOnMap,
    setRoutes,
    setSelectedPlaceId,
    setPadding,
  ]);

  const activeIds = (
    hasIdsParam
      ? urlIds.filter((id) => saved.some((s) => s.building.placeId === id))
      : saved.map((s) => s.building.placeId)
  ).slice(0, MAX_COMPARE_BUILDINGS);

  const atLimit = activeIds.length >= MAX_COMPARE_BUILDINGS;

  const toggleBuildingId = (placeId: string) => {
    const isChecked = activeIds.includes(placeId);
    if (!isChecked && atLimit) {
      return;
    }
    const next = isChecked
      ? activeIds.filter((id) => id !== placeId)
      : [...activeIds, placeId];
    if (next.length === 0) {
      router.push("/compare?ids=");
    } else {
      router.push(`/compare?ids=${next.map(encodeURIComponent).join(",")}`);
    }
  };

  const selectBuildingForRoutes = (row: BuildingCommuteRanking) => {
    setSelectedPlaceId(row.placeId);
    setRoutes(
      row.breakdown.map((b) => ({
        id: `${row.placeId}-${b.destinationId}`,
        from: [row.lat, row.lon],
        to: [b.lat, b.lon],
        label: `${b.name}: ${b.oneWayMinutes} min (${b.mode}) · ${formatMinutes(b.weeklyMinutes)}/wk`,
        mode: b.mode,
      }))
    );
  };

  return (
    <aside className="flex w-full flex-1 flex-col bg-background/95 backdrop-blur lg:pointer-events-auto lg:h-full lg:w-[33%] lg:min-w-[360px] lg:max-w-[460px] lg:flex-none lg:border-r lg:shadow-lg">
      {/* Header */}
      <div className="border-b p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold">Compare Weekly Commutes</h1>
          </div>
          <Link
            href="/destinations"
            className={buttonVariants({ variant: "outline", size: "xs" })}
          >
            <FiMapPin className="h-3.5 w-3.5" />
            Destinations
          </Link>
        </div>

        {/* Saved Buildings Selection Pills (URL-encoded, capped at MAX_COMPARE_BUILDINGS) */}
        {saved.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span>
                Comparing ({activeIds.length}/{Math.min(saved.length, MAX_COMPARE_BUILDINGS)} max)
              </span>
              {atLimit && saved.length > MAX_COMPARE_BUILDINGS && (
                <span className="font-normal normal-case text-foreground">
                  Max {MAX_COMPARE_BUILDINGS} — uncheck one to swap
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {saved.map(({ building }) => {
                const checked = activeIds.includes(building.placeId);
                const disabled = !checked && atLimit;
                return (
                  <label
                    key={building.placeId}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                      disabled
                        ? "cursor-not-allowed bg-muted/20 text-muted-foreground/50"
                        : checked
                          ? "cursor-pointer border-primary bg-primary/10 font-medium text-foreground"
                          : "cursor-pointer bg-muted/30 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleBuildingId(building.placeId)}
                      className="accent-primary"
                    />
                    <span className="max-w-[150px] truncate">
                      {building.name}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Ranked Commute Sidebar List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {usedFallback && rankings.length > 0 && (
          <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            Note: Some legs used distance-based estimates (TravelTime rate limit or unreachable transit window).
          </div>
        )}

        {loading ? (
          <div className="space-y-2.5">
            <div className="h-28 animate-pulse rounded-lg border bg-muted/40" />
            <div className="h-28 animate-pulse rounded-lg border bg-muted/40" />
          </div>
        ) : saved.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center space-y-2">
            <FiSearch className="mx-auto h-5 w-5 text-muted-foreground" />
            <p className="text-sm font-medium">No saved buildings yet</p>
            <p className="text-xs text-muted-foreground">
              Search apartments on the map and save 2+ buildings to rank their weekly commutes here.
            </p>
            <Link
              href="/search"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Search Apartments
            </Link>
          </div>
        ) : activeIds.length === 0 ? (
          <p className="p-4 text-center text-xs text-muted-foreground">
            Check at least one saved building above to compare.
          </p>
        ) : destinations.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center space-y-2">
            <FiMapPin className="mx-auto h-5 w-5 text-muted-foreground" />
            <p className="text-sm font-medium">Add destinations first</p>
            <p className="text-xs text-muted-foreground">
              Add at least one regular destination (campus, work, gym) so we can rank your saved buildings.
            </p>
            <Link
              href="/destinations"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Add Destinations
            </Link>
          </div>
        ) : rankings.length === 0 ? (
          <p className="p-4 text-center text-xs text-muted-foreground">
            Check at least one saved building above to compare.
          </p>
        ) : (
          rankings.map((row, idx) => {
            const isSelected = selectedPlaceId === row.placeId;
            return (
              <div
                key={row.placeId}
                onClick={() => selectBuildingForRoutes(row)}
                className={cn(
                  "cursor-pointer rounded-lg border bg-card p-3.5 transition-all space-y-2.5",
                  isSelected
                    ? "border-primary ring-1 ring-primary/30 shadow-sm"
                    : "hover:border-primary/60"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">
                        {row.name}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {row.address}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="flex items-center justify-end gap-1 text-sm font-bold tabular-nums text-foreground">
                      <FiClock className="h-3.5 w-3.5 text-muted-foreground" />
                      {formatMinutes(row.weeklyMinutes)}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      per week
                    </div>
                  </div>
                </div>

                {/* Per-Destination Breakdown Table (numbers right-justified) */}
                <div className="rounded-md border bg-muted/25 px-2.5 py-1.5 text-xs">
                  <table className="w-full">
                    <tbody>
                      {row.breakdown.map((leg) => (
                        <tr
                          key={leg.destinationId}
                          className="border-b border-border/50 last:border-b-0"
                        >
                          <td className="py-1 font-medium text-foreground">
                            {leg.name}
                          </td>
                          <td className="py-1 capitalize text-muted-foreground">
                            {leg.mode} · {leg.tripsPerWeek}×
                          </td>
                          <td className="py-1 text-right tabular-nums text-muted-foreground">
                            {leg.oneWayMinutes}m ea
                          </td>
                          <td className="py-1 pl-2 text-right tabular-nums font-medium text-foreground">
                            {formatMinutes(leg.weeklyMinutes)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <Link
                    href={`/details/${encodeURIComponent(row.placeId)}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 font-medium text-link hover:underline"
                  >
                    Details <FiArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

function CompareParamsBridge() {
  const searchParams = useSearchParams();
  const hasIdsParam = searchParams.has("ids");
  const idsParam = searchParams.get("ids") ?? "";
  return (
    <CompareWorkspace
      key={`${hasIdsParam ? "1" : "0"}:${idsParam}`}
      idsParam={idsParam}
      hasIdsParam={hasIdsParam}
    />
  );
}

export default function ComparePage() {
  return (
    <ProtectedRoute allowedRoles={RENTER_ROLES}>
      <Suspense
        fallback={
          <aside className="flex w-full flex-col bg-background p-4 text-sm text-muted-foreground lg:w-[33%] lg:min-w-[360px] lg:border-r">
            Loading comparison...
          </aside>
        }
      >
        <CompareParamsBridge />
      </Suspense>
    </ProtectedRoute>
  );
}
