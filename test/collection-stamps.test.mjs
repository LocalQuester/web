import assert from 'node:assert/strict';
import test from 'node:test';
import { STAMP_GOAL, STAMP_SLOTS, formatStampDate, parseStamps, stampCountMessage, withStamp } from '../features/collection/stamps/stamp-data.ts';

test('스탬프 판은 목표 개수만큼 칸이 있다', () => {
  assert.equal(STAMP_SLOTS.length, STAMP_GOAL);
});

test('스탬프 날짜는 월.일로 짧게 표시한다', () => {
  assert.equal(formatStampDate('2026-05-01'), '05.01');
  assert.equal(formatStampDate('2026-12-07'), '12.07');
  assert.equal(formatStampDate('2026-12-25'), '12.25');
  assert.equal(formatStampDate('2026'), '2026');
});

test('모은 개수에 따라 안내 문구가 바뀐다', () => {
  assert.equal(stampCountMessage(0), '첫 스탬프를 모아 보세요!');
  assert.equal(stampCountMessage(6), '스탬프를 6개 모았어요!');
  assert.equal(stampCountMessage(STAMP_GOAL), '스탬프를 모두 모았어요!');
});

test('처음에는 스탬프가 0개이고, 저장된 값이 이상하면 버린다', () => {
  assert.deepEqual(parseStamps(null), []);
  assert.deepEqual(parseStamps('깨진 값'), []);
  assert.deepEqual(parseStamps(JSON.stringify([{ id: 'a', region: '목포시', date: '2026-12-07' }, { id: 1 }])), [{ id: 'a', region: '목포시', date: '2026-12-07' }]);
});

test('스캔에 성공하면 스탬프가 1개씩 늘고, 같은 스탬프는 두 번 찍히지 않는다', () => {
  const first = { id: 'a', region: '목포시', date: '2026-12-07' };
  const one = withStamp([], first);
  assert.equal(one.length, 1);
  assert.equal(withStamp(one, first).length, 1);
  assert.equal(withStamp(one, { id: 'b', region: '여수시', date: '2026-12-08' }).length, 2);
});

test('10개를 다 모으면 더 찍히지 않는다', () => {
  const full = Array.from({ length: STAMP_GOAL }, (_, i) => ({ id: `s${i}`, region: '목포시', date: '2026-12-07' }));
  assert.equal(withStamp(full, { id: 'extra', region: '목포시', date: '2026-12-07' }).length, STAMP_GOAL);
});

test('스탬프는 지역마다 10개까지 모은다', () => {
  const full = Array.from({ length: STAMP_GOAL }, (_, i) => ({ id: `s${i}`, region: '성북구', date: '2026-12-07' }));
  assert.equal(parseStamps(JSON.stringify(full.concat({ id: 'n', region: '노원구', date: '2026-12-07' }))).length, STAMP_GOAL + 1);
  assert.equal(withStamp(full, { id: 'n', region: '노원구', date: '2026-12-07' }).length, STAMP_GOAL + 1);
});
