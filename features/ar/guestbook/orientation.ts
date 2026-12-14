export type Orientation = { alpha: number; beta: number; gamma: number };
export type Direction = { yaw: number; pitch: number };
export type Rotation = readonly number[];
export type Viewport = { width: number; height: number; verticalFov: number };

const toRad = Math.PI / 180;
const toDeg = 180 / Math.PI;

export function rotationFromOrientation({ alpha, beta, gamma }: Orientation, screenAngle = 0): Rotation {
  const a = alpha * toRad, b = beta * toRad, g = gamma * toRad;
  const ca = Math.cos(a), sa = Math.sin(a);
  const cb = Math.cos(b), sb = Math.sin(b);
  const cg = Math.cos(g), sg = Math.sin(g);
  const r = [
    ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg,
    sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg,
    -cb * sg, sb, cb * cg,
  ];
  const s = -screenAngle * toRad;
  const cs = Math.cos(s), ss = Math.sin(s);
  return [
    r[0] * cs + r[1] * ss, -r[0] * ss + r[1] * cs, r[2],
    r[3] * cs + r[4] * ss, -r[3] * ss + r[4] * cs, r[5],
    r[6] * cs + r[7] * ss, -r[6] * ss + r[7] * cs, r[8],
  ];
}

export function orientationLookingAt({ yaw, pitch }: Direction): Orientation {
  return { alpha: (360 - yaw) % 360, beta: 90 + pitch, gamma: 0 };
}

export function directionVector({ yaw, pitch }: Direction) {
  const y = yaw * toRad, p = pitch * toRad;
  return [Math.cos(p) * Math.sin(y), Math.cos(p) * Math.cos(y), Math.sin(p)];
}

function focalLength(view: Viewport) {
  return view.height / 2 / Math.tan(view.verticalFov * toRad / 2);
}

export function projectPoint(rotation: Rotation, point: readonly number[], view: Viewport) {
  const x = rotation[0] * point[0] + rotation[3] * point[1] + rotation[6] * point[2];
  const y = rotation[1] * point[0] + rotation[4] * point[1] + rotation[7] * point[2];
  const z = rotation[2] * point[0] + rotation[5] * point[1] + rotation[8] * point[2];
  const depth = -z;
  if (depth < 0.05 * Math.hypot(x, y, z)) return null;
  const focal = focalLength(view);
  return { x: view.width / 2 + focal * x / depth, y: view.height / 2 - focal * y / depth, depth };
}

export function cameraYaw(rotation: Rotation) {
  return (Math.atan2(-rotation[2], -rotation[5]) * toDeg + 360) % 360;
}

export function directionAtPoint(rotation: Rotation, point: { x: number; y: number }, view: Viewport): Direction {
  const focal = focalLength(view);
  const v = [(point.x - view.width / 2) / focal, -(point.y - view.height / 2) / focal, -1];
  const e = [0, 1, 2].map(row => rotation[row * 3] * v[0] + rotation[row * 3 + 1] * v[1] + rotation[row * 3 + 2] * v[2]);
  return {
    yaw: (Math.atan2(e[0], e[1]) * toDeg + 360) % 360,
    pitch: Math.asin(e[2] / Math.hypot(e[0], e[1], e[2])) * toDeg,
  };
}

export function subscribeOrientation(onReading: (orientation: Orientation) => void) {
  const handle = ({ alpha, beta, gamma }: DeviceOrientationEvent) => {
    if (alpha !== null) onReading({ alpha, beta: beta ?? 0, gamma: gamma ?? 0 });
  };
  window.addEventListener('deviceorientation', handle);
  return () => window.removeEventListener('deviceorientation', handle);
}

type PermissionRequester = { requestPermission?: () => Promise<'granted' | 'denied'> };

export function requestOrientationPermission(): Promise<'granted' | 'denied'> {
  const request = (globalThis.DeviceOrientationEvent as unknown as PermissionRequester | undefined)?.requestPermission;
  if (typeof request !== 'function') return Promise.resolve('granted');
  return request.call(globalThis.DeviceOrientationEvent).catch(() => 'denied' as const);
}

export function currentScreenAngle() {
  return screen.orientation?.angle ?? 0;
}
