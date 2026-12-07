import type { TravelMode } from "../destinations/dao.js";

export interface GeoPoint {
  id: string;
  lat: number;
  lon: number;
}

export interface TravelTimeSearchTask {
  searchId: string;
  origin: GeoPoint;
  destinations: GeoPoint[];
  mode: TravelMode;
}

export interface TravelTimeTaskResult {
  minutesByDestId: Map<string, number>;
  fallbackDestIds: Set<string>;
}

const TRAVELTIME_URL = "https://api.traveltimeapp.com/v4/time-filter";
const MAX_SEARCHES_PER_REQUEST = 10;
const RATE_LIMIT_COOLDOWN_MS = 60_000;

let rateLimitedUntil = 0;

const MODE_MAP: Record<TravelMode, string> = {
  walk: "walking",
  bike: "cycling",
  transit: "public_transport",
  drive: "driving",
};

/** Returns an ISO timestamp for the next weekday at 08:30 EST so public transit schedules are active. */
function getCommuteDepartureTime(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  d.setUTCHours(13, 30, 0, 0);
  return d.toISOString();
}

/** Haversine distance in km (used only as graceful fallback if TravelTime is unreachable or rate-limited). */
function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function estimateFallbackMinutes(
  origin: GeoPoint,
  dest: GeoPoint,
  mode: TravelMode
): number {
  const km = haversineKm(origin, dest) * 1.25;
  const speedKmh: Record<TravelMode, number> = {
    walk: 4.8,
    bike: 15,
    transit: 18,
    drive: 28,
  };
  const overheadMin: Record<TravelMode, number> = {
    walk: 1,
    bike: 2,
    transit: 6,
    drive: 4,
  };
  return Math.max(
    2,
    Math.round((km / speedKmh[mode]) * 60 + overheadMin[mode])
  );
}

function buildFallbackForTasks(
  tasks: TravelTimeSearchTask[],
  resultsBySearchId: Map<string, TravelTimeTaskResult>
) {
  for (const task of tasks) {
    const minutesByDestId = new Map<string, number>();
    const fallbackDestIds = new Set<string>();
    for (const dest of task.destinations) {
      minutesByDestId.set(
        dest.id,
        estimateFallbackMinutes(task.origin, dest, task.mode)
      );
      fallbackDestIds.add(dest.id);
    }
    resultsBySearchId.set(task.searchId, { minutesByDestId, fallbackDestIds });
  }
}

/**
 * Packs up to 10 (origin, mode) departure_searches into a single TravelTime
 * /v4/time-filter HTTP request, dramatically reducing API calls on Compare and
 * respecting rate limits with a 60s cooldown on HTTP 429.
 */
export async function computeOneWayMinutesMultiBatch(
  tasks: TravelTimeSearchTask[]
): Promise<{
  resultsBySearchId: Map<string, TravelTimeTaskResult>;
  apiCallsMade: number;
  usedFallback: boolean;
}> {
  const resultsBySearchId = new Map<string, TravelTimeTaskResult>();
  const nonEmptyTasks = tasks.filter((t) => t.destinations.length > 0);
  if (nonEmptyTasks.length === 0) {
    return { resultsBySearchId, apiCallsMade: 0, usedFallback: false };
  }

  const appId = process.env.TRAVELTIME_APP_ID;
  const apiKey = process.env.TRAVELTIME_API_KEY;

  if (!appId || !apiKey) {
    buildFallbackForTasks(nonEmptyTasks, resultsBySearchId);
    return { resultsBySearchId, apiCallsMade: 0, usedFallback: true };
  }

  let apiCallsMade = 0;
  let usedFallback = false;
  const departureTime = getCommuteDepartureTime();

  // Chunk into batches of MAX_SEARCHES_PER_REQUEST (10)
  for (let i = 0; i < nonEmptyTasks.length; i += MAX_SEARCHES_PER_REQUEST) {
    const chunk = nonEmptyTasks.slice(i, i + MAX_SEARCHES_PER_REQUEST);

    if (Date.now() < rateLimitedUntil) {
      buildFallbackForTasks(chunk, resultsBySearchId);
      usedFallback = true;
      continue;
    }

    // Deduplicate all locations across the chunk into a single locations array
    const locationsMap = new Map<
      string,
      { id: string; coords: { lat: number; lng: number } }
    >();
    for (const task of chunk) {
      if (!locationsMap.has(task.origin.id)) {
        locationsMap.set(task.origin.id, {
          id: task.origin.id,
          coords: { lat: task.origin.lat, lng: task.origin.lon },
        });
      }
      for (const dest of task.destinations) {
        if (!locationsMap.has(dest.id)) {
          locationsMap.set(dest.id, {
            id: dest.id,
            coords: { lat: dest.lat, lng: dest.lon },
          });
        }
      }
    }

    const body = {
      locations: Array.from(locationsMap.values()),
      departure_searches: chunk.map((task) => ({
        id: task.searchId,
        departure_location_id: task.origin.id,
        arrival_location_ids: task.destinations.map((d) => d.id),
        departure_time: departureTime,
        travel_time: 10800, // up to 3 hours max
        properties: ["travel_time"],
        transportation: { type: MODE_MAP[task.mode] },
      })),
    };

    try {
      apiCallsMade += 1;
      const res = await fetch(TRAVELTIME_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Application-Id": appId,
          "X-Api-Key": apiKey,
        },
        body: JSON.stringify(body),
      });

      if (res.status === 429) {
        rateLimitedUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
        console.warn("TravelTime rate-limited (429); entering 60s cooldown.");
        buildFallbackForTasks(chunk, resultsBySearchId);
        usedFallback = true;
        continue;
      }

      if (!res.ok) {
        throw new Error(`TravelTime API responded with status ${res.status}`);
      }

      const data = (await res.json()) as {
        results?: Array<{
          search_id?: string;
          locations?: Array<{
            id: string;
            properties?: Array<{ travel_time?: number }>;
          }>;
        }>;
      };

      const apiResultBySearchId = new Map(
        (data.results ?? []).map((r) => [r.search_id, r.locations ?? []])
      );

      for (const task of chunk) {
        const minutesByDestId = new Map<string, number>();
        const fallbackDestIds = new Set<string>();
        const locs = apiResultBySearchId.get(task.searchId) ?? [];

        for (const loc of locs) {
          const secs = loc.properties?.[0]?.travel_time;
          if (typeof secs === "number") {
            minutesByDestId.set(loc.id, Math.max(1, Math.round(secs / 60)));
          }
        }

        // Fill any unreachable destination with fallback without discarding real TravelTime results
        for (const dest of task.destinations) {
          if (!minutesByDestId.has(dest.id)) {
            minutesByDestId.set(
              dest.id,
              estimateFallbackMinutes(task.origin, dest, task.mode)
            );
            fallbackDestIds.add(dest.id);
            usedFallback = true;
          }
        }

        resultsBySearchId.set(task.searchId, {
          minutesByDestId,
          fallbackDestIds,
        });
      }
    } catch (err) {
      console.warn("TravelTime batch lookup failed, using distance fallback:", err);
      buildFallbackForTasks(chunk, resultsBySearchId);
      usedFallback = true;
    }
  }

  return { resultsBySearchId, apiCallsMade, usedFallback };
}
