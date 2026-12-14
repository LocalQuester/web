// 메시지 구름: "정면"으로 정한 방향 앞쪽의 중심점 둘레에 메시지를 원통 모양으로 띄우고 천천히 돌린다.
// 좌표는 지구 좌표(x = 동, y = 북, z = 위, 사용자 눈 = 원점, 단위 m). 자이로 기준이라 x, y의 실제 방위는 상관없다.

/** 중심점 기준 원통 좌표. angle: 정면에서 시계 방향(위에서 볼 때) 각도(도), radius: 중심에서 거리(m), height: 눈높이 기준 높이(m) */
export type CloudPosition = { angle: number; radius: number; height: number };

export type CloudFrame = {
  center: readonly number[];
  forward: readonly number[];
  right: readonly number[];
};

/** 중심점까지 거리(m). 표지판(NFC) 앞에 섰을 때 메시지 구름이 표지판 너머에 보이도록 */
export const CLOUD_DISTANCE = 6;
/** 이 거리에서 말풍선 크기가 1배 */
const REFERENCE_DEPTH = 4.5;
/** 한 바퀴 도는 시간(초) */
export const CLOUD_PERIOD_SECONDS = 60;

const toRad = Math.PI / 180;

/** 정면 방향(yaw, 도)을 기준으로 중심점과 축을 정한다 */
export function makeCloudFrame(frontYaw: number, distance = CLOUD_DISTANCE): CloudFrame {
  const y = frontYaw * toRad;
  const forward = [Math.sin(y), Math.cos(y), 0];
  const right = [Math.cos(y), -Math.sin(y), 0];
  return { center: forward.map(value => value * distance), forward, right };
}

/** 메시지의 원통 좌표를 지구 좌표로. seconds만큼 구름이 회전한 상태 */
export function cloudPoint(position: CloudPosition, frame: CloudFrame, seconds = 0): number[] {
  const angle = (position.angle + seconds / CLOUD_PERIOD_SECONDS * 360) * toRad;
  // angle 0 = 중심점에서 사용자 쪽(가장 가까운 자리), 90 = 오른쪽
  const along = -Math.cos(angle) * position.radius;
  const side = Math.sin(angle) * position.radius;
  return [0, 1, 2].map(i => frame.center[i] + frame.forward[i] * along + frame.right[i] * side + (i === 2 ? position.height : 0));
}

/** 멀수록 작고 흐리게. REFERENCE_DEPTH에서 크기 1 */
export function depthStyle(depth: number) {
  const scale = Math.min(1.3, Math.max(0.45, REFERENCE_DEPTH / depth));
  const opacity = Math.min(1, Math.max(0.35, 1.25 - (depth - CLOUD_DISTANCE) / 3));
  return { scale, opacity };
}

/** 새 메시지가 놓일 수 있는 반경(m). 중심에 너무 붙거나 너무 멀리 나가지 않게 */
export const MIN_RADIUS = 0.65;
export const MAX_RADIUS = 3;
const MAX_HEIGHT = 2.2;

/**
 * cloudPoint의 반대: 사용자가 탭한 방향(ray, 눈에서 나가는 벡터)에 메시지를 놓을 원통 좌표를 구한다.
 * 1) 시선이 중심점을 지나는 세로 평면과 만나는 점으로 좌우 거리(side)를 구하고
 * 2) 그 거리를 반경으로 하는 원통의 앞면(사용자 쪽)에서 시선과 만나는 점을 고른다
 * 3) 지금까지 돈 각도를 빼서 저장한다. 그래야 seconds 시점에 정확히 탭한 자리에 보인다
 * 구름 쪽이 아니거나 너무 멀리 탭하면 null
 */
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

  // 원통 along² + side² = radius² 과 시선 (t·towardForward - distance, t·towardRight)의 교점 중 가까운 쪽
  const a = towardForward ** 2 + towardRight ** 2;
  const b = -2 * distance * towardForward;
  const c = distance ** 2 - radius ** 2;
  const t = (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  const along = t * towardForward - distance;
  const height = t * d[2];
  if (Math.abs(height) > MAX_HEIGHT) return null;

  const placed = Math.atan2(t * towardRight, -along) / toRad;
  const angle = ((placed - seconds / CLOUD_PERIOD_SECONDS * 360) % 360 + 360) % 360;
  return { angle, radius, height };
}
