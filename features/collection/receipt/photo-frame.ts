
export type PhotoFrame = { scale: number; x: number; y: number };

export const INITIAL_FRAME: PhotoFrame = { scale: 1, x: 0, y: 0 };
export const MAX_SCALE = 4;
export const SLOT_ASPECT = 4 / 3;

export const relativeAspect = (width: number, height: number, slotAspect = SLOT_ASPECT) => width / height / slotAspect;

export function photoRect({ scale, x, y }: PhotoFrame, aspect: number) {
  const w = scale * Math.max(aspect, 1);
  const h = scale * Math.max(1 / aspect, 1);
  return { left: 0.5 + x - w / 2, top: 0.5 + y - h / 2, w, h };
}

export function clampFrame(frame: PhotoFrame, aspect: number): PhotoFrame {
  const scale = Math.min(Math.max(frame.scale, 1), MAX_SCALE);
  const { w, h } = photoRect({ scale, x: 0, y: 0 }, aspect);
  const clamp = (value: number, limit: number) => Math.min(Math.max(value, -limit), limit);
  return { scale, x: clamp(frame.x, (w - 1) / 2), y: clamp(frame.y, (h - 1) / 2) };
}
