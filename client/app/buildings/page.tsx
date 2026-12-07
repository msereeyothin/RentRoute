"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiAlertCircle, FiArrowLeft } from "react-icons/fi";
import { getAllBuildings } from "@/services/buildingService";
import { getApiErrorMessage } from "@/services/api";
import type { LandlordUser, ManagedBuildingItem } from "@/types";
import { Badge } from "@/components/ui/badge";

export default function AllBuildingsPage() {
  const [buildings, setBuildings] = useState<ManagedBuildingItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAllBuildings()
      .then(setBuildings)
      .catch((err) => setError(getApiErrorMessage(err, "Unable to load buildings.")));
  }, []);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
      >
        <FiArrowLeft className="h-4 w-4" />
        Back to Home
      </Link>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">All Buildings</h1>
        <p className="text-sm text-muted-foreground">
          Every building RentRoute users have saved or claimed.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : !buildings ? (
        <p className="text-sm text-muted-foreground">Loading buildings...</p>
      ) : buildings.length === 0 ? (
        <p className="text-sm text-muted-foreground">No buildings yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {buildings.map((b) => {
            const ll =
              b.landlord && typeof b.landlord === "object"
                ? (b.landlord as LandlordUser)
                : null;
            return (
              <div
                key={b.placeId}
                className="space-y-1 rounded-lg border p-4 transition-colors hover:border-primary"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/details/${encodeURIComponent(b.placeId)}`}
                    className="truncate text-sm font-semibold hover:underline"
                  >
                    {b.name}
                  </Link>
                  <Badge variant={ll ? "default" : "secondary"}>
                    {ll ? "Managed" : "Unclaimed"}
                  </Badge>
                </div>
                <p className="truncate text-xs text-muted-foreground">{b.address}</p>
                {ll && (
                  <Link
                    href={`/profile/${ll._id}`}
                    className="inline-block text-xs font-medium text-primary hover:underline"
                  >
                    Managed by {ll.companyName || ll.displayName} →
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
