"use client";

import DynamicMapView from "@/components/map/DynamicMapView";

/**
 * Persistent central map workspace shared across /search, /details/[placeId],
 * /destinations, and /compare. Navigating between these routes keeps Leaflet
 * mounted while only swapping the surrounding sidebar panels.
 */
export default function MapWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="relative flex flex-1 flex-col lg:h-[calc(100dvh-5.875rem)] lg:flex-none lg:overflow-hidden">
      {/* Persistent Map: top band on mobile, full-bleed central canvas on desktop */}
      <div className="h-[38vh] min-h-[240px] w-full shrink-0 border-b lg:absolute lg:inset-0 lg:h-full lg:border-b-0">
        <DynamicMapView />
      </div>

      {/* Route-specific sidebar panels overlaid around the central map on desktop */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col lg:pointer-events-none lg:h-full lg:flex-row lg:items-stretch lg:justify-between">
        {children}
      </div>
    </main>
  );
}
