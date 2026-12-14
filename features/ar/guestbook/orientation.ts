// 기기 방향(나침반·기울기)으로 "어느 방향에 무엇이 보이는지" 계산한다.
// 지구 좌표: x = 동, y = 북, z = 위. 기기 좌표: x = 화면 오른쪽, y = 화면 위, z = 화면 밖(사용자 쪽).
// 뒷면 카메라는 기기 -z 방향을 본다.

export type Orientation = { alpha: number; beta: number; gamma: number };

/** 북쪽 기준 시계 방향 각도(yaw)와 수평선 기준 위아래 각도(pitch), 단위는 도 */
export type Direction = { yaw: number; pitch: number };

/** 3×3 회전 행렬(행 우선). 기기 좌표 → 지구 좌표 */
export type Rotation = readonly number[];

const toRad = Math.PI / 180;
const toDeg = 180 / Math.PI;

/** W3C 규격 R = Rz(alpha) · Rx(beta) · Ry(gamma), 화면이 돌아간 만큼(screenAngle) 되돌린다 */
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

/** 세워 든 폰이 yaw 방향, pitch 각도를 보도록 하는 방향 값 (센서가 없는 PC에서 끌어서 둘러볼 때 사용) */
export function orientationLookingAt({ yaw, pitch }: Direction): Orientation {
  return { alpha: (360 - yaw) % 360, beta: 90 + pitch, gamma: 0 };
}

export function directionVector({ yaw, pitch }: Direction) {
  const y = yaw * toRad, p = pitch * toRad;
  return [Math.cos(p) * Math.sin(y), Math.cos(p) * Math.cos(y), Math.sin(p)];
}

export type Viewport = { width: number; height: number; verticalFov: number };

/** 지구 좌표의 점(사용자 눈 = 원점, 단위 m)을 화면 좌표로 바꾼다. depth는 카메라 앞쪽 거리. 카메라 뒤쪽이면 null */
export function projectPoint(rotation: Rotation, point: readonly number[], view: Viewport) {
  // 지구 → 기기: 회전 행렬의 전치(R^T)를 곱한다
  const x = rotation[0] * point[0] + rotation[3] * point[1] + rotation[6] * point[2];
  const y = rotation[1] * point[0] + rotation[4] * point[1] + rotation[7] * point[2];
  const z = rotation[2] * point[0] + rotation[5] * point[1] + rotation[8] * point[2];
  const depth = -z;
  if (depth < 0.05 * Math.hypot(x, y, z)) return null;
  const focal = view.height / 2 / Math.tan(view.verticalFov * toRad / 2);
  return { x: view.width / 2 + focal * x / depth, y: view.height / 2 - focal * y / depth, depth };
}

/** 방향을 화면 좌표로 바꾼다. 카메라 뒤쪽이면 null */
export function projectDirection(rotation: Rotation, direction: Direction, view: Viewport) {
  return projectPoint(rotation, directionVector(direction), view);
}

/** 카메라가 보고 있는 수평 방향(yaw, 도) */
export function cameraYaw(rotation: Rotation) {
  // 카메라 방향 = 기기 -z 축을 지구 좌표로 옮긴 것
  return (Math.atan2(-rotation[2], -rotation[5]) * toDeg + 360) % 360;
}

/** 화면의 한 점이 가리키는 방향 (projectDirection의 반대) */
export function directionAtPoint(rotation: Rotation, point: { x: number; y: number }, view: Viewport): Direction {
  const focal = view.height / 2 / Math.tan(view.verticalFov * toRad / 2);
  const v = [(point.x - view.width / 2) / focal, -(point.y - view.height / 2) / focal, -1];
  const e = [0, 1, 2].map(row => rotation[row * 3] * v[0] + rotation[row * 3 + 1] * v[1] + rotation[row * 3 + 2] * v[2]);
  const length = Math.hypot(e[0], e[1], e[2]);
  const yaw = (Math.atan2(e[0], e[1]) * toDeg + 360) % 360;
  const pitch = Math.asin(e[2] / length) * toDeg;
  return { yaw, pitch };
}

/** 각도 차이를 -180~180으로 */
function angleDelta(from: number, to: number) {
  return ((to - from + 540) % 360) - 180;
}

type OrientationEventWithCompass = DeviceOrientationEvent & { webkitCompassHeading?: number };

export type OrientationReading = { orientation: Orientation; absolute: boolean };

/**
 * 기기 방향을 계속 받아 콜백으로 넘긴다. 반환값은 구독 해제 함수.
 * - compass: false(기본): 시작 방향 기준의 자이로 값만 쓴다. 흔들림이 적어 "정면 맞추기" 방식에 맞다
 * - compass: true: 북쪽 기준으로 맞춘다. Android는 deviceorientationabsolute,
 *   iPhone은 webkitCompassHeading(나침반)과의 차이를 부드럽게 보정해 더한다
 */
export function subscribeOrientation(onReading: (reading: OrientationReading) => void, { compass = false } = {}) {
  let compassOffset: number | null = null;
  let gotAbsoluteEvent = false;

  const handleAbsolute = (event: DeviceOrientationEvent) => {
    if (event.alpha === null) return;
    gotAbsoluteEvent = true;
    onReading({ orientation: { alpha: event.alpha, beta: event.beta ?? 0, gamma: event.gamma ?? 0 }, absolute: true });
  };

  const handleRelative = (event: OrientationEventWithCompass) => {
    if (gotAbsoluteEvent || event.alpha === null) return;
    const heading = event.webkitCompassHeading;
    if (compass && typeof heading === 'number' && heading >= 0) {
      const target = angleDelta(event.alpha, 360 - heading);
      // 나침반 값은 흔들리므로 조금씩만 따라간다
      compassOffset = compassOffset === null ? target : compassOffset + angleDelta(compassOffset, target) * 0.05;
    }
    const alpha = (event.alpha + (compassOffset ?? 0) + 360) % 360;
    onReading({
      orientation: { alpha, beta: event.beta ?? 0, gamma: event.gamma ?? 0 },
      absolute: compassOffset !== null || event.absolute,
    });
  };

  if (compass) window.addEventListener('deviceorientationabsolute', handleAbsolute as EventListener);
  window.addEventListener('deviceorientation', handleRelative as EventListener);
  return () => {
    if (compass) window.removeEventListener('deviceorientationabsolute', handleAbsolute as EventListener);
    window.removeEventListener('deviceorientation', handleRelative as EventListener);
  };
}

type PermissionRequester = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** iPhone은 사용자 터치 안에서 권한을 받아야 한다. 터치 핸들러에서 await 전에 먼저 부른다 */
export function requestOrientationPermission(): Promise<'granted' | 'denied'> {
  const request = (globalThis.DeviceOrientationEvent as unknown as PermissionRequester | undefined)?.requestPermission;
  if (typeof request !== 'function') return Promise.resolve('granted');
  return request.call(globalThis.DeviceOrientationEvent).catch(() => 'denied' as const);
}

export function currentScreenAngle() {
  return screen.orientation?.angle ?? 0;
}
