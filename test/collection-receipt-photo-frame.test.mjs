import assert from 'node:assert/strict';
import test from 'node:test';
import { clampFrame, photoRect, relativeAspect } from '../features/collection/receipt/photo-frame.ts';

test('기본 배치는 칸을 꽉 채우고 가운데에 놓인다 (cover)', () => {
  assert.deepEqual(photoRect({ scale: 1, x: 0, y: 0 }, 2), { left: -0.5, top: 0, w: 2, h: 1 });
  assert.deepEqual(photoRect({ scale: 1, x: 0, y: 0 }, 0.5), { left: 0, top: -0.5, w: 1, h: 2 });
});

test('크기는 1~4배, 위치는 빈틈이 생기지 않는 만큼만', () => {
  assert.deepEqual(clampFrame({ scale: 0.3, x: 1, y: 1 }, 2), { scale: 1, x: 0.5, y: 0 });
  assert.deepEqual(clampFrame({ scale: 9, x: -9, y: 9 }, 1), { scale: 4, x: -1.5, y: 1.5 });
  assert.deepEqual(clampFrame({ scale: 2, x: 0.2, y: -0.1 }, 1), { scale: 2, x: 0.2, y: -0.1 });
});

test('고친 배치에서 사진은 늘 칸을 덮는다', () => {
  for (const aspect of [0.4, 1, 1.7]) {
    const { left, top, w, h } = photoRect(clampFrame({ scale: 1.3, x: 5, y: -5 }, aspect), aspect);
    assert.ok(left <= 1e-9 && top <= 1e-9 && left + w >= 1 - 1e-9 && top + h >= 1 - 1e-9);
  }
});

test('aspect는 사진 비율 ÷ 칸 비율 (기본은 영수증 4:3 칸)', () => {
  assert.equal(relativeAspect(800, 600), 1);
  assert.equal(relativeAspect(400, 500, 0.8), 1);
  assert.equal(relativeAspect(1600, 900, 0.5), 3.5555555555555554);
});
