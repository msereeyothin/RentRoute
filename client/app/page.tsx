"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FiSearch,
  FiCompass,
  FiMapPin,
  FiHome,
  FiInbox,
  FiArrowRight,
  FiClock,
} from "react-icons/fi";
import { useAuthStore } from "@/store/useAuthStore";
import { getHomeFeed } from "@/services/userService";
import {
  getLandlordBuildings,
  getSavedBuildings,
} from "@/services/buildingService";
import { getCommutes, getDestinations } from "@/services/destinationService";
import { getLandlordUnits } from "@/services/listingService";
import { getInquiries } from "@/services/inquiryService";
import { formatDate, formatMinutes } from "@/lib/format";
import type {
  BuildingCommuteRanking,
  DestinationItem,
  HomeFeedResponse,
  LandlordUnitWithBuilding,
  LandlordUser,
  ManagedBuildingItem,
  SavedBuildingEntry,
  TourRequestItem,
} from "@/types";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function HomePage() {
  const { currentUser, isHydrated } = useAuthStore();
  const [feed, setFeed] = useState<HomeFeedResponse | null>(null);
  const [feedError, setFeedError] = useState(false);

  // Renter live home data
  const [savedBuildings, setSavedBuildings] = useState<SavedBuildingEntry[]>(
    [],
  );
  const [destinations, setDestinations] = useState<DestinationItem[]>([]);
  const [rankings, setRankings] = useState<BuildingCommuteRanking[]>([]);
  const [renterInquiries, setRenterInquiries] = useState<TourRequestItem[]>([]);

  // Landlord live home data
  const [managedBuildings, setManagedBuildings] = useState<
    ManagedBuildingItem[]
  >([]);
  const [pendingInquiries, setPendingInquiries] = useState<TourRequestItem[]>(
    [],
  );
  const [activeUnits, setActiveUnits] = useState<LandlordUnitWithBuilding[]>(
    [],
  );

  useEffect(() => {
    if (!isHydrated || currentUser?.role === "LANDLORD") return;
    let active = true;
    getHomeFeed()
      .then((data) => {
        if (active) setFeed(data);
      })
      .catch(() => {
        if (active) setFeedError(true);
      });
    return () => {
      active = false;
    };
  }, [isHydrated, currentUser]);

  // Load role-specific dynamic home data when logged in
  useEffect(() => {
    if (!currentUser) return;
    let active = true;

    if (currentUser.role === "RENTER") {
      Promise.all([
        getSavedBuildings(currentUser._id),
        getDestinations(currentUser._id),
        getCommutes(currentUser._id),
        getInquiries(currentUser._id),
      ])
        .then(([saved, dests, comm, inqs]) => {
          if (!active) return;
          setSavedBuildings(saved);
          setDestinations(dests);
          setRankings(comm.rankings);
          setRenterInquiries(inqs);
        })
        .catch(() => {});
    } else {
      Promise.all([
        getLandlordBuildings(currentUser._id),
        getInquiries(currentUser._id, "PENDING"),
        getLandlordUnits(currentUser._id, true),
      ])
        .then(([blds, inqs, units]) => {
          if (!active) return;
          setManagedBuildings(blds);
          setPendingInquiries(inqs);
          setActiveUnits(units);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [currentUser]);

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6">
      {/* Hero Banner */}
      <section className="rounded-xl border bg-muted/40 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {!currentUser
                ? "Compare apartments by your real weekly commute."
                : `Welcome back, ${currentUser.displayName}`}
            </h1>
            {!currentUser && (
              <p className="text-sm text-muted-foreground sm:text-base">
                RentRoute calculates total weekly travel time across all the
                places you actually go so you can rank potential apartments side
                by side and request tours directly from landlords.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/search"
              className={buttonVariants({ variant: "default", size: "lg" })}
            >
              <FiSearch className="h-4 w-4" />
              Browse Apartments
            </Link>

            {!currentUser ? (
              <Link
                href="/register"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                Create Account
              </Link>
            ) : currentUser.role === "RENTER" ? (
              <>
                <Link
                  href="/destinations"
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  <FiMapPin className="h-4 w-4" />
                  Destinations
                </Link>
                <Link
                  href="/compare"
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  <FiCompass className="h-4 w-4" />
                  Compare
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/manage"
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  <FiHome className="h-4 w-4" />
                  Manage Buildings
                </Link>
                <Link
                  href="/inquiries"
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  <FiInbox className="h-4 w-4" />
                  Tour Inquiries
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Anonymous Overview: What RentRoute is, How it works, and Features */}
      {isHydrated && !currentUser && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold tracking-tight">
              How RentRoute Works
            </h2>
            <p className="text-sm text-muted-foreground">
              Try a weekly commute preview right away with no account required,
              or register as a Renter or Landlord to all features.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold tabular-nums text-primary-foreground">
                    1
                  </span>
                  <CardTitle className="text-base">Search Apartments</CardTitle>
                </div>
                <CardDescription>
                  Explore buildings on the interactive map
                </CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Search any neighborhood or street address on{" "}
                <Link
                  href="/search"
                  className="font-medium text-foreground hover:text-primary"
                >
                  Apartments
                </Link>{" "}
                to see building details, landlord-managed amenities, and
                current unit availability.
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold tabular-nums text-primary-foreground">
                    2
                  </span>
                  <CardTitle className="text-base">Add Weekly Places</CardTitle>
                </div>
                <CardDescription>
                  Mix transit, walk, bike, and drive trips
                </CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                On any building page, preview weekly round-trip commute times
                across up to 5 saved destinations.
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold tabular-nums text-primary-foreground">
                    3
                  </span>
                  <CardTitle className="text-base">
                    Compare &amp; Tour
                  </CardTitle>
                </div>
                <CardDescription>
                  Rank buildings and connect with landlords
                </CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Renters can bookmark buildings, rank up to 5 at once by total
                weekly commute with map route overlays, and send tour requests.
                Landlords can claim buildings, post unit availability, and
                respond to inquiries.
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {isHydrated && currentUser?.role !== "LANDLORD" && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">
              Recently Listed Apartments
            </h2>
            {feedError && (
              <span className="text-xs text-muted-foreground">
                Start the Express server to load live listings.
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Recently Listed Available Units */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Available Unit Listings
                </CardTitle>
                <CardDescription>
                  Latest openings published by property managers
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {feed?.recentUnits.length ? (
                  feed.recentUnits.map((unit) => (
                    <Link
                      key={unit._id}
                      href={`/details/${encodeURIComponent(unit.building.placeId)}`}
                      className="block rounded-lg border p-3 transition-colors hover:border-primary"
                    >
                      <div className="flex items-center justify-between gap-2 text-sm font-medium">
                        <span className="truncate">
                          {unit.building.name} · Unit {unit.unitNumber}
                        </span>
                        <Badge variant="secondary" className="shrink-0 text-xs">
                          {unit.bedrooms === 0
                            ? "Studio"
                            : `${unit.bedrooms} BR`}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {unit.building.address} · Available{" "}
                        {formatDate(unit.availableDate)}
                      </p>
                    </Link>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No units listed yet. Browse the Apartments map to explore
                    buildings.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Verified Buildings */}
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    Verified Buildings
                  </CardTitle>
                  <CardDescription>
                    Buildings with direct landlord tour requests
                  </CardDescription>
                </div>
                <Link
                  href="/buildings"
                  className="shrink-0 text-xs font-medium text-link hover:underline"
                >
                  View all →
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {feed?.claimedBuildings.length ? (
                  feed.claimedBuildings.map((b) => {
                    const ll =
                      b.landlord && typeof b.landlord === "object"
                        ? (b.landlord as LandlordUser)
                        : null;
                    return (
                      <div
                        key={b.placeId}
                        className="rounded-lg border p-3 space-y-1 transition-colors hover:border-primary"
                      >
                        <Link
                          href={`/details/${encodeURIComponent(b.placeId)}`}
                          className="block truncate text-sm font-medium hover:underline"
                        >
                          {b.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {b.address}
                        </p>
                        {ll && (
                          <Link
                            href={`/profile/${ll._id}`}
                            className="inline-block text-xs font-medium text-link hover:underline"
                          >
                            Managed by {ll.companyName || ll.displayName} →
                          </Link>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No managed buildings yet. Landlords can claim buildings from
                    the Apartments map.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {/* Personalized Renter Home */}
      {currentUser?.role === "RENTER" && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Your Saved Buildings */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Your Saved Buildings ({savedBuildings.length})
                </CardTitle>
              </div>
              <Link
                href="/search"
                className="text-xs font-medium text-link hover:underline"
              >
                View Buildings →
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {savedBuildings.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No saved buildings yet. Browse Apartments to save candidates.
                </p>
              ) : (
                savedBuildings.slice(0, 4).map(({ building, savedAt }) => (
                  <Link
                    key={building.placeId}
                    href={`/details/${encodeURIComponent(building.placeId)}`}
                    className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm transition-colors hover:border-primary"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium">
                        {building.name}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {building.address}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatDate(savedAt)}
                    </span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          {/* Your Latest Commute Ranking */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-1.5 text-base">
                  <FiClock className="h-4 w-4 text-muted-foreground" />
                  Your Latest Ranking
                </CardTitle>
              </div>
              <Link
                href="/compare"
                className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"
              >
                Full compare <FiArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {rankings.length === 0 || destinations.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Save buildings and add at least one destination to see your
                  commute ranking here.
                </p>
              ) : (
                rankings.slice(0, 4).map((row, idx) => (
                  <Link
                    key={row.placeId}
                    href={`/details/${encodeURIComponent(row.placeId)}`}
                    className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm transition-colors hover:border-primary"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold tabular-nums text-primary-foreground">
                        {idx + 1}
                      </span>
                      <span className="truncate font-medium">{row.name}</span>
                    </div>
                    <span className="shrink-0 tabular-nums font-semibold">
                      {formatMinutes(row.weeklyMinutes)}
                    </span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          {/* Your Destinations */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Your Destinations ({destinations.length})
                </CardTitle>
              </div>
              <Link
                href="/destinations"
                className="text-xs font-medium text-link hover:underline"
              >
                Manage →
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {destinations.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Add campus, office, gym, or groceries to calculate commutes.
                </p>
              ) : (
                destinations.slice(0, 4).map((d) => (
                  <div
                    key={d._id}
                    className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                  >
                    <span className="truncate font-medium">{d.name}</span>
                    <span className="shrink-0 tabular-nums text-xs text-muted-foreground capitalize">
                      {d.tripsPerWeek}×/wk · {d.mode}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Recent Tour Request Updates */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Tour Request Updates ({renterInquiries.length})
                </CardTitle>
              </div>
              <Link
                href="/profile"
                className="text-xs font-medium text-link hover:underline"
              >
                All requests →
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {renterInquiries.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No tour requests yet. Open a claimed building to request a
                  tour.
                </p>
              ) : (
                renterInquiries.slice(0, 3).map((tr) => (
                  <Link
                    key={tr._id}
                    href={`/details/${encodeURIComponent(tr.building.placeId)}`}
                    className="block rounded-lg border p-3 text-sm transition-colors hover:border-primary"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">
                        {tr.building.name}
                        {tr.unit ? ` · Unit ${tr.unit.unitNumber}` : ""}
                      </span>
                      <Badge
                        variant={
                          tr.status === "ACCEPTED"
                            ? "secondary"
                            : tr.status === "DECLINED"
                              ? "destructive"
                              : "pending"
                        }
                        className="shrink-0 text-xs"
                      >
                        {tr.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Preferred {formatDate(tr.preferredDate)}
                      {tr.responseNote ? ` — "${tr.responseNote}"` : ""}
                    </p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {/* Personalized Landlord Home */}
      {currentUser?.role === "LANDLORD" && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Managed Buildings ({managedBuildings.length})
                </CardTitle>
              </div>
              <Link
                href="/manage"
                className="text-xs font-medium text-link hover:underline"
              >
                Manage →
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {managedBuildings.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Browse Apartments to claim your first building.
                </p>
              ) : (
                managedBuildings.slice(0, 4).map((b) => (
                  <Link
                    key={b.placeId}
                    href={`/manage?building=${encodeURIComponent(b.placeId)}`}
                    className="block rounded-lg border p-3 text-sm transition-colors hover:border-primary"
                  >
                    <div className="truncate font-medium">{b.name}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {b.address}
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Pending Tour Requests ({pendingInquiries.length})
                </CardTitle>
                <CardDescription>Awaiting your response</CardDescription>
              </div>
              <Link
                href="/inquiries?status=PENDING"
                className="text-xs font-medium text-link hover:underline"
              >
                Inbox →
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {pendingInquiries.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No pending tour requests right now.
                </p>
              ) : (
                pendingInquiries.slice(0, 4).map((inq) => (
                  <Link
                    key={inq._id}
                    href="/inquiries?status=PENDING"
                    className="block rounded-lg border p-3 text-sm transition-colors hover:border-primary"
                  >
                    <div className="truncate font-medium">
                      {inq.building.name}
                      {inq.unit ? ` · #${inq.unit.unitNumber}` : ""}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {inq.renter?.displayName || "Renter"} ·{" "}
                      {formatDate(inq.preferredDate)}
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Active Unit Listings ({activeUnits.length})
                </CardTitle>
                <CardDescription>Currently available</CardDescription>
              </div>
              <Link
                href="/manage"
                className="text-xs font-medium text-link hover:underline"
              >
                Edit units →
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {activeUnits.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Post unit availability from Manage Buildings.
                </p>
              ) : (
                activeUnits.slice(0, 4).map((u) => (
                  <Link
                    key={u._id}
                    href={`/details/${encodeURIComponent(u.building.placeId)}`}
                    className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm transition-colors hover:border-primary"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium">
                        {u.building.name} · #{u.unitNumber}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Avail {formatDate(u.availableDate)}
                      </div>
                    </div>
                    <Badge variant="secondary" className="shrink-0 text-xs">
                      {u.bedrooms === 0 ? "Studio" : `${u.bedrooms} BR`}
                    </Badge>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </section>
      )}
    </main>
  );
}
