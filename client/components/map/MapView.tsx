"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  Tooltip,
  useMap,
} from "react-leaflet";
import {
  useMapStore,
  type MapBuildingPin,
  type MapDestinationPin,
} from "@/store/useMapStore";

const BOSTON_CENTER: [number, number] = [42.3496, -71.0968];

// Brand ink, and deeper shades of the pastel palette so route lines stay visible.
const INK = "#241b2f";
const MODE_COLORS: Record<MapDestinationPin["mode"], string> = {
  walk: "#4fa3e8",
  bike: "#f06a9e",
  transit: "#9b6fc0",
  drive: INK,
};

function createBuildingIcon(
  pin: MapBuildingPin,
  isSelected: boolean,
  isHovered: boolean
) {
  const emphasized = isSelected || isHovered;
  const size = isSelected ? 34 : isHovered ? 30 : 24;
  // Pastel pins with an ink border so they read on the light map tiles.
  const fill = isSelected
    ? INK
    : pin.isSaved
      ? "#ffafcc"
      : pin.isClaimed
        ? "#a2d2ff"
        : "#cdb4db";
  const ring = isSelected
    ? "box-shadow: 0 0 0 6px rgba(255, 175, 204, 0.6);"
    : isHovered
      ? "box-shadow: 0 0 0 4px rgba(162, 210, 255, 0.7);"
      : "box-shadow: 0 2px 6px rgba(36, 27, 47, 0.3);";

  const bookmarkSvg = `<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3 2.5A1.5 1.5 0 0 1 4.5 1h7A1.5 1.5 0 0 1 13 2.5v12.2a.5.5 0 0 1-.78.41L8 12.1l-4.22 3.01A.5.5 0 0 1 3 14.7V2.5z"/></svg>`;

  return L.divIcon({
    className: "rentroute-building-pin",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${fill};
      border:2px solid ${isSelected ? "#ffffff" : INK};
      display:flex;
      align-items:center;
      justify-content:center;
      color:${isSelected ? "#ffffff" : INK};
      font-size:${emphasized ? 12 : 10}px;
      font-weight:700;
      transition:transform 150ms ease;
      ${ring}
    ">${isSelected ? "★" : pin.isSaved ? bookmarkSvg : ""}</div>`,
  });
}

function createDestinationIcon(dest: MapDestinationPin) {
  const color = MODE_COLORS[dest.mode] || MODE_COLORS.transit;
  const textColor = dest.mode === "walk" || dest.mode === "bike" ? INK : "#ffffff";

  return L.divIcon({
    className: "rentroute-destination-pin",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div style="
      width:26px;
      height:26px;
      border-radius:6px;
      background:${color};
      border:2px solid #ffffff;
      box-shadow:0 2px 6px rgba(0,0,0,0.3);
      display:flex;
      align-items:center;
      justify-content:center;
      color:${textColor};
      font-size:11px;
      font-weight:700;
    ">${dest.name.charAt(0).toUpperCase()}</div>`,
  });
}

function MapController() {
  const map = useMap();
  const buildings = useMapStore((s) => s.buildings);
  const destinations = useMapStore((s) => s.destinations);
  const focusPoint = useMapStore((s) => s.focusPoint);
  const fitNonce = useMapStore((s) => s.fitNonce);
  const padding = useMapStore((s) => s.padding);

  // Keep Leaflet viewport synced when container resizes across breakpoints
  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);

  // Fit bounds when a page explicitly pushes a new pin set
  useEffect(() => {
    if (fitNonce === 0) return;
    const points: [number, number][] = [
      ...buildings.map((b): [number, number] => [b.lat, b.lon]),
      ...destinations.map((d): [number, number] => [d.lat, d.lon]),
    ];
    if (points.length === 0) return;

    const isDesktop = window.innerWidth >= 1024;
    const padLeft = isDesktop ? padding.left : 24;
    const padRight = isDesktop ? padding.right : 24;

    if (points.length === 1) {
      map.flyTo(points[0], 15, { duration: 0.5 });
      return;
    }

    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, {
      paddingTopLeft: [padLeft, 36],
      paddingBottomRight: [padRight, 36],
      maxZoom: 16,
      animate: true,
    });
  }, [fitNonce, buildings, destinations, padding.left, padding.right, map]);

  // Focus on an individual point (e.g. selected building on Details or clicked destination)
  useEffect(() => {
    if (!focusPoint) return;
    map.flyTo([focusPoint.lat, focusPoint.lon], focusPoint.zoom ?? 15, {
      duration: 0.5,
    });
  }, [focusPoint, map]);

  return null;
}

export default function MapView() {
  const router = useRouter();
  const buildings = useMapStore((s) => s.buildings);
  const destinations = useMapStore((s) => s.destinations);
  const routes = useMapStore((s) => s.routes);
  const selectedPlaceId = useMapStore((s) => s.selectedPlaceId);
  const hoveredPlaceId = useMapStore((s) => s.hoveredPlaceId);
  const setHoveredPlaceId = useMapStore((s) => s.setHoveredPlaceId);
  const paddingRight = useMapStore((s) => s.padding.right);
  const attribOffset = paddingRight > 40 ? paddingRight - 16 : 0;

  const routeColors = MODE_COLORS;

  return (
    <div
      className="rentroute-map-shell h-full w-full"
      style={{ "--map-attrib-right": `${attribOffset}px` } as React.CSSProperties}
    >
    <MapContainer
      center={BOSTON_CENTER}
      zoom={13}
      scrollWheelZoom
      zoomControl={false}
      className="h-full w-full z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapController />

      {/* Highlighted commute connector routes (Compare / Details) */}
      {routes.map((route) => (
        <Polyline
          key={route.id}
          positions={[route.from, route.to]}
          pathOptions={{
            color: routeColors[route.mode],
            weight: 3,
            dashArray: "6 6",
            opacity: 0.85,
          }}
        >
          <Tooltip sticky>{route.label}</Tooltip>
        </Polyline>
      ))}

      {/* Building Pins */}
      {buildings.map((pin) => {
        const isSelected = pin.placeId === selectedPlaceId;
        const isHovered = pin.placeId === hoveredPlaceId;
        return (
          <Marker
            key={pin.placeId}
            position={[pin.lat, pin.lon]}
            icon={createBuildingIcon(pin, isSelected, isHovered)}
            zIndexOffset={isSelected ? 1000 : isHovered ? 500 : 100}
            eventHandlers={{
              click: () =>
                router.push(`/details/${encodeURIComponent(pin.placeId)}`),
              mouseover: () => setHoveredPlaceId(pin.placeId),
              mouseout: () => setHoveredPlaceId(null),
            }}
          >
            <Popup>
              <div className="space-y-1 text-xs">
                <div className="font-semibold">{pin.name}</div>
                <div className="text-muted-foreground">{pin.address}</div>
              </div>
            </Popup>
          </Marker>
        );
      })}

      {/* Destination Pins */}
      {destinations.map((dest) => (
        <Marker
          key={dest.id}
          position={[dest.lat, dest.lon]}
          icon={createDestinationIcon(dest)}
          zIndexOffset={300}
        >
          <Tooltip direction="top" offset={[0, -10]}>
            {dest.name} ({dest.tripsPerWeek}×/wk · {dest.mode})
          </Tooltip>
        </Marker>
      ))}
    </MapContainer>
    </div>
  );
}
