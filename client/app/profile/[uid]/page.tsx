"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FiBookmark, FiHome, FiAlertCircle, FiArrowLeft } from "react-icons/fi";
import { useAuthStore } from "@/store/useAuthStore";
import { getPublicProfile } from "@/services/userService";
import {
  getLandlordBuildings,
  getSavedBuildings,
} from "@/services/buildingService";
import { getLandlordUnits } from "@/services/listingService";
import { getApiErrorMessage } from "@/services/api";
import { formatCurrency, formatDate } from "@/lib/format";
import type {
  AppUser,
  LandlordUnitWithBuilding,
  ManagedBuildingItem,
  SavedBuildingEntry,
} from "@/types";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PublicProfilePage() {
  const params = useParams<{ uid: string }>();
  const uid = params.uid || "";

  const currentUser = useAuthStore((s) => s.currentUser);

  const [profile, setProfile] = useState<AppUser | null>(null);
  const [savedBuildings, setSavedBuildings] = useState<SavedBuildingEntry[]>(
    []
  );
  const [managedBuildings, setManagedBuildings] = useState<
    ManagedBuildingItem[]
  >([]);
  const [landlordUnits, setLandlordUnits] = useState<
    LandlordUnitWithBuilding[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    let active = true;

    getPublicProfile(uid)
      .then(async (user) => {
        if (!active) return;
        setProfile(user);

        if (user.role === "RENTER") {
          const saved = await getSavedBuildings(uid);
          if (active) setSavedBuildings(saved);
        } else {
          const [blds, units] = await Promise.all([
            getLandlordBuildings(uid),
            getLandlordUnits(uid, true),
          ]);
          if (!active) return;
          setManagedBuildings(blds);
          setLandlordUnits(units);
        }
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, "Unable to load this profile."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [uid]);

  const isOwnProfile = currentUser?._id === uid;

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-5xl flex-1 p-8 text-sm text-muted-foreground">
        Loading profile...
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <FiArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error || "User not found."}</span>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">
              {profile.displayName}
            </h1>
            <Badge variant="secondary">
              {profile.role === "RENTER" ? "Renter" : "Landlord"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            @{profile.username} · Joined {formatDate(profile.createdAt)}
          </p>
          {profile.bio && (
            <p className="max-w-2xl pt-1 text-sm text-foreground">
              {profile.bio}
            </p>
          )}
        </div>

        {isOwnProfile && (
          <Link
            href="/profile"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Edit My Profile
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column: Public Role Attributes */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Public Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {profile.role === "RENTER" ? (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Target Budget</span>
                  <span className="font-mono tabular-nums font-medium">
                    {formatCurrency(profile.budget)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Target Move-In</span>
                  <span className="font-medium">
                    {formatDate(profile.moveInDate)}
                  </span>
                </div>
              </>
            ) : (
              <>
                {profile.companyName && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Company</span>
                    <span className="text-right font-medium">
                      {profile.companyName}
                    </span>
                  </div>
                )}
                {profile.officePhone && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Office Phone</span>
                    <span className="font-mono font-medium">
                      {profile.officePhone}
                    </span>
                  </div>
                )}
                {profile.licenseNumber && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">License #</span>
                    <span className="font-mono font-medium">
                      {profile.licenseNumber}
                    </span>
                  </div>
                )}
              </>
            )}

            <div className="pt-2 text-xs text-muted-foreground">
              Personal email and private phone are hidden on public profiles.
            </div>
          </CardContent>
        </Card>

        {/* Right 2 Columns: Role-Specific Grouped Lists */}
        <div className="space-y-5 lg:col-span-2">
          {profile.role === "RENTER" ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FiBookmark className="h-4 w-4 text-muted-foreground" />
                  Saved Buildings ({savedBuildings.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {savedBuildings.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No saved buildings yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {savedBuildings.map(({ building }) => (
                      <Link
                        key={building.placeId}
                        href={`/details/${encodeURIComponent(building.placeId)}`}
                        className="rounded-lg border p-3 transition-colors hover:border-primary"
                      >
                        <div className="truncate text-sm font-semibold">
                          {building.name}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {building.address}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FiHome className="h-4 w-4 text-muted-foreground" />
                    Managed Buildings ({managedBuildings.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {managedBuildings.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No claimed buildings yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {managedBuildings.map((b) => (
                        <Link
                          key={b.placeId}
                          href={`/details/${encodeURIComponent(b.placeId)}`}
                          className="rounded-lg border p-3 transition-colors hover:border-primary"
                        >
                          <div className="truncate text-sm font-semibold">
                            {b.name}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            {b.address}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Available Unit Listings ({landlordUnits.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {landlordUnits.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No available units listed right now.
                    </p>
                  ) : (
                    landlordUnits.map((unit) => (
                      <Link
                        key={unit._id}
                        href={`/details/${encodeURIComponent(unit.building.placeId)}`}
                        className="flex items-center justify-between rounded-lg border p-3 text-sm transition-colors hover:border-primary"
                      >
                        <div>
                          <div className="font-semibold">
                            {unit.building.name} · Unit {unit.unitNumber}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {unit.bedrooms === 0
                              ? "Studio"
                              : `${unit.bedrooms} Bed`}{" "}
                            · {unit.bathrooms} Bath · Avail{" "}
                            {formatDate(unit.availableDate)}
                          </div>
                        </div>
                        <Badge variant="default" className="text-xs">
                          Available
                        </Badge>
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
