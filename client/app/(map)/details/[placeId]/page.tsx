"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  FiArrowLeft,
  FiHeart,
  FiMapPin,
  FiHome,
  FiUsers,
  FiClock,
  FiCheck,
  FiEdit2,
  FiAlertCircle,
  FiCompass,
} from "react-icons/fi";
import {
  claimBuilding,
  getBuildingDetails,
  saveBuilding,
  unclaimBuilding,
  unsaveBuilding,
  updateBuildingAmenities,
} from "@/services/buildingService";
import { getCommutes } from "@/services/destinationService";
import { getApiErrorMessage } from "@/services/api";
import { formatDate, formatMinutes } from "@/lib/format";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import type { BuildingCommuteRanking, BuildingDetailsResponse } from "@/types";
import TourRequestModal from "@/components/TourRequestModal";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export default function BuildingDetailsPage() {
  const params = useParams<{ placeId: string }>();
  const router = useRouter();
  const placeId = decodeURIComponent(params.placeId || "");

  const currentUser = useAuthStore((s) => s.currentUser);
  const setBuildings = useMapStore((s) => s.setBuildings);
  const setDestinationsOnMap = useMapStore((s) => s.setDestinations);
  const setRoutes = useMapStore((s) => s.setRoutes);
  const setSelectedPlaceId = useMapStore((s) => s.setSelectedPlaceId);
  const focusOn = useMapStore((s) => s.focusOn);
  const setPadding = useMapStore((s) => s.setPadding);

  const [details, setDetails] = useState<BuildingDetailsResponse | null>(null);
  const [commute, setCommute] = useState<BuildingCommuteRanking | null>(null);
  const [commuteLoading, setCommuteLoading] = useState(false);
  const [tourModalOpen, setTourModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"commute" | "info">("info");

  // Landlord amenities edit state
  const [editingAmenities, setEditingAmenities] = useState(false);
  const [amenitiesInput, setAmenitiesInput] = useState("");
  const [transitNotesInput, setTransitNotesInput] = useState("");

  const syncBuildingToMap = useCallback(
    (data: BuildingDetailsResponse) => {
      // Emphasize this building pin in the center of the persistent map
      setPadding({ left: 320, right: 360 });
      setBuildings(
        [
          {
            placeId: data.placeId,
            name: data.name,
            address: data.address,
            lat: data.lat,
            lon: data.lon,
            isSaved: data.isSaved,
            isClaimed: data.isClaimed,
            isManagedByMe: data.isManagedByMe,
            saveCount: data.saveCount,
          },
        ],
        false
      );
      setSelectedPlaceId(data.placeId);
      focusOn(data.lat, data.lon, 16);
    },
    [setBuildings, setSelectedPlaceId, focusOn, setPadding]
  );

  const loadDetails = useCallback(async () => {
    if (!placeId) return;
    setError(null);
    try {
      const data = await getBuildingDetails(placeId);
      setDetails(data);
      setAmenitiesInput(data.amenities.join(", "));
      setTransitNotesInput(data.transitNotes || "");
      syncBuildingToMap(data);
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to load details for this building.")
      );
    } finally {
      setLoading(false);
    }
  }, [placeId, syncBuildingToMap]);

  useEffect(() => {
    if (!placeId) return;
    let active = true;
    getBuildingDetails(placeId)
      .then((data) => {
        if (!active) return;
        setError(null);
        setDetails(data);
        setAmenitiesInput(data.amenities.join(", "));
        setTransitNotesInput(data.transitNotes || "");
        syncBuildingToMap(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          getApiErrorMessage(err, "Unable to load details for this building.")
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [placeId, syncBuildingToMap]);

  // Fetch live TravelTime weekly commutes for logged-in Renters and overlay routes on the map
  useEffect(() => {
    if (!placeId || currentUser?.role !== "RENTER") {
      setDestinationsOnMap([], false);
      setRoutes([]);
      return;
    }
    let active = true;
    getCommutes(currentUser._id, [placeId])
      .then((res) => {
        if (!active) return;
        const ranking = res.rankings[0] ?? null;
        setCommute(ranking);
        setDestinationsOnMap(
          res.destinations.map((d) => ({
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
        if (ranking && ranking.breakdown.length > 0) {
          setRoutes(
            ranking.breakdown.map((leg) => ({
              id: `${ranking.placeId}-${leg.destinationId}`,
              from: [ranking.lat, ranking.lon],
              to: [leg.lat, leg.lon],
              label: `${leg.name}: ${leg.oneWayMinutes} min (${leg.mode})`,
              mode: leg.mode,
            }))
          );
        } else {
          setRoutes([]);
        }
      })
      .catch(() => {
        if (active) setCommute(null);
      })
      .finally(() => {
        if (active) setCommuteLoading(false);
      });

    return () => {
      active = false;
    };
  }, [placeId, currentUser, setDestinationsOnMap, setRoutes]);

  const detailsReturnPath = `/details/${encodeURIComponent(placeId)}`;

  const handleToggleSave = async () => {
    if (!details) return;
    if (!currentUser) {
      router.push(`/login?next=${encodeURIComponent(detailsReturnPath)}`);
      return;
    }
    if (currentUser.role !== "RENTER") return;

    setActionBusy(true);
    setActionMessage(null);
    try {
      if (details.isSaved) {
        await unsaveBuilding(currentUser._id, details.placeId);
        setActionMessage("Removed from your saved buildings.");
      } else {
        await saveBuilding(currentUser._id, {
          placeId: details.placeId,
          name: details.name,
          address: details.address,
          lat: details.lat,
          lon: details.lon,
        });
        setActionMessage("Building saved! View it anytime on Compare or Profile.");
      }
      await loadDetails();
    } catch (err) {
      setActionMessage(getApiErrorMessage(err, "Unable to update saved status."));
    } finally {
      setActionBusy(false);
    }
  };

  const handleClaimToggle = async () => {
    if (!details) return;
    if (!currentUser) {
      router.push(`/login?next=${encodeURIComponent(detailsReturnPath)}`);
      return;
    }
    if (currentUser.role !== "LANDLORD") return;

    setActionBusy(true);
    setActionMessage(null);
    try {
      if (details.isManagedByMe) {
        await unclaimBuilding(details.placeId);
        setEditingAmenities(false);
        setActionMessage("Building unclaimed.");
      } else {
        await claimBuilding({
          placeId: details.placeId,
          name: details.name,
          address: details.address,
          lat: details.lat,
          lon: details.lon,
        });
        setActionMessage("Building claimed! You can now edit amenities and post units.");
      }
      await loadDetails();
    } catch (err) {
      setActionMessage(getApiErrorMessage(err, "Unable to update claim status."));
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveAmenities = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const amenities = amenitiesInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await updateBuildingAmenities(
        details.placeId,
        amenities,
        transitNotesInput.trim()
      );
      setEditingAmenities(false);
      setActionMessage("Building amenities and transit notes updated.");
      await loadDetails();
    } catch (err) {
      setActionMessage(getApiErrorMessage(err, "Unable to update amenities."));
    } finally {
      setActionBusy(false);
    }
  };

  if (loading && !details) {
    return (
      <div className="flex w-full items-center justify-center p-8 lg:pointer-events-auto lg:w-[320px] lg:border-r lg:bg-background/95">
        <span className="text-sm text-muted-foreground">
          Loading building details...
        </span>
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="w-full bg-background/95 p-6 lg:pointer-events-auto lg:w-[360px] lg:border-r">
        <Link
          href="/search"
          className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <FiArrowLeft className="h-4 w-4" />
          Back to Search
        </Link>
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error || "Building not found."}</span>
        </div>
      </div>
    );
  }

  const availableUnits = details.units.filter((u) => u.status === "AVAILABLE");

  return (
    <>
      {/* Mobile Tab Switcher (only shown below lg) */}
      <div className="flex border-b bg-background px-4 py-2 lg:hidden">
        <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMobileTab("commute")}
            className={cn(
              "rounded-md py-1.5 transition-colors",
              mobileTab === "commute"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground"
            )}
          >
            Weekly Commute
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("info")}
            className={cn(
              "rounded-md py-1.5 transition-colors",
              mobileTab === "info"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground"
            )}
          >
            Units & Info
          </button>
        </div>
      </div>

      {/* LEFT SIDEBAR: Building Header + Weekly Commute Panel */}
      <aside
        className={cn(
          "flex w-full flex-col bg-background/95 backdrop-blur lg:pointer-events-auto lg:h-full lg:w-[310px] lg:shrink-0 lg:border-r lg:shadow-lg",
          mobileTab === "commute" ? "flex" : "hidden lg:flex"
        )}
      >
        <div className="border-b p-4 space-y-2.5">
          <Link
            href="/search"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <FiArrowLeft className="h-3.5 w-3.5" />
            Back to Search
          </Link>

          <div>
            <h1 className="text-lg font-bold leading-snug text-foreground">
              {details.name}
            </h1>
            <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
              <FiMapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{details.address}</span>
            </p>
          </div>

          {/* Primary Renter / Anonymous Save Action */}
          {(!currentUser || currentUser.role === "RENTER") && (
            <Button
              type="button"
              variant={details.isSaved ? "outline" : "default"}
              className="w-full"
              disabled={actionBusy}
              onClick={handleToggleSave}
            >
              <FiHeart
                className={cn("h-4 w-4", details.isSaved && "fill-current")}
              />
              {details.isSaved ? "Saved (Click to Unsave)" : "Save Building"}
            </Button>
          )}

          {actionMessage && (
            <p className="rounded-md border bg-muted/50 px-2.5 py-1.5 text-xs text-foreground">
              {actionMessage}
            </p>
          )}
        </div>

        {/* Weekly Commute Panel */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <FiClock className="h-3.5 w-3.5" />
              Weekly Commute Panel
            </h2>
            {currentUser?.role === "RENTER" && (
              <Link
                href="/compare"
                className="text-xs font-medium text-primary hover:underline"
              >
                Compare →
              </Link>
            )}
          </div>

          {!currentUser ? (
            <div className="rounded-lg border border-dashed bg-muted/30 p-4 space-y-3">
              <p className="text-xs text-muted-foreground">
                Log in as a Renter to calculate total weekly round-trip commute
                times from this building to your campus, work, gym, and groceries.
              </p>
              <Link
                href={`/login?next=${encodeURIComponent(detailsReturnPath)}`}
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "w-full"
                )}
              >
                Log in to see commutes
              </Link>
            </div>
          ) : currentUser.role === "RENTER" ? (
            commuteLoading ? (
              <div className="space-y-2">
                <div className="h-14 animate-pulse rounded-lg border bg-muted/40" />
                <div className="h-24 animate-pulse rounded-lg border bg-muted/40" />
              </div>
            ) : commute && commute.breakdown.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border bg-card p-3">
                  <span className="text-xs font-medium text-muted-foreground">
                    Total Weekly Commute
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-foreground">
                    {formatMinutes(commute.weeklyMinutes)}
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
                      {commute.breakdown.map((leg) => (
                        <tr
                          key={leg.destinationId}
                          className="border-b border-border/50 last:border-b-0"
                        >
                          <td className="py-2">
                            <div className="font-medium text-foreground">
                              {leg.name}
                            </div>
                            <div className="capitalize text-[11px] text-muted-foreground">
                              {leg.mode} · {leg.tripsPerWeek}×/wk RT
                            </div>
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">
                            {leg.oneWayMinutes} min
                          </td>
                          <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold text-foreground">
                            {formatMinutes(leg.weeklyMinutes)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/destinations"
                    className={buttonVariants({ variant: "outline", size: "xs" })}
                  >
                    Edit Destinations
                  </Link>
                  <Link
                    href="/compare"
                    className={buttonVariants({ variant: "default", size: "xs" })}
                  >
                    Compare Saved
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border bg-muted/30 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <FiCompass className="h-4 w-4 text-primary" />
                  <span>No destinations set yet</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Add your regular destinations to see one-way and total weekly
                  round-trip travel times for this building.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href="/destinations"
                    className={buttonVariants({ variant: "default", size: "sm" })}
                  >
                    Add Destinations
                  </Link>
                </div>
              </div>
            )
          ) : (
            <div className="rounded-lg border bg-muted/30 p-3.5 text-xs text-muted-foreground">
              Signed in as a <strong className="text-foreground">Landlord</strong>.
              Use the right panel to claim this building, manage amenities, and
              publish unit availability.
            </div>
          )}

          <Separator />

          {/* Coordinates / Remote Metadata */}
          <div className="space-y-1.5 text-xs text-muted-foreground">
            <div className="font-semibold uppercase tracking-wide">
              Location Details
            </div>
            {details.neighborhood && (
              <div className="flex justify-between">
                <span>Neighborhood</span>
                <span className="font-medium text-foreground">
                  {details.neighborhood}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Coordinates</span>
              <span className="font-mono tabular-nums text-foreground">
                {details.lat.toFixed(4)}, {details.lon.toFixed(4)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Total Saves</span>
              <span className="font-mono tabular-nums text-foreground">
                {details.saveCount}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* RIGHT SIDEBAR: Unit Availability, Landlord Info, Amenities, Savers */}
      <aside
        className={cn(
          "flex w-full flex-col bg-background/95 backdrop-blur lg:pointer-events-auto lg:h-full lg:w-[340px] lg:shrink-0 lg:border-l lg:shadow-lg",
          mobileTab === "info" ? "flex" : "hidden lg:flex"
        )}
      >
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Landlord & Management Section */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <FiHome className="h-3.5 w-3.5" />
                Building Management
              </h2>
              {details.isClaimed ? (
                <Badge variant="secondary" className="text-[11px]">
                  <FiCheck className="mr-1 h-3 w-3" />
                  Claimed
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[11px]">
                  Unclaimed
                </Badge>
              )}
            </div>

            {details.landlord ? (
              <div className="rounded-lg border bg-card p-3 space-y-2">
                <Link
                  href={`/profile/${details.landlord._id}`}
                  className="block group"
                >
                  <div className="text-sm font-semibold group-hover:underline">
                    {details.landlord.companyName || details.landlord.displayName}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Managed by {details.landlord.displayName} (@
                    {details.landlord.username})
                  </div>
                </Link>
                {details.landlord.officePhone && (
                  <p className="text-xs text-muted-foreground">
                    Office: <span className="text-foreground">{details.landlord.officePhone}</span>
                  </p>
                )}

                {/* Renter / Anonymous Contact / Request Tour Action */}
                {(!currentUser || currentUser.role === "RENTER") && (
                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      if (!currentUser) {
                        router.push(
                          `/login?next=${encodeURIComponent(detailsReturnPath)}`
                        );
                        return;
                      }
                      setTourModalOpen(true);
                    }}
                  >
                    Request Tour / Contact Landlord
                  </Button>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                No landlord has claimed this building yet.
              </div>
            )}

            {/* Landlord Claim / Unclaim Controls */}
            {currentUser?.role === "LANDLORD" && (
              <div className="flex flex-wrap gap-2">
                {!details.isClaimed && (
                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    disabled={actionBusy}
                    onClick={handleClaimToggle}
                  >
                    Claim This Building
                  </Button>
                )}
                {details.isManagedByMe && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setEditingAmenities((prev) => !prev)}
                    >
                      <FiEdit2 className="h-3.5 w-3.5" />
                      {editingAmenities ? "Close Editor" : "Edit Amenities"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={actionBusy}
                      onClick={handleClaimToggle}
                    >
                      Unclaim
                    </Button>
                  </>
                )}
              </div>
            )}

            {/* Inline Amenities Editor for Owning Landlord */}
            {details.isManagedByMe && editingAmenities && (
              <form
                onSubmit={handleSaveAmenities}
                className="space-y-3 rounded-lg border bg-muted/30 p-3"
              >
                <div className="space-y-1">
                  <Label htmlFor="amenities-input" className="text-xs">
                    Amenities (comma-separated)
                  </Label>
                  <Input
                    id="amenities-input"
                    type="text"
                    placeholder="Bike Storage, In-Building Laundry, Elevator"
                    value={amenitiesInput}
                    onChange={(e) => setAmenitiesInput(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="transit-notes-input" className="text-xs">
                    Transit & Parking Notes
                  </Label>
                  <Input
                    id="transit-notes-input"
                    type="text"
                    placeholder="e.g. 3 min walk to Green Line (Fenway)"
                    value={transitNotesInput}
                    onChange={(e) => setTransitNotesInput(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  className="w-full"
                  disabled={actionBusy}
                >
                  Save Building Info
                </Button>
              </form>
            )}
          </section>

          {/* Amenities & Transit Notes Display */}
          {(details.amenities.length > 0 || details.transitNotes) && (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Amenities & Transit
              </h3>
              {details.amenities.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {details.amenities.map((amenity) => (
                    <Badge key={amenity} variant="outline" className="text-xs">
                      {amenity}
                    </Badge>
                  ))}
                </div>
              )}
              {details.transitNotes && (
                <p className="text-xs text-muted-foreground">
                  {details.transitNotes}
                </p>
              )}
            </section>
          )}

          <Separator />

          {/* Unit Availability (No Pricing per Spec) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Unit Availability ({availableUnits.length} Available)
              </h2>
              {details.isManagedByMe && (
                <Link
                  href={`/manage?building=${encodeURIComponent(details.placeId)}`}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Manage Units →
                </Link>
              )}
            </div>

            {details.units.length > 0 ? (
              <div className="space-y-2">
                {details.units.map((unit) => (
                  <div
                    key={unit._id}
                    className="rounded-lg border bg-card p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        Unit {unit.unitNumber}
                      </span>
                      <Badge
                        variant={
                          unit.status === "AVAILABLE" ? "default" : "secondary"
                        }
                        className="text-[11px]"
                      >
                        {unit.status === "AVAILABLE" ? "Available" : "Leased"}
                      </Badge>
                    </div>
                    <div className="text-muted-foreground">
                      {unit.bedrooms === 0 ? "Studio" : `${unit.bedrooms} Bed`} ·{" "}
                      {unit.bathrooms} Bath · Avail {formatDate(unit.availableDate)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No unit availability posted yet for this building.
              </p>
            )}
          </section>

          <Separator />

          {/* Renters Who Saved This Building (Required Local User Links) */}
          <section className="space-y-2.5">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <FiUsers className="h-3.5 w-3.5" />
              Saved By ({details.saveCount} Renter
              {details.saveCount === 1 ? "" : "s"})
            </h2>

            {details.savers.length > 0 ? (
              <div className="space-y-1.5">
                {details.savers.map((item) => {
                  const isOwn = currentUser?._id === item.renter._id;
                  return (
                    <Link
                      key={item.renter._id}
                      href={isOwn ? "/profile" : `/profile/${item.renter._id}`}
                      className="flex items-center justify-between rounded-md border bg-card px-3 py-2 text-xs transition-colors hover:border-primary"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-foreground">
                          {item.renter.displayName}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          @{item.renter.username}
                        </span>
                      </div>
                      <span className="shrink-0 text-primary">Profile →</span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Be the first renter to save this building.
              </p>
            )}
          </section>
        </div>
      </aside>

      <TourRequestModal
        open={tourModalOpen}
        onClose={() => setTourModalOpen(false)}
        placeId={details.placeId}
        buildingName={details.name}
        buildingAddress={details.address}
        availableUnits={availableUnits}
        onSubmitted={() => {
          setActionMessage(
            "Tour request sent to the landlord! Track its status on Home or Profile."
          );
        }}
      />
    </>
  );
}
