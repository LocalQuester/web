import assert from 'node:assert/strict';
import test from 'node:test';
import { failureMessage, parseScanResult, waitingProgress } from '../features/collection/receipt/receipt-api.ts';

test('스캔 성공 응답에서 스탬프를 꺼낸다', () => {
  const result = parseScanResult({ ok: true, stamp: { id: 's1', region: '목포시', date: '2026-12-07' }, storeName: 'GS25' });
  assert.deepEqual(result, { ok: true, stamp: { id: 's1', region: '목포시', date: '2026-12-07' }, storeName: 'GS25' });
});

test('실패 이유가 있으면 그대로, 모양이 이상한 응답은 서버 문제로 본다', () => {
  assert.deepEqual(parseScanResult({ ok: false, reason: 'duplicate' }), { ok: false, reason: 'duplicate' });
  assert.deepEqual(parseScanResult({ ok: false, reason: '모르는 이유' }), { ok: false, reason: 'server' });
  assert.deepEqual(parseScanResult({ ok: true, stamp: { id: 1 } }), { ok: false, reason: 'server' });
  assert.deepEqual(parseScanResult(null), { ok: false, reason: 'server' });
});

test('실패 이유마다 안내 문구가 있다', () => {
  assert.match(failureMessage('out-of-region'), /여행지/);
  assert.match(failureMessage('duplicate'), /이미/);
});

test('기다리는 동안 진행률은 계속 오르지만 결과 전에는 90%를 넘지 않는다', () => {
  assert.equal(waitingProgress(0), 0);
  assert.ok(waitingProgress(1000) < waitingProgress(3000));
  assert.ok(waitingProgress(60_000) <= 90);
});
