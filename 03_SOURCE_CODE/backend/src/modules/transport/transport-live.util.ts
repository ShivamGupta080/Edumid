/**
 * Pure geo/ETA helpers for the transport LIVE read surface (live/me, live).
 *
 * Kept dependency-free (no pg, no Nest) so the ETA math is trivially unit
 * testable with known coordinates, and so the service's SQL-dispatch unit
 * specs stay small.
 *
 * RULES (no fabrication):
 *  - ETA is computed ONLY when route stops exist AND a current bus fix exists.
 *  - The speed floor is 20 km/h (a slow/queued bus must not produce an
 *    "instant" ETA); the bus's own recent average speed is used when available.
 */

const EARTH_RADIUS_M = 6371000;

/** Great-circle distance in metres (haversine). */
export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** A route stop with coordinates (as returned by route_stops). */
export interface RouteStopPoint {
  lat: number | null;
  lng: number | null;
}

/**
 * Seconds until the bus reaches its NEXT stop along the route.
 *
 * The bus is assumed to travel toward the nearest stop ahead of it: the stop
 * minimising the great-circle distance from the current fix. ETA = distance /
 * speed, with speed = max(recentAverageKmh ?? 0, 20) km/h.
 *
 * Returns `null` when any input needed for an honest ETA is absent:
 *  - no stops,
 *  - stops have no usable coordinates,
 *  - the bus has no current fix (lat/lng not finite),
 *  - the distance computes to 0 (already at a stop).
 */
export function computeNextStopEtaSeconds(
  busLat: number,
  busLng: number,
  recentAverageKmh: number | null,
  stops: RouteStopPoint[],
): number | null {
  if (!Array.isArray(stops) || stops.length === 0) return null;
  if (!Number.isFinite(busLat) || !Number.isFinite(busLng)) return null;

  let bestDist: number | null = null;
  for (const s of stops) {
    if (s?.lat == null || s?.lng == null) continue;
    if (!Number.isFinite(Number(s.lat)) || !Number.isFinite(Number(s.lng))) continue;
    const d = haversineMeters(busLat, busLng, Number(s.lat), Number(s.lng));
    if (bestDist === null || d < bestDist) bestDist = d;
  }
  if (bestDist === null || bestDist <= 0) return null;

  const speedKmh = Math.max(Number(recentAverageKmh) > 0 ? Number(recentAverageKmh) : 0, 20);
  const speedMs = (speedKmh * 1000) / 3600;
  return Math.round(bestDist / speedMs);
}
