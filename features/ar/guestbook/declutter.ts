export type ScreenBox = { id: string; x: number; y: number; width: number; height: number; depth: number; pinned?: boolean };

export const MAX_OVERLAP = 0.4;

export function overlapRatio(a: ScreenBox, b: ScreenBox, offsetA = 0, offsetB = 0) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + offsetA + a.height, b.y + offsetB + b.height) - Math.max(a.y + offsetA, b.y + offsetB);
  if (width <= 0 || height <= 0) return 0;
  return (width * height) / Math.min(a.width * a.height, b.width * b.height);
}

export function declutter(boxes: readonly ScreenBox[]) {
  const offsets = new Map(boxes.map(box => [box.id, 0]));
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (a.pinned && b.pinned) continue;
        const offsetA = offsets.get(a.id)!, offsetB = offsets.get(b.id)!;
        const ratio = overlapRatio(a, b, offsetA, offsetB);
        if (ratio <= MAX_OVERLAP) continue;

        const topA = a.y + offsetA, topB = b.y + offsetB;
        const height = Math.min(topA + a.height, topB + b.height) - Math.max(topA, topB);
        const push = height * (1 - MAX_OVERLAP / ratio) + 0.5;

        const direction = topA + a.height / 2 <= topB + b.height / 2 ? -1 : 1;
        const shareA = a.pinned ? 0 : b.pinned ? 1 : a.depth >= b.depth ? 0.7 : 0.3;
        offsets.set(a.id, offsetA + direction * push * shareA);
        offsets.set(b.id, offsetB - direction * push * (1 - shareA));
      }
    }
  }
  return offsets;
}
