"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FiSearch,
  FiCompass,
  FiMapPin,
  FiUsers,
  FiHome,
  FiInbox,
  FiArrowRight,
} from "react-icons/fi";
import { useAuthStore } from "@/store/useAuthStore";
import { getHomeFeed } from "@/services/userService";
import type { HomeFeedResponse } from "@/types";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function formatDate(dateStr?: string) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function HomePage() {
  const { currentUser, isHydrated } = useAuthStore();
  const [feed, setFeed] = useState<HomeFeedResponse | null>(null);
  const [feedError, setFeedError] = useState(false);

  useEffect(() => {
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
  }, []);

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6">
      {/* Hero Banner */}
      <section className="rounded-xl border bg-muted/40 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2">
            <Badge variant="secondary" className="font-mono text-xs">
              {!isHydrated
                ? "RentRoute"
                : !currentUser
                  ? "Multi-Destination Commute Comparison"
                  : currentUser.role === "RENTER"
                    ? `Renter Workspace · @${currentUser.username}`
                    : `Landlord Workspace · @${currentUser.username}`}
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {!currentUser
                ? "Compare apartments by your real weekly commute."
                : `Welcome back, ${currentUser.displayName}`}
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              {!currentUser
                ? "Define campus, work, gym, and groceries once — RentRoute ranks candidate buildings by total weekly round-trip travel time on one interactive map."
                : currentUser.role === "RENTER"
                  ? "Track your saved buildings, manage your regular destinations, and compare weekly commute routes side-by-side."
                  : "Claim buildings from the map catalog, publish unit availability, and respond to renter tour inquiries."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/search"
              className={buttonVariants({ variant: "default", size: "lg" })}
            >
              <FiSearch className="h-4 w-4" />
              Search Map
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

      {/* Role-Specific Personalized Cards */}
      {currentUser?.role === "RENTER" && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your Saved Buildings</CardTitle>
              <CardDescription>
                Bookmark candidate apartments on the map to compare commutes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/search"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                Explore apartments <FiArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your Destinations</CardTitle>
              <CardDescription>
                Add campus, work, gym, and groceries with trips per week and travel mode.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/destinations"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                Manage destinations <FiArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Latest Commute Ranking</CardTitle>
              <CardDescription>
                Rank saved buildings and highlight routes to every destination.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/compare"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                Open comparison map <FiArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>
        </section>
      )}

      {currentUser?.role === "LANDLORD" && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Managed Buildings</CardTitle>
              <CardDescription>
                Search Geoapify to claim your buildings and update amenities.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/manage"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                Open building manager <FiArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pending Tour Requests</CardTitle>
              <CardDescription>
                Review incoming tour requests from renters and respond with a note.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/inquiries"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                View inquiries inbox <FiArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Public Landlord Profile</CardTitle>
              <CardDescription>
                Keep your company info and office contact details up to date.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/profile"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                Edit profile <FiArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Dynamic Community Feed (Live from MongoDB) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">
            Latest Activity on RentRoute
          </h2>
          {feedError && (
            <span className="text-xs text-muted-foreground">
              Start the Express server to load live activity.
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Recently Listed Units */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recently Listed Units</CardTitle>
              <CardDescription>Latest available apartment units</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {feed?.recentUnits.length ? (
                feed.recentUnits.map((unit) => (
                  <Link
                    key={unit._id}
                    href={`/details/${unit.building.placeId}`}
                    className="block rounded-lg border p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="flex items-center justify-between gap-2 text-sm font-medium">
                      <span className="truncate">
                        {unit.building.name} · #{unit.unitNumber}
                      </span>
                      <Badge variant="secondary" className="shrink-0 text-xs">
                        {unit.bedrooms === 0 ? "Studio" : `${unit.bedrooms} BR`}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Available {formatDate(unit.availableDate)}
                    </p>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No units listed yet. Landlords can claim buildings and post availability.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Most Recently Saved Buildings */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Most Recently Saved</CardTitle>
              <CardDescription>Buildings bookmarked by renters</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {feed?.recentSaves.length ? (
                feed.recentSaves.map((save) => (
                  <Link
                    key={save._id}
                    href={`/details/${save.building.placeId}`}
                    className="block rounded-lg border p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="truncate text-sm font-medium">
                      {save.building.name}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {save.building.address}
                    </p>
                    {save.renter && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Saved by @{save.renter.username} · {formatDate(save.createdAt)}
                      </p>
                    )}
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No saved buildings yet. Search the map to bookmark your first apartment.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Newest Members */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-1.5 text-base">
                <FiUsers className="h-4 w-4 text-muted-foreground" />
                Newest Members
              </CardTitle>
              <CardDescription>Renters and landlords who just joined</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {feed?.newestUsers.length ? (
                feed.newestUsers.map((member) => (
                  <Link
                    key={member._id}
                    href={`/profile/${member._id}`}
                    className="flex items-center justify-between gap-2 rounded-lg border p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {member.displayName}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        @{member.username} · Joined {formatDate(member.createdAt)}
                      </div>
                    </div>
                    <Badge variant="outline" className="shrink-0 text-xs">
                      {member.role === "RENTER" ? "Renter" : "Landlord"}
                    </Badge>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No registered members yet. Create the first Renter or Landlord account!
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
