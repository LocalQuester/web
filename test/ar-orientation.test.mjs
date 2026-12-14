import assert from 'node:assert/strict';
import { test } from 'node:test';
import { directionAtPoint, orientationLookingAt, projectDirection, rotationFromOrientation } from '../features/ar/guestbook/orientation.ts';

const view = { width: 354, height: 676, verticalFov: 63 };
const near = (actual, expected, tolerance = 0.01) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≈ ${expected}`);

test('북쪽을 보고 세운 폰에서는 북쪽 수평선 방향이 화면 가운데에 보인다', () => {
  const rotation = rotationFromOrientation({ alpha: 0, beta: 90, gamma: 0 });
  const point = projectDirection(rotation, { yaw: 0, pitch: 0 }, view);
  near(point.x, view.width / 2);
  near(point.y, view.height / 2);
});

test('동쪽을 볼 때 조금 왼쪽(북쪽 방향)의 메시지는 화면 왼쪽, 위쪽 메시지는 화면 위에 보인다', () => {
  const rotation = rotationFromOrientation(orientationLookingAt({ yaw: 90, pitch: 0 }));
  near(projectDirection(rotation, { yaw: 90, pitch: 0 }, view).x, view.width / 2);
  assert.ok(projectDirection(rotation, { yaw: 80, pitch: 0 }, view).x < view.width / 2);
  assert.ok(projectDirection(rotation, { yaw: 90, pitch: 10 }, view).y < view.height / 2);
});

test('카메라 뒤쪽 메시지는 보이지 않는다', () => {
  const rotation = rotationFromOrientation(orientationLookingAt({ yaw: 0, pitch: 0 }));
  assert.equal(projectDirection(rotation, { yaw: 180, pitch: 0 }, view), null);
});

test('화면 점 → 방향 → 화면 점으로 되돌리면 같은 위치가 나온다 (탭한 곳에 메시지 등록)', () => {
  const rotation = rotationFromOrientation({ alpha: 37, beta: 72, gamma: -12 }, 0);
  const tapped = { x: 80, y: 210 };
  const direction = directionAtPoint(rotation, tapped, view);
  const point = projectDirection(rotation, direction, view);
  near(point.x, tapped.x);
  near(point.y, tapped.y);
});

test('화면이 가로로 돌아가도 같은 방향을 보면 같은 메시지가 가운데에 보인다', () => {
  // 폰을 왼쪽으로 눕히면(screen 90°) 센서 gamma가 바뀌지만 화면 기준 방향은 보정된다
  const rotation = rotationFromOrientation({ alpha: 0, beta: 0, gamma: -90 }, 90);
  const direction = directionAtPoint(rotation, { x: view.width / 2, y: view.height / 2 }, view);
  near(direction.pitch, 0, 0.5);
});

test('정면을 맞추면 그 순간 카메라가 보던 방향 앞쪽에 메시지 구름 중심이 생긴다', async () => {
  const { makeCloudFrame, cloudPoint, CLOUD_DISTANCE } = await import('../features/ar/guestbook/cloud.ts');
  const { cameraYaw, projectPoint } = await import('../features/ar/guestbook/orientation.ts');
  const rotation = rotationFromOrientation({ alpha: 123, beta: 85, gamma: 0 });
  const frame = makeCloudFrame(cameraYaw(rotation));
  const center = projectPoint(rotation, frame.center, view);
  near(center.x, view.width / 2, 0.5);
  near(center.depth, CLOUD_DISTANCE * Math.cos(5 * Math.PI / 180), 0.01);
  // 중심 앞쪽(사용자 쪽, angle 0) 메시지는 뒤쪽(angle 180) 메시지보다 가깝다
  const front = projectPoint(rotation, cloudPoint({ angle: 0, radius: 1, height: 0 }, frame), view);
  const back = projectPoint(rotation, cloudPoint({ angle: 180, radius: 1, height: 0 }, frame), view);
  assert.ok(front.depth < back.depth);
});

test('구름이 돌면 메시지 위치가 바뀌고, 한 바퀴 돌면 제자리로 온다', async () => {
  const { makeCloudFrame, cloudPoint, CLOUD_PERIOD_SECONDS } = await import('../features/ar/guestbook/cloud.ts');
  const frame = makeCloudFrame(0);
  const position = { angle: 30, radius: 1.2, height: 0.5 };
  const start = cloudPoint(position, frame, 0);
  const quarter = cloudPoint(position, frame, CLOUD_PERIOD_SECONDS / 4);
  const full = cloudPoint(position, frame, CLOUD_PERIOD_SECONDS);
  assert.ok(Math.hypot(start[0] - quarter[0], start[1] - quarter[1]) > 1);
  start.forEach((value, i) => near(full[i], value, 1e-9));
  near(quarter[2], 0.5, 1e-9);
});

test('가까울수록 크고 선명하게, 멀수록 작고 흐리게 보인다', async () => {
  const { depthStyle } = await import('../features/ar/guestbook/cloud.ts');
  const nearStyle = depthStyle(2), farStyle = depthStyle(5);
  assert.ok(nearStyle.scale > farStyle.scale);
  assert.ok(nearStyle.opacity >= farStyle.opacity);
});

test('탭한 화면 위치에 메시지를 놓으면 그 시점의 구름에서 정확히 그 자리에 보인다', async () => {
  const { makeCloudFrame, cloudPoint, cloudPositionAt } = await import('../features/ar/guestbook/cloud.ts');
  const { cameraYaw, projectPoint, directionAtPoint, directionVector } = await import('../features/ar/guestbook/orientation.ts');
  const rotation = rotationFromOrientation({ alpha: 40, beta: 90, gamma: 0 });
  const frame = makeCloudFrame(cameraYaw(rotation));
  for (const tap of [{ x: 120, y: 300 }, { x: view.width / 2, y: view.height / 2 }, { x: 330, y: 500 }]) {
    const position = cloudPositionAt(directionVector(directionAtPoint(rotation, tap, view)), frame, 17);
    assert.ok(position);
    const shown = projectPoint(rotation, cloudPoint(position, frame, 17), view);
    near(shown.x, tap.x, 0.5);
    near(shown.y, tap.y, 0.5);
  }
  // 뒤쪽을 탭하면 놓을 수 없다
  assert.equal(cloudPositionAt([-frame.forward[0], -frame.forward[1], 0], frame), null);
});

test('30자를 넘는 메시지만 잘라서 더보기를 붙인다', async () => {
  const { previewText } = await import('../features/ar/guestbook/guestbook-data.ts');
  assert.deepEqual(previewText('짧은 글'), { text: '짧은 글', truncated: false });
  const long = previewText('가'.repeat(31));
  assert.equal(long.truncated, true);
  assert.equal(Array.from(long.text).length, 30);
});

test('말풍선이 절반 넘게 겹치면 위아래로 밀어내고, 고정된 내 말풍선은 움직이지 않는다', async () => {
  const { declutter, overlapRatio, MAX_OVERLAP } = await import('../features/ar/guestbook/declutter.ts');
  const boxes = [
    { id: 'near', x: 100, y: 200, width: 120, height: 34, depth: 4 },
    { id: 'far', x: 110, y: 205, width: 120, height: 34, depth: 7 },
    { id: 'mine', x: 105, y: 210, width: 100, height: 34, depth: 6, pinned: true },
  ];
  const offsets = declutter(boxes);
  assert.equal(offsets.get('mine'), 0);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const ratio = overlapRatio(boxes[i], boxes[j], offsets.get(boxes[i].id), offsets.get(boxes[j].id));
      assert.ok(ratio <= MAX_OVERLAP + 0.02, `${boxes[i].id}-${boxes[j].id}: ${ratio}`);
    }
  }
  // 안 겹치는 말풍선은 그대로
  assert.equal(declutter([{ id: 'a', x: 0, y: 0, width: 50, height: 20, depth: 5 }, { id: 'b', x: 200, y: 0, width: 50, height: 20, depth: 5 }]).get('a'), 0);
});
