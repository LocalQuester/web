import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_RECEIPT_SIDE, fitWithin } from '../features/collection/receipt/receipt-image.ts';

test('큰 영수증 사진은 비율을 유지하며 긴 변을 최대 크기로 줄인다', () => {
  assert.deepEqual(fitWithin(4000, 3000), { width: MAX_RECEIPT_SIDE, height: 1800 });
  assert.deepEqual(fitWithin(3024, 4032), { width: 1800, height: MAX_RECEIPT_SIDE });
});

test('작은 사진은 키우지 않는다', () => {
  assert.deepEqual(fitWithin(1280, 720), { width: 1280, height: 720 });
});
