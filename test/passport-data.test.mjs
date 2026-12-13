import assert from 'node:assert/strict';
import test from 'node:test';
import { pageCount, parseMockLocation, parsePassportStamps, withPassportStamp } from '../features/collection/passport/passport-data.ts';

const stamp = (regionId) => ({ regionId, regionName: regionId, collectedAt: '2026-03-07T10:00:00.000Z' });

test('지역마다 도장은 하나만 찍힌다', () => {
  const one = withPassportStamp([], stamp('a'));
  assert.equal(one.length, 1);
  assert.equal(withPassportStamp(one, { ...stamp('a'), collectedAt: '2026-04-01T00:00:00.000Z' }), one);
  assert.equal(withPassportStamp(one, stamp('b')).length, 2);
});

test('저장된 값이 깨져 있으면 버린다', () => {
  assert.deepEqual(parsePassportStamps(null), []);
  assert.deepEqual(parsePassportStamps('깨진 값'), []);
  assert.deepEqual(parsePassportStamps(JSON.stringify([stamp('a'), { regionId: 1 }, null])), [stamp('a')]);
});

test('속지는 3개씩, 최소 2쪽', () => {
  assert.equal(pageCount(0), 2);
  assert.equal(pageCount(6), 2);
  assert.equal(pageCount(7), 3);
});

test('개발용 가짜 위치를 읽는다', () => {
  assert.deepEqual(parseMockLocation('38.11,127.99'), { lat: 38.11, lng: 127.99, accuracy: 10 });
  assert.deepEqual(parseMockLocation('38.11,127.99,800'), { lat: 38.11, lng: 127.99, accuracy: 800 });
  assert.equal(parseMockLocation('abc'), null);
  assert.equal(parseMockLocation(undefined), null);
});
