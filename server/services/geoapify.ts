export interface GeoapifyBuilding {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  neighborhood?: string;
  city?: string;
  state?: string;
  postcode?: string;
  categories?: string[];
}

interface GeoFeature {
  properties?: {
    place_id?: string;
    name?: string;
    address_line1?: string;
    address_line2?: string;
    formatted?: string;
    street?: string;
    housenumber?: string;
    suburb?: string;
    neighbourhood?: string;
    district?: string;
    city?: string;
    state?: string;
    postcode?: string;
    lat?: number;
    lon?: number;
    categories?: string[];
    result_type?: string;
    feature_type?: string;
  };
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
}

const GEOAPIFY_BASE = "https://api.geoapify.com";

function getApiKey(): string {
  const key = process.env.GEOAPIFY_API_KEY;
  if (!key) {
    throw new Error("GEOAPIFY_API_KEY is not configured in server/.env");
  }
  return key;
}

function normalizeFeature(
  feature: GeoFeature,
  fallbackPlaceId?: string
): GeoapifyBuilding | null {
  const p = feature.properties;
  const placeId = p?.place_id || fallbackPlaceId; // Use a fallback in case Geoapify doesn't return a place_id for some reason
  if (!p || !placeId) return null;

  const pointCoords =
    (!feature.geometry?.type || feature.geometry.type === "Point") &&
    Array.isArray(feature.geometry?.coordinates)
      ? feature.geometry.coordinates
      : undefined;
  const lon =
    typeof p.lon === "number"
      ? p.lon
      : typeof pointCoords?.[0] === "number"
        ? pointCoords[0]
        : undefined;
  const lat =
    typeof p.lat === "number"
      ? p.lat
      : typeof pointCoords?.[1] === "number"
        ? pointCoords[1]
        : undefined;
  if (typeof lat !== "number" || typeof lon !== "number") return null;

  const streetLine =
    p.housenumber && p.street
      ? `${p.housenumber} ${p.street}`
      : p.address_line1 || p.street || "";

  const name = (p.name || streetLine || p.formatted || "Apartment Building").trim();
  const address = (
    p.formatted ||
    [p.address_line1, p.address_line2].filter(Boolean).join(", ") ||
    name
  ).trim();

  return {
    placeId,
    name,
    address,
    lat,
    lon,
    neighborhood: p.neighbourhood || p.suburb || p.district || undefined,
    city: p.city || undefined,
    state: p.state || undefined,
    postcode: p.postcode || undefined,
    categories: p.categories || [],
  };
}

export async function searchBuildings(criteria: string): Promise<{
  center: { lat: number; lon: number } | null;
  results: GeoapifyBuilding[];
}> {
  const apiKey = getApiKey();
  const query = criteria.trim();
  if (!query) {
    return { center: null, results: [] };
  }

  // Step 1: Geocode the search criteria to find the target area/address
  const geoUrl = new URL(`${GEOAPIFY_BASE}/v1/geocode/search`);
  geoUrl.searchParams.set("text", query);
  geoUrl.searchParams.set("limit", "5");
  geoUrl.searchParams.set("apiKey", apiKey);

  const geoRes = await fetch(geoUrl);
  if (!geoRes.ok) {
    throw new Error(`Geoapify geocode failed with status ${geoRes.status}`);
  }
  const geoData = (await geoRes.json()) as { features?: GeoFeature[] };
  const geoFeatures = geoData.features ?? [];

  if (geoFeatures.length === 0) {
    return { center: null, results: [] };
  }

  const topGeo = normalizeFeature(geoFeatures[0]);
  if (!topGeo) {
    return { center: null, results: [] };
  }

  // Step 2: Query Geoapify Places for residential/apartment buildings near the geocoded center
  const placesUrl = new URL(`${GEOAPIFY_BASE}/v2/places`);
  placesUrl.searchParams.set(
    "categories",
    "building.residential,accommodation.apartment"
  );
  placesUrl.searchParams.set(
    "filter",
    `circle:${topGeo.lon},${topGeo.lat},3500`
  );
  placesUrl.searchParams.set("bias", `proximity:${topGeo.lon},${topGeo.lat}`);
  placesUrl.searchParams.set("limit", "20");
  placesUrl.searchParams.set("apiKey", apiKey);

  const placesRes = await fetch(placesUrl);
  const seen = new Set<string>();
  const results: GeoapifyBuilding[] = [];

  // If the user searched a specific building/street address, include it first
  const topType = geoFeatures[0].properties?.result_type;
  if (topType === "building" || geoFeatures[0].properties?.housenumber) {
    seen.add(topGeo.placeId);
    results.push(topGeo);
  }

  if (placesRes.ok) {
    const placesData = (await placesRes.json()) as { features?: GeoFeature[] };
    for (const feature of placesData.features ?? []) {
      const normalized = normalizeFeature(feature);
      if (!normalized || seen.has(normalized.placeId)) continue;
      seen.add(normalized.placeId);
      results.push(normalized);
    }
  }

  // Fallback to geocoded features if Places returned no residential buildings nearby
  if (results.length === 0) {
    for (const feature of geoFeatures) {
      const normalized = normalizeFeature(feature);
      if (!normalized || seen.has(normalized.placeId)) continue;
      seen.add(normalized.placeId);
      results.push(normalized);
    }
  }

  return {
    center: { lat: topGeo.lat, lon: topGeo.lon },
    results,
  };
}

export async function getPlaceDetails(
  placeId: string
): Promise<GeoapifyBuilding | null> {
  const apiKey = getApiKey();
  const url = new URL(`${GEOAPIFY_BASE}/v2/place-details`);
  url.searchParams.set("id", placeId);
  url.searchParams.set("apiKey", apiKey);

  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404 || res.status === 400) return null;
    throw new Error(`Geoapify place-details failed with status ${res.status}`);
  }

  const data = (await res.json()) as { features?: GeoFeature[] };
  const detailsFeature =
    data.features?.find((f) => f.properties?.feature_type === "details") ??
    data.features?.[0];
  return detailsFeature ? normalizeFeature(detailsFeature, placeId) : null;
}

export async function autocompleteAddress(
  text: string
): Promise<GeoapifyBuilding[]> {
  const apiKey = getApiKey();
  const trimmed = text.trim();
  if (trimmed.length < 2) return [];

  const url = new URL(`${GEOAPIFY_BASE}/v1/geocode/autocomplete`);
  url.searchParams.set("text", trimmed);
  url.searchParams.set("limit", "6");
  url.searchParams.set("apiKey", apiKey);

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Geoapify autocomplete failed with status ${res.status}`);
  }

  const data = (await res.json()) as { features?: GeoFeature[] };
  const out: GeoapifyBuilding[] = [];
  for (const feature of data.features ?? []) {
    const normalized = normalizeFeature(feature);
    if (normalized) out.push(normalized);
  }
  return out;
}
