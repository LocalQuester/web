export type Vec3 = { x: number; y: number; z: number };
export type Orientation = { alpha: number; beta: number; gamma: number };
export type Placed = { matrix: Float32Array; yaw: number; cycleStartedAt: number };

export const CHARACTER_HEIGHT = 0.46;
export const GYRO_EYE_HEIGHT = 1.3;
export const GYRO_MAX_DISTANCE = 4;
export const GYRO_VERTICAL_FOV = 63 * Math.PI / 180;

export const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

export function multiply(a: ArrayLike<number>, b: ArrayLike<number>) {
  const out = new Float32Array(16);
  for (let column = 0; column < 4; column++)
    for (let row = 0; row < 4; row++)
      for (let k = 0; k < 4; k++) out[column * 4 + row] += a[k * 4 + row] * b[column * 4 + k];
  return out;
}

export function perspective(fovY: number, aspect: number, near: number, far: number) {
  const f = 1 / Math.tan(fovY / 2);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0,
  ]);
}

export function placeCharacter(current: Placed | null, hit: ArrayLike<number>, viewer: Vec3): Placed {
  if (current) return { ...current, matrix: new Float32Array(hit) };
  return {
    matrix: new Float32Array(hit),
    yaw: Math.atan2(viewer.x - hit[12], viewer.z - hit[14]),
    cycleStartedAt: performance.now() * 0.001 + Math.random() * 0.35,
  };
}

const smooth01 = (value: number) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};
const landingSquash = (t: number) =>
  (Math.max(0, Math.min(1, 1 - t * 7)) - Math.max(0, Math.min(1, (t - 0.86) * 7))) * 0.055;

function characterMotion(placed: Placed, timeMs: number, aspect: number) {
  const phase = Math.max(0, timeMs * 0.001 - placed.cycleStartedAt) % 7.2;
  const width = CHARACTER_HEIGHT * aspect;
  const travel = Math.max(0.045, Math.min(0.16, width * 0.18));
  const jump = Math.max(0.03, Math.min(0.1, CHARACTER_HEIGHT * 0.075));
  const step = jump * 0.25;
  const wobbleAngle = 2.5 + Math.max(0, Math.min(1, (CHARACTER_HEIGHT / Math.max(width, 0.0001) - 0.5) / 1.5)) * 2.5;
  let horizontal = 0, vertical = 0, yaw = 0, wobble = 0, squash = 0;
  if (phase < 0.65) {
    wobble = Math.sin(phase * 4) * 1.2;
  } else if (phase < 1.85) {
    const t = smooth01((phase - 0.65) / 1.2);
    horizontal = -travel * t;
    vertical = Math.abs(Math.sin(t * Math.PI * 2)) * step;
    wobble = Math.sin(t * Math.PI * 4) * wobbleAngle;
  } else if (phase < 2.75) {
    const t = (phase - 1.85) / 0.9;
    horizontal = -travel + travel * 0.65 * smooth01(t);
    vertical = Math.sin(t * Math.PI) * jump;
    yaw = t * Math.PI * 2;
    squash = landingSquash(t);
  } else if (phase < 4.35) {
    const t = smooth01((phase - 2.75) / 1.6);
    horizontal = -travel * 0.35 + travel * 1.35 * t;
    vertical = Math.abs(Math.sin(t * Math.PI * 3)) * step;
    wobble = -Math.sin(t * Math.PI * 6) * wobbleAngle;
  } else if (phase < 5.2) {
    const t = (phase - 4.35) / 0.85;
    horizontal = travel;
    vertical = Math.sin(t * Math.PI) * jump * 0.9;
    yaw = -t * Math.PI * 2;
    squash = landingSquash(t);
  } else if (phase < 6.25) {
    const t = smooth01((phase - 5.2) / 1.05);
    horizontal = travel * (1 - t);
    vertical = Math.abs(Math.sin(t * Math.PI * 2)) * step;
    wobble = Math.sin(t * Math.PI * 4) * wobbleAngle;
  } else {
    wobble = Math.sin((phase - 6.25) * 3) * 1.4;
  }
  return { horizontal, vertical, yaw, wobble: wobble * Math.PI / 180, squash };
}

export function characterMatrix(placed: Placed, timeMs: number, aspect: number, scale: number, rotation: number) {
  const hit = placed.matrix;
  const motion = characterMotion(placed, timeMs, aspect);
  const rootYaw = placed.yaw + rotation;
  const c = Math.cos(rootYaw + motion.yaw), s = Math.sin(rootYaw + motion.yaw);
  const wc = Math.cos(motion.wobble), ws = Math.sin(motion.wobble);
  const sx = scale * (1 + motion.squash), sy = scale * (1 - motion.squash);
  return new Float32Array([
    c * wc * sx, ws * sx, s * wc * sx, 0,
    -c * ws * sy, wc * sy, -s * ws * sy, 0,
    -s * scale, 0, c * scale, 0,
    hit[12] + Math.cos(rootYaw) * motion.horizontal, hit[13] + 0.006 + motion.vertical,
    hit[14] + Math.sin(rootYaw) * motion.horizontal, 1,
  ]);
}

export function gyroCameraMatrix({ alpha, beta, gamma }: Orientation, screenAngleDeg: number) {
  const toRad = Math.PI / 180;
  const ca = Math.cos(alpha * toRad), sa = Math.sin(alpha * toRad);
  const cb = Math.cos(beta * toRad), sb = Math.sin(beta * toRad);
  const cg = Math.cos(gamma * toRad), sg = Math.sin(gamma * toRad);
  const r = [
    ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg,
    sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg,
    -cb * sg, sb, cb * cg,
  ];
  const cs = Math.cos(-screenAngleDeg * toRad), ss = Math.sin(-screenAngleDeg * toRad);
  const [ex, ey, ez] = [0, 3, 6].map((i) => [r[i] * cs + r[i + 1] * ss, -r[i] * ss + r[i + 1] * cs, r[i + 2]]);
  return new Float32Array([
    ex[0], ez[0], -ey[0], 0,
    ex[1], ez[1], -ey[1], 0,
    ex[2], ez[2], -ey[2], 0,
    0, 0, 0, 1,
  ]);
}

export function gyroFloorHit(camera: ArrayLike<number>, ndcX: number, ndcY: number, aspect: number) {
  const tanY = Math.tan(GYRO_VERTICAL_FOV / 2);
  const local = [ndcX * tanY * aspect, ndcY * tanY, -1];
  const dir = [0, 1, 2].map((i) => camera[i] * local[0] + camera[4 + i] * local[1] + camera[8 + i] * local[2]);
  const horizontal = Math.hypot(dir[0], dir[2]) || 1;
  const t = GYRO_EYE_HEIGHT / -dir[1];
  const hitsFloor = dir[1] < -0.05 && t * horizontal <= GYRO_MAX_DISTANCE;
  const scale = hitsFloor ? t : GYRO_MAX_DISTANCE * 0.5 / horizontal;
  const matrix = identity();
  matrix[12] = dir[0] * scale;
  matrix[13] = -GYRO_EYE_HEIGHT;
  matrix[14] = dir[2] * scale;
  return matrix;
}
