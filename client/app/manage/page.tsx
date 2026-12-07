"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FiHome,
  FiPlus,
  FiTrash2,
  FiExternalLink,
  FiAlertCircle,
  FiCheck,
  FiSearch,
} from "react-icons/fi";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuthStore } from "@/store/useAuthStore";
import {
  getLandlordBuildings,
  unclaimBuilding,
  updateBuildingAmenities,
} from "@/services/buildingService";
import {
  createUnit,
  deleteUnit,
  getBuildingUnits,
  updateUnit,
} from "@/services/listingService";
import { getApiErrorMessage } from "@/services/api";
import { formatDate } from "@/lib/format";
import type { ManagedBuildingItem, UnitListingItem, UserRole } from "@/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

const LANDLORD_ROLES: UserRole[] = ["LANDLORD"];

function ManageWorkspace({ selectedPlaceId }: { selectedPlaceId: string }) {
  const router = useRouter();
  const currentUser = useAuthStore((s) => s.currentUser);

  const [buildings, setBuildings] = useState<ManagedBuildingItem[]>([]);
  const [units, setUnits] = useState<UnitListingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Amenities form state
  const [amenitiesInput, setAmenitiesInput] = useState("");
  const [transitNotesInput, setTransitNotesInput] = useState("");

  // Add unit form state (no pricing per spec)
  const [unitNumber, setUnitNumber] = useState("");
  const [bedrooms, setBedrooms] = useState("1");
  const [bathrooms, setBathrooms] = useState("1");
  const [availableDate, setAvailableDate] = useState(() =>
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [unitStatus, setUnitStatus] = useState<"AVAILABLE" | "LEASED">(
    "AVAILABLE"
  );

  const activeBuilding =
    buildings.find((b) => b.placeId === selectedPlaceId) || buildings[0] || null;

  const refreshBuildings = useCallback(async () => {
    if (!currentUser) return;
    const list = await getLandlordBuildings(currentUser._id);
    setBuildings(list);
    return list;
  }, [currentUser]);

  // Load landlord's claimed buildings
  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    getLandlordBuildings(currentUser._id)
      .then((list) => {
        if (!active) return;
        setBuildings(list);
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, "Unable to load managed buildings."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser]);

  // Load units + sync amenities whenever activeBuilding changes
  const activePlaceId = activeBuilding?.placeId || "";
  useEffect(() => {
    if (!activePlaceId) return;
    let active = true;
    getBuildingUnits(activePlaceId)
      .then((list) => {
        if (!active) return;
        setUnits(list);
        const match = buildings.find((b) => b.placeId === activePlaceId);
        if (match) {
          setAmenitiesInput((match.amenities || []).join(", "));
          setTransitNotesInput(match.transitNotes || "");
        }
      })
      .catch(() => {
        if (active) setUnits([]);
      });
    return () => {
      active = false;
    };
  }, [activePlaceId, buildings]);

  const handleSaveAmenities = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBuilding) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const amenities = amenitiesInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await updateBuildingAmenities(
        activeBuilding.placeId,
        amenities,
        transitNotesInput.trim()
      );
      await refreshBuildings();
      setNotice("Updated building amenities and transit notes.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update amenities."));
    } finally {
      setBusy(false);
    }
  };

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBuilding) return;
    setError(null);
    setNotice(null);

    if (!unitNumber.trim()) {
      setError("Enter a unit number or label (e.g. 3B, 204).");
      return;
    }

    setBusy(true);
    try {
      const created = await createUnit(activeBuilding.placeId, {
        unitNumber: unitNumber.trim(),
        bedrooms: Number(bedrooms) || 0,
        bathrooms: Number(bathrooms) || 1,
        availableDate,
        status: unitStatus,
      });
      setUnits((prev) => [created, ...prev]);
      setUnitNumber("");
      setNotice(`Added Unit ${created.unitNumber} to ${activeBuilding.name}.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to create unit listing."));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleUnitStatus = async (unit: UnitListingItem) => {
    setBusy(true);
    setError(null);
    try {
      const nextStatus = unit.status === "AVAILABLE" ? "LEASED" : "AVAILABLE";
      const updated = await updateUnit(unit._id, { status: nextStatus });
      setUnits((prev) => prev.map((u) => (u._id === unit._id ? updated : u)));
      setNotice(`Marked Unit ${unit.unitNumber} as ${nextStatus.toLowerCase()}.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update unit status."));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUnit = async (unit: UnitListingItem) => {
    setBusy(true);
    setError(null);
    try {
      await deleteUnit(unit._id);
      setUnits((prev) => prev.filter((u) => u._id !== unit._id));
      setNotice(`Deleted Unit ${unit.unitNumber}.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to delete unit."));
    } finally {
      setBusy(false);
    }
  };

  const handleUnclaim = async () => {
    if (!activeBuilding) return;
    setBusy(true);
    setError(null);
    try {
      await unclaimBuilding(activeBuilding.placeId);
      const remaining = await refreshBuildings();
      setNotice(`Unclaimed ${activeBuilding.name}.`);
      if (remaining && remaining.length > 0) {
        router.push(
          `/manage?building=${encodeURIComponent(remaining[0].placeId)}`
        );
      } else {
        router.push("/manage");
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to unclaim building."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Manage Buildings & Unit Availability
          </h1>
          <p className="text-sm text-muted-foreground">
            Edit amenities and publish available units for buildings you&apos;ve claimed on the map.
          </p>
        </div>
        <Link
          href="/search"
          className={buttonVariants({ variant: "default", size: "sm" })}
        >
          <FiSearch className="h-4 w-4" />
          Find & Claim Apartment
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm text-foreground">
          <FiCheck className="h-4 w-4 text-link" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="h-48 animate-pulse rounded-xl border bg-muted/40" />
          <div className="h-64 animate-pulse rounded-xl border bg-muted/40 lg:col-span-2" />
        </div>
      ) : buildings.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center space-y-3">
            <FiHome className="h-8 w-8 text-muted-foreground" />
            <div className="space-y-1">
              <h2 className="text-base font-semibold">No claimed buildings yet</h2>
              <p className="max-w-md text-sm text-muted-foreground">
                Search for an apartment building on the map, open its details page, and click &ldquo;Claim This Building&rdquo; to manage it here.
              </p>
            </div>
            <Link
              href="/search"
              className={buttonVariants({ variant: "default" })}
            >
              Find Buildings to Claim
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left Column: Claimed Buildings List */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Your Claimed Buildings ({buildings.length})
            </h2>
            {buildings.map((b) => {
              const isSelected = activeBuilding?.placeId === b.placeId;
              return (
                <button
                  key={b.placeId}
                  type="button"
                  onClick={() =>
                    router.push(
                      `/manage?building=${encodeURIComponent(b.placeId)}`
                    )
                  }
                  className={cn(
                    "w-full rounded-lg border bg-card p-3.5 text-left transition-all",
                    isSelected
                      ? "border-primary ring-1 ring-primary/30 shadow-xs"
                      : "hover:border-primary/60"
                  )}
                >
                  <div className="text-sm font-semibold text-foreground">
                    {b.name}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {b.address}
                  </div>
                  {b.amenities.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {b.amenities.slice(0, 3).map((a) => (
                        <Badge key={a} variant="secondary" className="text-[11px]">
                          {a}
                        </Badge>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right 2 Columns: Selected Building Amenities & Unit Availability CRUD */}
          {activeBuilding && (
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      {activeBuilding.name}
                    </CardTitle>
                    <CardDescription>{activeBuilding.address}</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/details/${encodeURIComponent(activeBuilding.placeId)}`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      <FiExternalLink className="h-3.5 w-3.5" />
                      Public Page
                    </Link>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={busy}
                      onClick={handleUnclaim}
                    >
                      Unclaim
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveAmenities} className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="manage-amenities">
                          Amenities (comma-separated)
                        </Label>
                        <Input
                          id="manage-amenities"
                          type="text"
                          placeholder="Bike Storage, Elevator, Laundry"
                          value={amenitiesInput}
                          onChange={(e) => setAmenitiesInput(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="manage-transit">
                          Transit & Parking Notes
                        </Label>
                        <Input
                          id="manage-transit"
                          type="text"
                          placeholder="e.g. 2 min walk to Green Line"
                          value={transitNotesInput}
                          onChange={(e) => setTransitNotesInput(e.target.value)}
                        />
                      </div>
                    </div>
                    <Button type="submit" size="sm" disabled={busy}>
                      Save Building Info
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Unit Availability CRUD (No Pricing) */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Unit Availability ({units.length})
                  </CardTitle>
                  <CardDescription>
                    Add or update unit availability so renters can request tours for specific units.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <form
                    onSubmit={handleAddUnit}
                    className="grid grid-cols-1 gap-3 rounded-lg border bg-muted/30 p-3.5 sm:grid-cols-5"
                  >
                    <div className="space-y-1">
                      <Label htmlFor="unit-num" className="text-xs">
                        Unit # *
                      </Label>
                      <Input
                        id="unit-num"
                        type="text"
                        placeholder="e.g. 4B"
                        value={unitNumber}
                        onChange={(e) => setUnitNumber(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="unit-beds" className="text-xs">
                        Beds (0 = Studio)
                      </Label>
                      <Input
                        id="unit-beds"
                        type="number"
                        min={0}
                        max={10}
                        placeholder="1"
                        value={bedrooms}
                        onChange={(e) => setBedrooms(e.target.value)}
                        className="text-right tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="unit-baths" className="text-xs">
                        Baths
                      </Label>
                      <Input
                        id="unit-baths"
                        type="number"
                        min={0.5}
                        max={10}
                        step={0.5}
                        placeholder="1"
                        value={bathrooms}
                        onChange={(e) => setBathrooms(e.target.value)}
                        className="text-right tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="unit-date" className="text-xs">
                        Available Date
                      </Label>
                      <Input
                        id="unit-date"
                        type="date"
                        value={availableDate}
                        onChange={(e) => setAvailableDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="unit-status" className="text-xs">
                        Status
                      </Label>
                      <select
                        id="unit-status"
                        value={unitStatus}
                        onChange={(e) =>
                          setUnitStatus(
                            e.target.value as "AVAILABLE" | "LEASED"
                          )
                        }
                        className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-sm"
                      >
                        <option value="AVAILABLE">Available</option>
                        <option value="LEASED">Leased</option>
                      </select>
                    </div>
                    <div className="sm:col-span-5">
                      <Button type="submit" size="sm" disabled={busy}>
                        <FiPlus className="h-4 w-4" />
                        Add Unit Listing
                      </Button>
                    </div>
                  </form>

                  {/* Units Table/List */}
                  {units.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No units listed for {activeBuilding.name} yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {units.map((u) => (
                        <div
                          key={u._id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                        >
                          <div>
                            <div className="flex items-center gap-2 font-semibold">
                              <span>Unit {u.unitNumber}</span>
                              <Badge
                                variant={
                                  u.status === "AVAILABLE"
                                    ? "available"
                                    : "muted"
                                }
                                className="text-xs"
                              >
                                {u.status === "AVAILABLE"
                                  ? "Available"
                                  : "Leased"}
                              </Badge>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {u.bedrooms === 0
                                ? "Studio"
                                : `${u.bedrooms} Bed`}{" "}
                              · {u.bathrooms} Bath · Available{" "}
                              {formatDate(u.availableDate)}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => handleToggleUnitStatus(u)}
                            >
                              Mark{" "}
                              {u.status === "AVAILABLE"
                                ? "Leased"
                                : "Available"}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={busy}
                              aria-label={`Delete unit ${u.unitNumber}`}
                              onClick={() => handleDeleteUnit(u)}
                              className="text-destructive hover:text-destructive"
                            >
                              <FiTrash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

function ManageParamsBridge() {
  const searchParams = useSearchParams();
  const buildingParam = searchParams.get("building") || "";
  return <ManageWorkspace selectedPlaceId={buildingParam} />;
}

export default function ManageBuildingsPage() {
  return (
    <ProtectedRoute allowedRoles={LANDLORD_ROLES}>
      <Suspense
        fallback={
          <div className="p-8 text-sm text-muted-foreground">
            Loading building manager...
          </div>
        }
      >
        <ManageParamsBridge />
      </Suspense>
    </ProtectedRoute>
  );
}
