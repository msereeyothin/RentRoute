"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { FiX, FiAlertCircle, FiCalendar } from "react-icons/fi";
import { createTourRequest } from "@/services/inquiryService";
import { getApiErrorMessage } from "@/services/api";
import type { UnitListingItem } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface TourRequestModalProps {
  open: boolean;
  onClose: () => void;
  placeId: string;
  buildingName: string;
  buildingAddress: string;
  availableUnits: UnitListingItem[];
  onSubmitted: () => void;
}

export default function TourRequestModal({
  open,
  onClose,
  placeId,
  buildingName,
  buildingAddress,
  availableUnits,
  onSubmitted,
}: TourRequestModalProps) {
  const [unitId, setUnitId] = useState("");
  const [preferredDate, setPreferredDate] = useState(() =>
    new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || typeof document === "undefined") return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!preferredDate) {
      setError("Please select a preferred tour date.");
      return;
    }

    setSubmitting(true);
    try {
      await createTourRequest(placeId, {
        unitId: unitId || undefined,
        preferredDate,
        message: message.trim() || undefined,
      });
      onSubmitted();
      onClose();
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to send tour request. Please try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="pointer-events-auto fixed inset-0 z-[1100] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border bg-background p-5 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b pb-3">
          <div>
            <h3
              id="tour-modal-title"
              className="flex items-center gap-1.5 text-base font-semibold"
            >
              <FiCalendar className="h-4 w-4 text-primary" />
              Request a Tour
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {buildingName} · {buildingAddress}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close modal"
            onClick={onClose}
          >
            <FiX className="h-4 w-4" />
          </Button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
          >
            <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {availableUnits.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="tour-unit-select" className="text-xs">
                Unit (optional)
              </Label>
              <select
                id="tour-unit-select"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">General building tour</option>
                {availableUnits.map((u) => (
                  <option key={u._id} value={u._id}>
                    Unit {u.unitNumber} ({u.bedrooms === 0 ? "Studio" : `${u.bedrooms} BR`} · {u.bathrooms} BA)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="tour-date-input" className="text-xs">
              Preferred Tour Date *
            </Label>
            <Input
              id="tour-date-input"
              type="date"
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tour-message-input" className="text-xs">
              Message to Landlord (optional)
            </Label>
            <textarea
              id="tour-message-input"
              rows={3}
              placeholder="Hi! I'm available weekday afternoons after 3pm."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Sending..." : "Send Tour Request"}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
