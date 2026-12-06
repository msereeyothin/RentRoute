"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FiInbox,
  FiCheck,
  FiX,
  FiAlertCircle,
  FiCalendar,
  FiUser,
} from "react-icons/fi";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuthStore } from "@/store/useAuthStore";
import { getInquiries, respondToInquiry } from "@/services/inquiryService";
import { getApiErrorMessage } from "@/services/api";
import { formatDate } from "@/lib/format";
import type { InquiryStatus, TourRequestItem } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "DECLINED", label: "Declined" },
];

function InquiriesWorkspace({ statusParam }: { statusParam: string }) {
  const router = useRouter();
  const currentUser = useAuthStore((s) => s.currentUser);

  const [inquiries, setInquiries] = useState<TourRequestItem[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const normalizedStatus = (
    ["PENDING", "ACCEPTED", "DECLINED"].includes(statusParam.toUpperCase())
      ? statusParam.toUpperCase()
      : undefined
  ) as InquiryStatus | undefined;

  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    getInquiries(currentUser._id, normalizedStatus)
      .then((list) => {
        if (!active) return;
        setInquiries(list);
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, "Unable to load tour inquiries."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentUser, normalizedStatus]);

  const handleRespond = async (
    inquiryId: string,
    status: "ACCEPTED" | "DECLINED"
  ) => {
    setBusyId(inquiryId);
    setError(null);
    try {
      const updated = await respondToInquiry(
        inquiryId,
        status,
        notes[inquiryId]?.trim()
      );
      setInquiries((prev) =>
        normalizedStatus && normalizedStatus !== status
          ? prev.filter((item) => item._id !== inquiryId)
          : prev.map((item) => (item._id === inquiryId ? updated : item))
      );
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update tour request."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tour Inquiries</h1>
          <p className="text-sm text-muted-foreground">
            Review incoming tour requests from renters and accept or decline with a note.
          </p>
        </div>

        {/* URL-encoded status filter tabs */}
        <div className="inline-flex rounded-lg border bg-muted/40 p-1 text-xs">
          {FILTERS.map((f) => {
            const active = (normalizedStatus || "") === f.value;
            return (
              <button
                key={f.label}
                type="button"
                onClick={() =>
                  router.push(
                    f.value ? `/inquiries?status=${f.value}` : "/inquiries"
                  )
                }
                className={cn(
                  "rounded-md px-3 py-1.5 font-medium transition-colors",
                  active
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>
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

      {loading ? (
        <div className="space-y-3">
          <div className="h-32 animate-pulse rounded-xl border bg-muted/40" />
          <div className="h-32 animate-pulse rounded-xl border bg-muted/40" />
        </div>
      ) : inquiries.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center space-y-2">
            <FiInbox className="h-7 w-7 text-muted-foreground" />
            <p className="text-sm font-semibold">
              No {normalizedStatus ? normalizedStatus.toLowerCase() : ""} tour
              requests
            </p>
            <p className="text-xs text-muted-foreground">
              When renters request a tour on one of your claimed buildings, it will show up here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {inquiries.map((inq) => (
            <Card key={inq._id}>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/details/${encodeURIComponent(inq.building.placeId)}`}
                        className="text-base font-semibold hover:underline"
                      >
                        {inq.building.name}
                      </Link>
                      {inq.unit && (
                        <Badge variant="outline" className="text-xs">
                          Unit {inq.unit.unitNumber}
                        </Badge>
                      )}
                      <Badge
                        variant={
                          inq.status === "ACCEPTED"
                            ? "default"
                            : inq.status === "DECLINED"
                              ? "destructive"
                              : "secondary"
                        }
                        className="text-xs"
                      >
                        {inq.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {inq.building.address}
                    </p>
                  </div>

                  <div className="text-right text-xs text-muted-foreground space-y-0.5">
                    <div className="flex items-center justify-end gap-1 font-medium text-foreground">
                      <FiCalendar className="h-3.5 w-3.5" />
                      Preferred: {formatDate(inq.preferredDate)}
                    </div>
                    <div>Sent {formatDate(inq.createdAt)}</div>
                  </div>
                </div>

                {/* Requesting Renter Link + Message */}
                <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1.5">
                  {inq.renter && (
                    <Link
                      href={`/profile/${inq.renter._id}`}
                      className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                    >
                      <FiUser className="h-3.5 w-3.5" />
                      {inq.renter.displayName} (@{inq.renter.username}) →
                    </Link>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {inq.message || "No additional message included."}
                  </p>
                </div>

                {inq.responseNote && (
                  <div className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Your response:
                    </span>{" "}
                    {inq.responseNote}
                  </div>
                )}

                {/* Accept / Decline Controls */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1 space-y-1">
                    <Label htmlFor={`note-${inq._id}`} className="text-xs">
                      Response Note (optional)
                    </Label>
                    <Input
                      id={`note-${inq._id}`}
                      type="text"
                      placeholder="e.g. See you in the lobby at 3:00 PM!"
                      value={notes[inq._id] ?? inq.responseNote ?? ""}
                      onChange={(e) =>
                        setNotes((prev) => ({
                          ...prev,
                          [inq._id]: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === inq._id}
                      onClick={() => handleRespond(inq._id, "ACCEPTED")}
                    >
                      <FiCheck className="h-4 w-4" />
                      Accept
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busyId === inq._id}
                      onClick={() => handleRespond(inq._id, "DECLINED")}
                    >
                      <FiX className="h-4 w-4" />
                      Decline
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}

function InquiriesParamsBridge() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status") || "";
  return <InquiriesWorkspace key={statusParam} statusParam={statusParam} />;
}

export default function InquiriesPage() {
  return (
    <ProtectedRoute allowedRoles={["LANDLORD"]}>
      <Suspense
        fallback={
          <div className="p-8 text-sm text-muted-foreground">
            Loading inquiries...
          </div>
        }
      >
        <InquiriesParamsBridge />
      </Suspense>
    </ProtectedRoute>
  );
}
