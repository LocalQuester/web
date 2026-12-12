import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PX_PER_STEP, WHEEL_STEP_DEG, angleToOffset, dragPosition, itemLayout, nearestIndex, offsetToAngle, opacityAt,
  relativeOffset, scaleAt, snapAngle, snapTarget, stepTarget, targetForIndex, wrapIndex,
} from '../features/collection/resident-card/resident-card-wheel.ts';

test('칸 번호는 목록 끝에서 처음으로 이어진다', () => {
  assert.equal(wrapIndex(5, 5), 0);
  assert.equal(wrapIndex(-1, 5), 4);
  assert.equal(wrapIndex(-6, 5), 4);
  assert.equal(wrapIndex(12, 5), 2);
  assert.equal(wrapIndex(3, 0), 0);
});

test('가운데 칸은 지금 위치에서 가장 가까운 칸이다', () => {
  assert.equal(nearestIndex(2.4, 5), 2);
  assert.equal(nearestIndex(2.6, 5), 3);
  assert.equal(nearestIndex(4.7, 5), 0);
  assert.equal(nearestIndex(-0.7, 5), 4);
});

test('칸 거리는 원을 따라 더 가까운 쪽으로 잰다', () => {
  assert.equal(relativeOffset(1, 0, 5), 1);
  assert.equal(relativeOffset(4, 0, 5), -1);
  assert.equal(relativeOffset(0, 4, 5), 1);
  assert.equal(relativeOffset(3, 0, 5), -2);
  assert.ok(Math.abs(relativeOffset(2, 1.5, 5) - 0.5) < 1e-9);
  // 위치가 몇 바퀴 돌아도 같다
  assert.equal(relativeOffset(1, 10, 5), 1);
  assert.equal(relativeOffset(1, -10, 5), 1);
});

test('각도와 칸 거리는 서로 바꿀 수 있고, 각도는 가장 가까운 칸에 맞춘다', () => {
  assert.equal(offsetToAngle(2), WHEEL_STEP_DEG * 2);
  assert.equal(angleToOffset(WHEEL_STEP_DEG * -1), -1);
  assert.equal(snapAngle(WHEEL_STEP_DEG * 0.4), 0);
  assert.equal(snapAngle(WHEEL_STEP_DEG * 1.6), WHEEL_STEP_DEG * 2);
  assert.equal(snapAngle(-WHEEL_STEP_DEG * 0.6), -WHEEL_STEP_DEG);
});

test('왼쪽으로 끌면 다음 칸이 가운데로 온다', () => {
  assert.equal(dragPosition(2, -PX_PER_STEP), 3);
  assert.equal(dragPosition(2, PX_PER_STEP * 2), 0);
});

test('손을 떼면 관성만큼 더 가서 가장 가까운 칸에 멈춘다', () => {
  assert.equal(snapTarget(2.3), 2);
  assert.equal(snapTarget(2.3, 0.004), 3);
  assert.equal(snapTarget(2.3, -0.004), 1);
  // 아주 세게 튕겨도 세 칸까지만
  assert.equal(snapTarget(0, 10), 3);
  assert.equal(snapTarget(0, -10), -3);
});

test('누른 칸과 키보드 이동은 짧은 쪽으로 도는 목표 위치를 만든다', () => {
  assert.equal(targetForIndex(4, 0, 5), -1);
  assert.equal(targetForIndex(1, 5, 5), 6);
  assert.equal(targetForIndex(2, 2.2, 5), 2);
  assert.equal(stepTarget(2.2, 1), 3);
  assert.equal(stepTarget(0, -1), -1);
});

test('가운데에서 멀어질수록 작고 흐려진다 (Figma 100 / 72 / 56)', () => {
  assert.equal(scaleAt(0), 1);
  assert.ok(Math.abs(scaleAt(1) - 0.72) < 1e-9);
  assert.ok(Math.abs(scaleAt(-2) - 0.56) < 1e-9);
  assert.equal(opacityAt(0), 1);
  assert.ok(Math.abs(opacityAt(1) - 0.72) < 1e-9);
  assert.ok(Math.abs(opacityAt(2) - 0.4) < 1e-9);
  assert.equal(opacityAt(3), 0);
});

test('원판은 원호 위에 좌우 대칭으로 놓이고 먼 칸은 감춘다', () => {
  const center = itemLayout(0);
  assert.equal(center.x, 201);
  assert.equal(center.y, 62);
  assert.equal(center.hidden, false);
  const right = itemLayout(1);
  const left = itemLayout(-1);
  assert.ok(Math.abs(right.x - 201 - (201 - left.x)) < 1e-9);
  assert.ok(Math.abs(right.y - left.y) < 1e-9);
  assert.ok(right.y > center.y);
  assert.equal(right.labelRotate, -left.labelRotate);
  assert.equal(itemLayout(3).hidden, true);
});

test('92칸이어도 끝과 처음이 이어지고, 가운데 근처 5칸만 보인다', () => {
  assert.equal(relativeOffset(0, 91, 92), 1);
  assert.equal(targetForIndex(91, 0, 92), -1);
  const visible = Array.from({ length: 92 }, (_, i) => i).filter(i => !itemLayout(relativeOffset(i, 0, 92)).hidden);
  assert.deepEqual(visible, [0, 1, 2, 90, 91]);
});
