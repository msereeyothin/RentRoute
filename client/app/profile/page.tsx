"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FiCheck,
  FiAlertCircle,
  FiLock,
  FiUsers,
  FiHeart,
  FiHome,
  FiCalendar,
  FiExternalLink,
} from "react-icons/fi";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuthStore } from "@/store/useAuthStore";
import {
  getFollowers,
  getFollowing,
  updateProfile,
} from "@/services/userService";
import {
  getLandlordBuildings,
  getSavedBuildings,
} from "@/services/buildingService";
import { getLandlordUnits } from "@/services/listingService";
import { cancelInquiry, getInquiries } from "@/services/inquiryService";
import { getApiErrorMessage } from "@/services/api";
import { formatCurrency, formatDate, toDateInputValue } from "@/lib/format";
import type {
  AppUser,
  LandlordUnitWithBuilding,
  ManagedBuildingItem,
  SavedBuildingEntry,
  TourRequestItem,
} from "@/types";
import { Button } from "@/components/ui/button";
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

function OwnProfileContent({ user }: { user: AppUser }) {
  const setCurrentUser = useAuthStore((s) => s.setCurrentUser);

  const [displayName, setDisplayName] = useState(user.displayName || "");
  const [email, setEmail] = useState(user.email || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [bio, setBio] = useState(user.bio || "");

  // Role-specific editable fields
  const [budget, setBudget] = useState(
    user.role === "RENTER" && user.budget !== undefined
      ? String(user.budget)
      : ""
  );
  const [moveInDate, setMoveInDate] = useState(
    user.role === "RENTER" ? toDateInputValue(user.moveInDate) : ""
  );
  const [companyName, setCompanyName] = useState(
    user.role === "LANDLORD" ? user.companyName || "" : ""
  );
  const [officePhone, setOfficePhone] = useState(
    user.role === "LANDLORD" ? user.officePhone || "" : ""
  );
  const [licenseNumber, setLicenseNumber] = useState(
    user.role === "LANDLORD" ? user.licenseNumber || "" : ""
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Grouped related data
  const [following, setFollowing] = useState<AppUser[]>([]);
  const [followers, setFollowers] = useState<AppUser[]>([]);
  const [savedBuildings, setSavedBuildings] = useState<SavedBuildingEntry[]>(
    []
  );
  const [tourRequests, setTourRequests] = useState<TourRequestItem[]>([]);
  const [managedBuildings, setManagedBuildings] = useState<
    ManagedBuildingItem[]
  >([]);
  const [landlordUnits, setLandlordUnits] = useState<
    LandlordUnitWithBuilding[]
  >([]);

  useEffect(() => {
    let active = true;

    Promise.all([getFollowing(user._id), getFollowers(user._id)])
      .then(([flwing, flwers]) => {
        if (!active) return;
        setFollowing(flwing);
        setFollowers(flwers);
      })
      .catch(() => {});

    if (user.role === "RENTER") {
      Promise.all([getSavedBuildings(user._id), getInquiries(user._id)])
        .then(([saved, inquiries]) => {
          if (!active) return;
          setSavedBuildings(saved);
          setTourRequests(inquiries);
        })
        .catch(() => {});
    } else {
      Promise.all([
        getLandlordBuildings(user._id),
        getLandlordUnits(user._id, true),
      ])
        .then(([buildings, units]) => {
          if (!active) return;
          setManagedBuildings(buildings);
          setLandlordUnits(units);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [user._id, user.role]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!displayName.trim()) {
      setError("Display name cannot be empty.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setSaving(true);
    try {
      const updates: Partial<AppUser> =
        user.role === "RENTER"
          ? {
              displayName: displayName.trim(),
              email: email.trim(),
              phone: phone.trim(),
              bio: bio.trim(),
              budget: budget ? Number(budget) : undefined,
              moveInDate: moveInDate || undefined,
            }
          : {
              displayName: displayName.trim(),
              email: email.trim(),
              phone: phone.trim(),
              bio: bio.trim(),
              companyName: companyName.trim(),
              officePhone: officePhone.trim(),
              licenseNumber: licenseNumber.trim(),
            };

      const updated = await updateProfile(user._id, updates);
      setCurrentUser(updated);
      setNotice("Profile changes saved.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to save profile changes."));
    } finally {
      setSaving(false);
    }
  };

  const handleCancelTour = async (inquiryId: string) => {
    try {
      await cancelInquiry(inquiryId);
      setTourRequests((prev) => prev.filter((t) => t._id !== inquiryId));
      setNotice("Cancelled pending tour request.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to cancel tour request."));
    }
  };

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">
              {user.displayName}
            </h1>
            <Badge variant="secondary">
              {user.role === "RENTER" ? "Renter" : "Landlord"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            @{user.username} · Joined {formatDate(user.createdAt)}
          </p>
        </div>

        <Link
          href={`/profile/${user._id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <FiExternalLink className="h-4 w-4" />
          View Public Profile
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
          <FiCheck className="h-4 w-4 text-primary" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Left 2 Columns: Edit Personal Info */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Personal Information</CardTitle>
            <CardDescription>
              Edit your public profile and private contact details. Username cannot be changed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="own-username">Username (immutable)</Label>
                <Input
                  id="own-username"
                  type="text"
                  value={user.username}
                  disabled
                  className="font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="own-displayname">Display Name (public)</Label>
                <Input
                  id="own-displayname"
                  type="text"
                  placeholder="Your display name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="own-bio">Bio (public)</Label>
                <textarea
                  id="own-bio"
                  rows={3}
                  placeholder="Tell other users a bit about your apartment search or properties..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              {/* Private Fields Box */}
              <div className="space-y-3 rounded-lg border border-dashed bg-muted/30 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <FiLock className="h-3.5 w-3.5" />
                  Private Info (hidden from other visitors)
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="own-email">Email</Label>
                  <Input
                    id="own-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="own-phone">Phone</Label>
                  <Input
                    id="own-phone"
                    type="tel"
                    placeholder="(617) 555-0148"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              {/* Role-Specific Attributes */}
              {user.role === "RENTER" ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="own-budget">
                      Monthly Budget{" "}
                      {budget ? `(${formatCurrency(Number(budget))})` : ""}
                    </Label>
                    <Input
                      id="own-budget"
                      type="number"
                      min={0}
                      step={50}
                      placeholder="2200"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      className="text-right font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="own-movein">Target Move-In</Label>
                    <Input
                      id="own-movein"
                      type="date"
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="own-company">Company Name (public)</Label>
                    <Input
                      id="own-company"
                      type="text"
                      placeholder="Fenway Properties LLC"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="own-office-phone">
                        Office Phone (public)
                      </Label>
                      <Input
                        id="own-office-phone"
                        type="tel"
                        placeholder="(617) 555-0199"
                        value={officePhone}
                        onChange={(e) => setOfficePhone(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="own-license">License # (public)</Label>
                      <Input
                        id="own-license"
                        type="text"
                        placeholder="MA-90412"
                        value={licenseNumber}
                        onChange={(e) => setLicenseNumber(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Right 3 Columns: Grouped Related Data */}
        <div className="space-y-5 lg:col-span-3">
          {user.role === "RENTER" ? (
            <>
              {/* Saved Buildings */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FiHeart className="h-4 w-4 text-muted-foreground" />
                    Saved Buildings ({savedBuildings.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {savedBuildings.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      You haven&apos;t saved any buildings yet.{" "}
                      <Link
                        href="/search"
                        className="font-medium text-primary hover:underline"
                      >
                        Search the map →
                      </Link>
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {savedBuildings.map(({ building, savedAt }) => (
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
                          <div className="mt-1 text-[11px] text-muted-foreground">
                            Saved {formatDate(savedAt)}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Tour Requests */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FiCalendar className="h-4 w-4 text-muted-foreground" />
                    My Tour Requests ({tourRequests.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {tourRequests.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No tour requests submitted yet.
                    </p>
                  ) : (
                    tourRequests.map((tr) => (
                      <div
                        key={tr._id}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-lg border p-3 text-sm"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/details/${encodeURIComponent(tr.building.placeId)}`}
                              className="font-semibold hover:underline"
                            >
                              {tr.building.name}
                            </Link>
                            {tr.unit && (
                              <Badge variant="outline" className="text-xs">
                                Unit {tr.unit.unitNumber}
                              </Badge>
                            )}
                            <Badge
                              variant={
                                tr.status === "ACCEPTED"
                                  ? "default"
                                  : tr.status === "DECLINED"
                                    ? "destructive"
                                    : "secondary"
                              }
                              className="text-xs"
                            >
                              {tr.status}
                            </Badge>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Preferred: {formatDate(tr.preferredDate)}
                            {tr.responseNote && ` · Landlord: "${tr.responseNote}"`}
                          </div>
                        </div>
                        {tr.status === "PENDING" && (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => handleCancelTour(tr._id)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <>
              {/* Managed Buildings */}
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
                      No claimed buildings yet.{" "}
                      <Link
                        href="/search"
                        className="font-medium text-primary hover:underline"
                      >
                        Search & claim a building →
                      </Link>
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {managedBuildings.map((b) => (
                        <div
                          key={b.placeId}
                          className="rounded-lg border p-3 space-y-1.5"
                        >
                          <Link
                            href={`/details/${encodeURIComponent(b.placeId)}`}
                            className="block truncate text-sm font-semibold hover:underline"
                          >
                            {b.name}
                          </Link>
                          <p className="truncate text-xs text-muted-foreground">
                            {b.address}
                          </p>
                          <Link
                            href={`/manage?building=${encodeURIComponent(b.placeId)}`}
                            className="inline-block text-xs font-medium text-primary hover:underline"
                          >
                            Manage units & amenities →
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Active Unit Listings */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Active Unit Listings ({landlordUnits.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {landlordUnits.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No available unit listings posted yet.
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

          {/* Following & Followers */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FiUsers className="h-4 w-4 text-muted-foreground" />
                  Following ({following.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {following.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Not following anyone yet.
                  </p>
                ) : (
                  following.map((f) => (
                    <Link
                      key={f._id}
                      href={`/profile/${f._id}`}
                      className="flex items-center justify-between rounded-md border px-3 py-2 text-xs hover:border-primary"
                    >
                      <span className="font-medium">
                        {f.displayName}{" "}
                        <span className="text-muted-foreground">
                          @{f.username}
                        </span>
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        {f.role === "RENTER" ? "Renter" : "Landlord"}
                      </Badge>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FiUsers className="h-4 w-4 text-muted-foreground" />
                  Followers ({followers.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {followers.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No followers yet.
                  </p>
                ) : (
                  followers.map((f) => (
                    <Link
                      key={f._id}
                      href={`/profile/${f._id}`}
                      className="flex items-center justify-between rounded-md border px-3 py-2 text-xs hover:border-primary"
                    >
                      <span className="font-medium">
                        {f.displayName}{" "}
                        <span className="text-muted-foreground">
                          @{f.username}
                        </span>
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        {f.role === "RENTER" ? "Renter" : "Landlord"}
                      </Badge>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function OwnProfilePage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  return (
    <ProtectedRoute>
      {currentUser && (
        <OwnProfileContent key={currentUser._id} user={currentUser} />
      )}
    </ProtectedRoute>
  );
}
