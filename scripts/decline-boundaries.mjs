import { writeFileSync } from 'node:fs';
import { DECLINE_REGIONS } from '../features/collection/passport/decline-regions.ts';

const SOURCE = 'https://raw.githubusercontent.com/southkorea/southkorea-maps/master/kostat/2018/json/skorea-municipalities-2018-geo.json';
const { features } = await (await fetch(SOURCE)).json();

function simplify(points, tolerance = 0.0005) {
  if (points.length < 3) return points;
  const [ax, ay] = points[0], [bx, by] = points.at(-1);
  let max = 0, index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
    const d = Math.hypot(px - ax - t * dx, py - ay - t * dy);
    if (d > max) [max, index] = [d, i];
  }
  if (max <= tolerance) return [points[0], points.at(-1)];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

function areaKm2(ring) {
  const k = 111.32 * Math.cos((ring[0][1] * Math.PI) / 180);
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += (ring[j][0] - ring[i][0]) * k * (ring[j][1] + ring[i][1]) * 110.57;
  return Math.abs(sum / 2);
}

function geometryOf(code, name) {
  const feature = features.find((f) => f.properties.code === code && (!name || f.properties.name === name));
  if (!feature) throw new Error(`경계 없음: ${code} ${name ?? ''}`);
  const polygons = (feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates)
    .filter(([outer]) => areaKm2(outer) >= 0.05)
    .map((rings) => rings
      .map((ring) => simplify(ring).map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]))
      .filter((ring, i) => ring.length >= 4 && (i === 0 || areaKm2(ring) >= 0.05)))
    .filter((rings) => rings.length);
  return polygons.length === 1 ? { type: 'Polygon', coordinates: polygons[0] } : { type: 'MultiPolygon', coordinates: polygons };
}

const code = process.argv[2];
if (code) console.log(JSON.stringify(geometryOf(code)));
else writeFileSync('public/passport/decline-boundaries.json', JSON.stringify(Object.fromEntries(
  DECLINE_REGIONS.map(({ id, name }) => [id, geometryOf(id, name.split(' ').at(-1))]))));
