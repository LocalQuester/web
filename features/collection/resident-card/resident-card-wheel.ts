// 디지털 주민증 화면 아래 둥근 회전 선택판(원판)의 계산.
// 위치(position)는 끝없이 늘고 주는 실수이고, 정수일 때 그 칸이 가운데에 딱 맞는다.
// 목록 끝에서 처음으로 이어지도록(wrap-around) 칸 번호는 항상 목록 길이로 나눈 나머지로 쓴다.

/** 이웃한 칸 사이 각도(도). Figma 주민증 캐러셀(734:1833)에서 잰 값 */
export const WHEEL_STEP_DEG = 27.5;
/** 원판 반지름(px)과 중심. 선택판 402 × 236 기준, 중심은 아래쪽 화면 밖에 있다 */
export const WHEEL_RADIUS = 224;
export const WHEEL_CENTER = { x: 201, y: 286 } as const;
/** 손가락으로 한 칸 넘기는 데 드는 거리(px) = 원호 길이 */
export const PX_PER_STEP = WHEEL_RADIUS * WHEEL_STEP_DEG * Math.PI / 180;
/** 이보다 멀면 감춘다(칸 단위) */
export const VISIBLE_OFFSET = 2.6;
/** 놓을 때 속도(칸/ms)를 이만큼(ms) 더 굴러간 것으로 보고 가장 가까운 칸에 멈춘다 */
export const INERTIA_MS = 240;
/** 관성으로 한 번에 넘어갈 수 있는 최대 칸 수 */
export const MAX_FLING_STEPS = 3;

/** 칸 번호를 0 ~ count-1 안으로 (음수도 처리) */
export function wrapIndex(index: number, count: number) {
  if (count <= 0) return 0;
  return ((Math.round(index) % count) + count) % count;
}

/** 지금 위치에서 가장 가까운 칸 (= 선택된 칸) */
export function nearestIndex(position: number, count: number) {
  return wrapIndex(Math.round(position), count);
}

/**
 * index 칸이 가운데에서 몇 칸 떨어져 있는지. 오른쪽이 +.
 * 원처럼 이어지므로 더 가까운 쪽으로 잰다: 결과는 (-count/2, count/2] 범위
 */
export function relativeOffset(index: number, position: number, count: number) {
  if (count <= 0) return 0;
  let offset = (index - position) % count;
  if (offset > count / 2) offset -= count;
  if (offset <= -count / 2) offset += count;
  return offset;
}

/** 칸 거리 → 원판 위 각도(도). 0이 맨 위 가운데 */
export function offsetToAngle(offset: number) {
  return offset * WHEEL_STEP_DEG;
}

/** 각도(도) → 칸 거리 */
export function angleToOffset(angle: number) {
  return angle / WHEEL_STEP_DEG;
}

/** 각도를 가장 가까운 칸 각도에 맞춘다 */
export function snapAngle(angle: number) {
  return offsetToAngle(Math.round(angleToOffset(angle)));
}

/** 끌기: 손가락이 왼쪽으로 가면(dx < 0) 다음 칸(오른쪽 칸)이 가운데로 온다 */
export function dragPosition(startPosition: number, dx: number) {
  return startPosition - dx / PX_PER_STEP;
}

/**
 * 손을 뗀 뒤 멈출 위치. velocity는 칸/ms (dragPosition 기준 방향).
 * 관성만큼 더 간 곳에서 가장 가까운 정수 칸에 멈추고, 너무 멀리 튀지 않게 막는다
 */
export function snapTarget(position: number, velocity = 0) {
  const fling = Math.max(-MAX_FLING_STEPS, Math.min(MAX_FLING_STEPS, velocity * INERTIA_MS));
  return Math.round(position + fling);
}

/** 지금 위치에서 index 칸을 가운데로 가져올 목표 위치 (짧은 쪽으로 돈다) */
export function targetForIndex(index: number, position: number, count: number) {
  return Math.round(position) + Math.round(relativeOffset(index, Math.round(position), count));
}

/** 키보드: 지금 멈출 칸에서 delta칸 옮긴 목표 위치 */
export function stepTarget(position: number, delta: number) {
  return Math.round(position) + delta;
}

/** 가운데에서 멀어질수록 작게: 1 → 0.72(한 칸) → 0.56(두 칸). Figma 원판 100 / 72 / 56 */
export function scaleAt(offset: number) {
  const d = Math.abs(offset);
  if (d <= 1) return 1 - 0.28 * d;
  if (d <= 2) return 0.72 - 0.16 * (d - 1);
  return Math.max(0.4, 0.56 - 0.16 * (d - 2));
}

/** 가운데에서 멀어질수록 흐리게: 1 → 0.72 → 0.4 → 사라짐 */
export function opacityAt(offset: number) {
  const d = Math.abs(offset);
  if (d <= 1) return 1 - 0.28 * d;
  if (d <= 2) return 0.72 - 0.32 * (d - 1);
  return Math.max(0, 0.4 * (1 - (d - 2) / (VISIBLE_OFFSET - 2)));
}

export type WheelItemLayout = {
  /** 원판 중심 좌표(px, 선택판 왼쪽 위 기준) */
  x: number;
  y: number;
  scale: number;
  opacity: number;
  /** 이름표 기울기(도). 원호를 따라 살짝 눕는다 */
  labelRotate: number;
  hidden: boolean;
};

/** 칸 거리 하나로 원판 위 자리·크기·흐림을 정한다 */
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

/** 애니메이션 곡선: 처음엔 빠르고 끝에서 천천히 멈춘다 */
export function easeOutCubic(t: number) {
  const p = Math.min(1, Math.max(0, t));
  return 1 - (1 - p) ** 3;
}
