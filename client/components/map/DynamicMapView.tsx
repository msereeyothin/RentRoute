"use client";

import dynamic from "next/dynamic";

const DynamicMapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-muted/40 text-sm text-muted-foreground">
      Loading interactive map...
    </div>
  ),
});

export default DynamicMapView;
