export type CloudPosition = { angle: number; radius: number; height: number };

export type CloudFrame = { center: readonly number[]; forward: readonly number[]; right: readonly number[] };

export const CLOUD_DISTANCE = 6;
const REFERENCE_DEPTH = 4.5;
export const CLOUD_PERIOD_SECONDS = 60;

const toRad = Math.PI / 180;

export function makeCloudFrame(frontYaw: number): CloudFrame {
  const y = frontYaw * toRad;
  const forward = [Math.sin(y), Math.cos(y), 0];
  const right = [Math.cos(y), -Math.sin(y), 0];
  return { center: forward.map(value => value * CLOUD_DISTANCE), forward, right };
}

export function cloudPoint(position: CloudPosition, frame: CloudFrame, seconds = 0): number[] {
  const angle = (position.angle + seconds / CLOUD_PERIOD_SECONDS * 360) * toRad;
  const along = -Math.cos(angle) * position.radius;
  const side = Math.sin(angle) * position.radius;
  return [0, 1, 2].map(i => frame.center[i] + frame.forward[i] * along + frame.right[i] * side + (i === 2 ? position.height : 0));
}

export function depthStyle(depth: number) {
  const scale = Math.min(1.3, Math.max(0.45, REFERENCE_DEPTH / depth));
  return { scale, opacity: Math.min(1, Math.max(0.35, 1.25 - (depth - CLOUD_DISTANCE) / 3)) };
}

export const MIN_RADIUS = 0.65;
const MAX_RADIUS = 3;
const MAX_HEIGHT = 2.2;

export function cloudPositionAt(ray: readonly number[], frame: CloudFrame, seconds = 0): CloudPosition | null {
  const length = Math.hypot(ray[0], ray[1], ray[2]);
  const d = ray.map(value => value / length);
  const distance = Math.hypot(frame.center[0], frame.center[1]);
  const towardForward = d[0] * frame.forward[0] + d[1] * frame.forward[1];
  const towardRight = d[0] * frame.right[0] + d[1] * frame.right[1];
  if (towardForward <= 0.1) return null;

  const side = towardRight * distance / towardForward;
  if (Math.abs(side) > MAX_RADIUS) return null;
  const radius = Math.max(MIN_RADIUS, Math.abs(side) + 0.05);

  const a = towardForward ** 2 + towardRight ** 2;
  const b = -2 * distance * towardForward;
  const c = distance ** 2 - radius ** 2;
  const t = (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  const along = t * towardForward - distance;
  const height = t * d[2];
  if (Math.abs(height) > MAX_HEIGHT) return null;

  const placed = Math.atan2(t * towardRight, -along) / toRad;
  return { angle: ((placed - seconds / CLOUD_PERIOD_SECONDS * 360) % 360 + 360) % 360, radius, height };
}
