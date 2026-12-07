"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FiSearch,
  FiMapPin,
  FiHome,
  FiBookmark,
  FiAlertCircle,
  FiX,
} from "react-icons/fi";
import {
  autocompleteAddress,
  getSavedBuildings,
  searchBuildings,
} from "@/services/buildingService";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore, type MapBuildingPin } from "@/store/useMapStore";
import { formatDate } from "@/lib/format";
import type {
  BuildingSummary,
  SavedBuildingEntry,
  SearchBuildingResult,
} from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const QUICK_SEARCHES = [
  "Fenway, Boston",
  "Back Bay, Boston",
  "Mission Hill, Boston",
  "Cambridge, MA",
];

function SearchSidebarContent({ criteriaParam }: { criteriaParam: string }) {
  const router = useRouter();
  const trimmedCriteria = criteriaParam.trim();
  const currentUser = useAuthStore((s) => s.currentUser);
  const isRenter = currentUser?.role === "RENTER";

  const [activeTab, setActiveTab] = useState<"search" | "saved">("search");
  const [query, setQuery] = useState(criteriaParam);
  const [suggestions, setSuggestions] = useState<BuildingSummary[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [results, setResults] = useState<SearchBuildingResult[]>([]);
  const [savedEntries, setSavedEntries] = useState<SavedBuildingEntry[]>([]);
  const [loading, setLoading] = useState(Boolean(trimmedCriteria));
  const [error, setError] = useState<string | null>(null);

  const setBuildings = useMapStore((s) => s.setBuildings);
  const setRoutes = useMapStore((s) => s.setRoutes);
  const setSelectedPlaceId = useMapStore((s) => s.setSelectedPlaceId);
  const hoveredPlaceId = useMapStore((s) => s.hoveredPlaceId);
  const setHoveredPlaceId = useMapStore((s) => s.setHoveredPlaceId);
  const setPadding = useMapStore((s) => s.setPadding);

  // Configure 30/70 desktop map padding & clear route overlays on Apartments page
  useEffect(() => {
    setPadding({ left: 420, right: 32 });
    setSelectedPlaceId(null);
    setRoutes([]);
  }, [setPadding, setSelectedPlaceId, setRoutes]);

  // Load the logged-in Renter's saved apartments for the Saved tab & map pins
  useEffect(() => {
    if (!currentUser || currentUser.role !== "RENTER") return;
    let active = true;
    getSavedBuildings(currentUser._id)
      .then((list) => {
        if (active) setSavedEntries(list);
      })
      .catch(() => {
        if (active) setSavedEntries([]);
      });
    return () => {
      active = false;
    };
  }, [currentUser]);

  // Debounced Geoapify autocomplete while typing in the Apartments search box
  useEffect(() => {
    const trimmed = query.trim();
    if (!showSuggestions || trimmed.length < 3 || trimmed === trimmedCriteria) {
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      autocompleteAddress(trimmed)
        .then((items) => {
          if (active) setSuggestions(items);
        })
        .catch(() => {
          if (active) setSuggestions([]);
        });
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, showSuggestions, trimmedCriteria]);

  // Fetch Geoapify search results whenever URL ?criteria= changes
  useEffect(() => {
    if (!trimmedCriteria) return;
    let active = true;

    searchBuildings(trimmedCriteria)
      .then((data) => {
        if (!active) return;
        setError(null);
        setResults(data.results);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          getApiErrorMessage(
            err,
            "Unable to search buildings right now. Please try again."
          )
        );
        setResults([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [trimmedCriteria]);

  // Combine search result pins + saved apartment pins so saved buildings stay visible on the map
  const mapPins = useMemo<MapBuildingPin[]>(() => {
    const byId = new Map<string, MapBuildingPin>();

    if (activeTab === "search" && trimmedCriteria) {
      for (const r of results) {
        byId.set(r.placeId, {
          placeId: r.placeId,
          name: r.name,
          address: r.address,
          lat: r.lat,
          lon: r.lon,
          isSaved: r.isSaved,
          isClaimed: r.isClaimed,
          isManagedByMe: r.isManagedByMe,
          availableUnitCount: r.availableUnitCount,
        });
      }
    }

    if (isRenter) {
      for (const { building } of savedEntries) {
        const existing = byId.get(building.placeId);
        if (existing) {
          existing.isSaved = true;
        } else {
          byId.set(building.placeId, {
            placeId: building.placeId,
            name: building.name,
            address: building.address,
            lat: building.lat,
            lon: building.lon,
            isSaved: true,
            isClaimed: Boolean(building.landlord),
          });
        }
      }
    }

    return Array.from(byId.values());
  }, [activeTab, trimmedCriteria, results, isRenter, savedEntries]);

  useEffect(() => {
    setBuildings(mapPins, mapPins.length > 0);
  }, [mapPins, setBuildings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    setSuggestions([]);
    setActiveTab("search");
    const trimmed = query.trim();
    if (!trimmed) {
      router.push("/search");
      return;
    }
    router.push(`/search?criteria=${encodeURIComponent(trimmed)}`);
  };

  const handleQuickSearch = (term: string) => {
    setShowSuggestions(false);
    setSuggestions([]);
    setActiveTab("search");
    setQuery(term);
    router.push(`/search?criteria=${encodeURIComponent(term)}`);
  };

  const effectiveTab = isRenter ? activeTab : "search";

  return (
    <aside className="flex w-full flex-1 flex-col bg-background/95 backdrop-blur lg:pointer-events-auto lg:h-full lg:w-[30%] lg:min-w-[340px] lg:max-w-[440px] lg:flex-none lg:border-r lg:shadow-lg">
      {/* Search Form Header */}
      <div className="border-b p-4">
        <form onSubmit={handleSubmit} className="space-y-2">
          <h1 className="text-base font-bold">Find Apartments</h1>
          <div className="space-y-1">
            <Label htmlFor="building-search" className="text-xs text-muted-foreground">
              Neighborhood or address
            </Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <FiSearch className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="building-search"
                  type="text"
                  autoComplete="off"
                  placeholder="e.g. Fenway, Boston"
                  value={query}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuery(val);
                    setShowSuggestions(true);
                    if (val.trim().length < 3) setSuggestions([]);
                  }}
                  className="h-10 pl-8 pr-8 lg:h-9"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery("");
                      setSuggestions([]);
                      setShowSuggestions(false);
                      router.push("/search");
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <FiX className="h-3.5 w-3.5" />
                  </button>
                )}
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-md border bg-background shadow-lg">
                    {suggestions.map((s) => (
                      <button
                        key={s.placeId}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleQuickSearch(s.address)}
                        className="block w-full border-b px-3 py-2 text-left text-xs last:border-b-0 hover:bg-muted"
                      >
                        <div className="font-medium text-foreground">
                          {s.name}
                        </div>
                        <div className="truncate text-muted-foreground">
                          {s.address}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <Button type="submit" disabled={loading} className="h-10 lg:h-9">
                {loading ? "..." : "Search"}
              </Button>
            </div>
          </div>
        </form>

        {/* Quick Area Chips */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {QUICK_SEARCHES.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => handleQuickSearch(term)}
              className="rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
            >
              {term}
            </button>
          ))}
        </div>

        {/* Renter Search / Saved Apartments Tab Switcher */}
        {isRenter && (
          <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab("search")}
              className={cn(
                "rounded-md py-1.5 transition-colors",
                effectiveTab === "search"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Search Results{trimmedCriteria ? ` (${results.length})` : ""}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("saved")}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 transition-colors",
                effectiveTab === "saved"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <FiBookmark className="h-3.5 w-3.5" />
              Saved ({savedEntries.length})
            </button>
          </div>
        )}
      </div>

      {/* Results or Saved List */}
      <div className="flex-1 overflow-y-auto p-3">
        {effectiveTab === "saved" ? (
          savedEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center">
              <FiBookmark className="h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">
                No saved apartments yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Search for a neighborhood and bookmark buildings from their
                details page to see them here and on the map.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                <span>
                  {savedEntries.length} saved apartment
                  {savedEntries.length === 1 ? "" : "s"}
                </span>
                <span>Shown as blue bookmark pins</span>
              </div>
              {savedEntries.map(({ building, savedAt }) => {
                const isHovered = hoveredPlaceId === building.placeId;
                return (
                  <Link
                    key={building.placeId}
                    href={`/details/${encodeURIComponent(building.placeId)}`}
                    onMouseEnter={() => setHoveredPlaceId(building.placeId)}
                    onMouseLeave={() => setHoveredPlaceId(null)}
                    className={cn(
                      "block rounded-lg border bg-card p-3 transition-all",
                      isHovered
                        ? "border-primary shadow-sm ring-1 ring-primary/30"
                        : "hover:border-primary/60",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-foreground">
                          {building.name}
                        </h3>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {building.address}
                        </p>
                      </div>
                      <FiBookmark className="mt-0.5 h-4 w-4 shrink-0 fill-current text-link" />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                      <Badge variant="default" className="text-[11px]">
                        Saved
                      </Badge>
                      <span>Saved {formatDate(savedAt)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )
        ) : (
          <>
            {error && (
              <div
                role="alert"
                className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              >
                <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {!trimmedCriteria ? (
              <div className="space-y-3">
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center">
                  <FiMapPin className="h-6 w-6 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium">
                    Find apartment buildings
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Search any neighborhood or address to check availability,
                    and compare commutes.
                  </p>
                </div>

                {isRenter && savedEntries.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        <FiBookmark className="h-3.5 w-3.5" />
                        Your Saved Apartments ({savedEntries.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab("saved")}
                        className="text-link hover:underline"
                      >
                        View all →
                      </button>
                    </div>
                    {savedEntries.slice(0, 3).map(({ building }) => {
                      const isHovered = hoveredPlaceId === building.placeId;
                      return (
                        <Link
                          key={building.placeId}
                          href={`/details/${encodeURIComponent(building.placeId)}`}
                          onMouseEnter={() =>
                            setHoveredPlaceId(building.placeId)
                          }
                          onMouseLeave={() => setHoveredPlaceId(null)}
                          className={cn(
                            "block rounded-lg border bg-card p-3 transition-all",
                            isHovered
                              ? "border-primary shadow-sm ring-1 ring-primary/30"
                              : "hover:border-primary/60",
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-semibold text-foreground">
                                {building.name}
                              </h3>
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                {building.address}
                              </p>
                            </div>
                            <FiBookmark className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-current text-link" />
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : loading ? (
              <div className="space-y-2.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 animate-pulse rounded-lg border bg-muted/40"
                  />
                ))}
              </div>
            ) : results.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="text-sm font-medium">No buildings found</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Try a broader neighborhood name like &ldquo;Fenway,
                  Boston&rdquo; or &ldquo;Back Bay, Boston&rdquo;.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                  <span>
                    {results.length} building{results.length === 1 ? "" : "s"}{" "}
                    near{" "}
                    <span className="font-medium text-foreground">
                      {trimmedCriteria}
                    </span>
                  </span>
                  <span>Click pin or card</span>
                </div>

                {results.map((b) => {
                  const isHovered = hoveredPlaceId === b.placeId;
                  return (
                    <Link
                      key={b.placeId}
                      href={`/details/${encodeURIComponent(b.placeId)}`}
                      onMouseEnter={() => setHoveredPlaceId(b.placeId)}
                      onMouseLeave={() => setHoveredPlaceId(null)}
                      className={cn(
                        "block rounded-lg border bg-card p-3 transition-all",
                        isHovered
                          ? "border-primary shadow-sm ring-1 ring-primary/30"
                          : "hover:border-primary/60",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-foreground">
                            {b.name}
                          </h3>
                          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                            {b.address}
                          </p>
                        </div>
                        {b.isSaved ? (
                          <FiBookmark className="mt-0.5 h-4 w-4 shrink-0 fill-current text-link" />
                        ) : (
                          <FiMapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                      </div>

                      {/* Local DB Augmentations */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {b.isSaved && (
                          <Badge variant="default" className="text-[11px]">
                            Saved
                          </Badge>
                        )}
                        {b.isManagedByMe && (
                          <Badge variant="secondary" className="text-[11px]">
                            Managed by you
                          </Badge>
                        )}
                        {b.isClaimed && !b.isManagedByMe && (
                          <Badge variant="outline" className="text-[11px]">
                            <FiHome className="mr-1 h-3 w-3" />
                            Claimed
                          </Badge>
                        )}
                        <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                          {b.availableUnitCount} available unit
                          {b.availableUnitCount === 1 ? "" : "s"}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

function SearchParamsBridge() {
  const searchParams = useSearchParams();
  const criteriaParam = searchParams.get("criteria") || "";
  return (
    <SearchSidebarContent key={criteriaParam} criteriaParam={criteriaParam} />
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <aside className="flex w-full flex-col bg-background p-4 text-sm text-muted-foreground lg:w-[30%] lg:min-w-[340px] lg:border-r">
          Loading apartments...
        </aside>
      }
    >
      <SearchParamsBridge />
    </Suspense>
  );
}
