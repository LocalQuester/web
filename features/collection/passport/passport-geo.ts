import type { Coords, LngLat, PassportRegion, PolygonCoords, RegionGeometry } from './passport-types';

export const MAX_ACCURACY_M = 500;

const EARTH_RADIUS_M = 6_371_008.8;
const DEG = Math.PI / 180;

function polygonsOf(geometry: RegionGeometry): PolygonCoords[] {
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
}

function pointInRing(lng: number, lat: number, ring: LngLat[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function pointInGeometry(lng: number, lat: number, geometry: RegionGeometry) {
  return polygonsOf(geometry).some(([outer, ...holes]) =>
    pointInRing(lng, lat, outer) && !holes.some((hole) => pointInRing(lng, lat, hole)));
}

const bboxCache = new WeakMap<RegionGeometry, [number, number, number, number]>();

function inBBox(lng: number, lat: number, geometry: RegionGeometry) {
  let box = bboxCache.get(geometry);
  if (!box) {
    const outers = polygonsOf(geometry).flatMap(([outer]) => outer);
    const lngs = outers.map(([x]) => x);
    const lats = outers.map(([, y]) => y);
    box = [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
    bboxCache.set(geometry, box);
  }
  return lng >= box[0] && lat >= box[1] && lng <= box[2] && lat <= box[3];
}

export function distanceToBoundaryMeters(lng: number, lat: number, geometry: RegionGeometry) {
  const kx = DEG * EARTH_RADIUS_M * Math.cos(lat * DEG);
  const ky = DEG * EARTH_RADIUS_M;
  let best = Infinity;
  for (const polygon of polygonsOf(geometry)) {
    for (const ring of polygon) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const ax = (ring[j][0] - lng) * kx, ay = (ring[j][1] - lat) * ky;
        const dx = (ring[i][0] - lng) * kx - ax, dy = (ring[i][1] - lat) * ky - ay;
        const len2 = dx * dx + dy * dy;
        const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
        best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
      }
    }
  }
  return best;
}

type RegionLike = Pick<PassportRegion, 'id' | 'geometry'>;

export type LocationVerdict<R> =
  | { kind: 'success' | 'already'; region: R }
  | { kind: 'outside'; nearest: R; distanceM: number }
  | { kind: 'inaccurate'; accuracy: number };

export function judgeLocation<R extends RegionLike>(coords: Coords, regions: readonly R[], collectedIds: readonly string[]): LocationVerdict<R> {
  if (!(coords.accuracy >= 0 && coords.accuracy <= MAX_ACCURACY_M)) return { kind: 'inaccurate', accuracy: coords.accuracy };
  const { lng, lat } = coords;
  const region = regions.find((r) => inBBox(lng, lat, r.geometry) && pointInGeometry(lng, lat, r.geometry));
  if (region) return { kind: collectedIds.includes(region.id) ? 'already' : 'success', region };
  let nearest = regions[0];
  let distanceM = Infinity;
  for (const r of regions) {
    const d = distanceToBoundaryMeters(lng, lat, r.geometry);
    if (d < distanceM) [nearest, distanceM] = [r, d];
  }
  return { kind: 'outside', nearest, distanceM };
}

export function formatDistance(meters: number) {
  return meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)}m` : `${(meters / 1000).toFixed(1)}km`;
}
