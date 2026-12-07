"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { FiShield } from "react-icons/fi";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "rentroute_privacy_ack";
const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function getSnapshot(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

function getServerSnapshot(): boolean {
  // Hidden during SSR so first render matches until client checks localStorage
  return true;
}

export default function PrivacyBanner() {
  const acknowledged = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  if (acknowledged) return null;

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Ignore storage quota errors
    }
    listeners.forEach((fn) => fn());
  };

  return (
    <div
      role="region"
      aria-label="Privacy policy notice"
      className="fixed bottom-4 left-4 right-4 z-[1050] mx-auto max-w-2xl rounded-xl border bg-background/95 p-3.5 shadow-lg backdrop-blur"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-xs text-muted-foreground">
          <FiShield className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>
            RentRoute uses a session cookie to keep you signed in and stores your saved
            buildings and destinations privately. Read our{" "}
            <Link
              href="/privacy"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={handleDismiss}
          className="shrink-0"
        >
          Got it
        </Button>
      </div>
    </div>
  );
}
