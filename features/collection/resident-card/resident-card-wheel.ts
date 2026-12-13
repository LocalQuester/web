
export const WHEEL_STEP_DEG = 27.5;
export const WHEEL_RADIUS = 224;
export const WHEEL_CENTER = { x: 201, y: 286 } as const;
export const PX_PER_STEP = WHEEL_RADIUS * WHEEL_STEP_DEG * Math.PI / 180;
export const VISIBLE_OFFSET = 2.6;
export const INERTIA_MS = 240;
export const MAX_FLING_STEPS = 3;

export function wrapIndex(index: number, count: number) {
  if (count <= 0) return 0;
  return ((Math.round(index) % count) + count) % count;
}

export function nearestIndex(position: number, count: number) {
  return wrapIndex(Math.round(position), count);
}

export function relativeOffset(index: number, position: number, count: number) {
  if (count <= 0) return 0;
  let offset = (index - position) % count;
  if (offset > count / 2) offset -= count;
  if (offset <= -count / 2) offset += count;
  return offset;
}

export function offsetToAngle(offset: number) {
  return offset * WHEEL_STEP_DEG;
}

export function angleToOffset(angle: number) {
  return angle / WHEEL_STEP_DEG;
}

export function snapAngle(angle: number) {
  return offsetToAngle(Math.round(angleToOffset(angle)));
}

export function dragPosition(startPosition: number, dx: number) {
  return startPosition - dx / PX_PER_STEP;
}

export function snapTarget(position: number, velocity = 0) {
  const fling = Math.max(-MAX_FLING_STEPS, Math.min(MAX_FLING_STEPS, velocity * INERTIA_MS));
  return Math.round(position + fling);
}

export function targetForIndex(index: number, position: number, count: number) {
  return Math.round(position) + Math.round(relativeOffset(index, Math.round(position), count));
}

export function stepTarget(position: number, delta: number) {
  return Math.round(position) + delta;
}

export function scaleAt(offset: number) {
  const d = Math.abs(offset);
  if (d <= 1) return 1 - 0.28 * d;
  if (d <= 2) return 0.72 - 0.16 * (d - 1);
  return Math.max(0.4, 0.56 - 0.16 * (d - 2));
}

export function opacityAt(offset: number) {
  const d = Math.abs(offset);
  if (d <= 1) return 1 - 0.28 * d;
  if (d <= 2) return 0.72 - 0.32 * (d - 1);
  return Math.max(0, 0.4 * (1 - (d - 2) / (VISIBLE_OFFSET - 2)));
}

export type WheelItemLayout = {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  labelRotate: number;
  hidden: boolean;
};

export function itemLayout(offset: number): WheelItemLayout {
  const angle = offsetToAngle(offset);
  const rad = angle * Math.PI / 180;
  return {
    x: WHEEL_CENTER.x + WHEEL_RADIUS * Math.sin(rad),
    y: WHEEL_CENTER.y - WHEEL_RADIUS * Math.cos(rad),
    scale: scaleAt(offset),
    opacity: opacityAt(offset),
    labelRotate: angle * 0.55,
    hidden: Math.abs(offset) >= VISIBLE_OFFSET,
  };
}

export function easeOutCubic(t: number) {
  const p = Math.min(1, Math.max(0, t));
  return 1 - (1 - p) ** 3;
}
