import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GYRO_EYE_HEIGHT, GYRO_MAX_DISTANCE, gyroCameraMatrix, gyroFloorHit, identity, multiply, perspective } from '../features/ar/camera/math.ts';

const close = (actual, expected, epsilon = 1e-5) => assert.ok(Math.abs(actual - expected) < epsilon, `${actual} ≈ ${expected}`);
const translation = (x, y, z) => Object.assign(identity(), { 12: x, 13: y, 14: z });

test('열 우선 행렬 곱은 오른쪽 행렬을 먼저 적용한다', () => {
  assert.deepEqual([...multiply(identity(), translation(1, 2, 3))], [...translation(1, 2, 3)]);
  const scale = Object.assign(identity(), { 0: 2, 5: 2, 10: 2 });
  assert.deepEqual([...multiply(scale, translation(1, 2, 3)).slice(12, 15)], [2, 4, 6]);
  assert.deepEqual([...multiply(translation(1, 2, 3), scale).slice(12, 15)], [1, 2, 3]);
});

test('원근 행렬은 near 평면을 -1, far 평면을 1 깊이로 보낸다', () => {
  const p = perspective(Math.PI / 2, 1, 0.1, 50);
  const depth = (z) => (p[10] * z + p[14]) / (p[11] * z);
  close(depth(-0.1), -1);
  close(depth(-50), 1);
});

test('자이로 카메라 회전은 직교 행렬이고, 세운 휴대폰은 북쪽(-Z)을 본다', () => {
  for (const orientation of [{ alpha: 30, beta: 60, gamma: -20 }, { alpha: 200, beta: 10, gamma: 80 }]) {
    for (const angle of [0, 90]) {
      const m = gyroCameraMatrix(orientation, angle);
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
        const dot = m[a * 4] * m[b * 4] + m[a * 4 + 1] * m[b * 4 + 1] + m[a * 4 + 2] * m[b * 4 + 2];
        close(dot, a === b ? 1 : 0);
      }
    }
  }
  const upright = gyroCameraMatrix({ alpha: 0, beta: 90, gamma: 0 }, 0);
  close(-upright[8], 0);
  close(-upright[9], 0);
  close(-upright[10], -1);
});

test('자이로 바닥 hit: 아래를 보면 눈높이 아래 바닥, 수평이면 최대 거리의 절반에 놓는다', () => {
  const down20 = gyroFloorHit(gyroCameraMatrix({ alpha: 0, beta: 70, gamma: 0 }, 0), 0, 0, 0.46);
  close(down20[13], -GYRO_EYE_HEIGHT);
  close(down20[12], 0);
  close(down20[14], -GYRO_EYE_HEIGHT / Math.tan(20 * Math.PI / 180), 1e-4);

  const horizon = gyroFloorHit(gyroCameraMatrix({ alpha: 0, beta: 90, gamma: 0 }, 0), 0, 0, 0.46);
  close(horizon[14], -GYRO_MAX_DISTANCE / 2);
  close(horizon[13], -GYRO_EYE_HEIGHT);
});
