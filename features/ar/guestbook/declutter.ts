// 화면에서 말풍선끼리 너무 많이 겹치지 않게 위아래로 밀어낸다.
// 3D 위치는 그대로 두고 화면에 그릴 때만 살짝 옮기므로, 구름이 돌면서 겹쳤다 풀렸다 해도 자연스럽다.

/** 화면 위 말풍선 상자 (x, y = 왼쪽 위, px) */
export type ScreenBox = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** 눈에서 거리. 멀리 있는 말풍선이 더 많이 비켜난다 */
  depth: number;
  /** 고정: 다른 말풍선이 대신 비켜난다 (내가 남긴 말풍선) */
  pinned?: boolean;
};

/** 두 상자 중 작은 상자 넓이에 대해 이 비율까지만 겹치게 한다 */
export const MAX_OVERLAP = 0.4;

/** 겹친 넓이 / 작은 상자 넓이 */
export function overlapRatio(a: ScreenBox, b: ScreenBox, offsetA = 0, offsetB = 0) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + offsetA + a.height, b.y + offsetB + b.height) - Math.max(a.y + offsetA, b.y + offsetB);
  if (width <= 0 || height <= 0) return 0;
  return (width * height) / Math.min(a.width * a.height, b.width * b.height);
}

/** 상자마다 위아래로 옮길 거리(px)를 돌려준다 */
export function declutter(boxes: readonly ScreenBox[], maxOverlap = MAX_OVERLAP, passes = 4) {
  const offsets = new Map(boxes.map(box => [box.id, 0]));
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (a.pinned && b.pinned) continue;
        const offsetA = offsets.get(a.id)!, offsetB = offsets.get(b.id)!;
        if (overlapRatio(a, b, offsetA, offsetB) <= maxOverlap) continue;

        // 겹친 가로 길이는 그대로 두고, 세로 겹침을 줄여 목표 비율로 맞춘다
        const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        const topA = a.y + offsetA, topB = b.y + offsetB;
        const height = Math.min(topA + a.height, topB + b.height) - Math.max(topA, topB);
        const allowed = maxOverlap * Math.min(a.width * a.height, b.width * b.height) / width;
        const push = height - allowed + 0.5;

        // 위에 있는 상자는 위로, 아래 상자는 아래로. 멀리 있는 쪽이 더 많이 비켜난다
        const aAbove = topA + a.height / 2 <= topB + b.height / 2;
        const shareA = a.pinned ? 0 : b.pinned ? 1 : a.depth >= b.depth ? 0.7 : 0.3;
        offsets.set(a.id, offsetA + (aAbove ? -1 : 1) * push * shareA);
        offsets.set(b.id, offsetB + (aAbove ? 1 : -1) * push * (1 - shareA));
      }
    }
  }
  return offsets;
}
