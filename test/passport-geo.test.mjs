import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_ACCURACY_M, distanceToBoundaryMeters, formatDistance, judgeLocation, pointInGeometry } from '../features/collection/passport/passport-geo.ts';
import { readFileSync } from 'node:fs';
import { DECLINE_REGIONS } from '../features/collection/passport/decline-regions.ts';
import { DEV_TEST_REGIONS } from '../features/collection/passport/dev-test-region.ts';

const boundaries = JSON.parse(readFileSync(new URL('../public/passport/decline-boundaries.json', import.meta.url), 'utf8'));
const REGIONS = DECLINE_REGIONS.map((region) => ({ ...region, geometry: boundaries[region.id] }));
const YANGGU = '32380';
const WANDO = '36460';

const at = (lat, lng, accuracy = 10) => ({ lat, lng, accuracy });

const square = (x, y, size) => [[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]];
const box = {
  id: 'box',
  geometry: { type: 'Polygon', coordinates: [square(127, 36, 0.1), square(127.04, 36.04, 0.02)] },
};

test('인구감소지역 92곳, id는 겹치지 않고 모두 경계가 있다', () => {
  assert.equal(new Set(DECLINE_REGIONS.map((region) => region.id)).size, 92);
  assert.equal(Object.keys(boundaries).length, 92);
  for (const region of REGIONS) assert.ok(region.geometry?.coordinates.length, region.name);
});

test('개발용 테스트 지역 성북구는 개발에서만 켜진다', () => {
  assert.equal(DEV_TEST_REGIONS.length, 2);
  assert.ok(DEV_TEST_REGIONS[0].name.includes('테스트'));
  assert.equal(judgeLocation(at(37.5894, 127.0167), [...REGIONS, ...DEV_TEST_REGIONS], []).region?.id, DEV_TEST_REGIONS[0].id);
  assert.equal(judgeLocation(at(37.6542, 127.0568), REGIONS, []).kind, 'outside');
});

test('경계 안이면 도장을 받는다', () => {
  const verdict = judgeLocation(at(38.1059, 127.9897), REGIONS, []);
  assert.equal(verdict.kind, 'success');
  assert.equal(verdict.region.id, YANGGU);
});

test('섬이 여러 개인 지역(MultiPolygon)은 어느 섬에서든 받는다', () => {
  const wando = REGIONS.find((r) => r.id === WANDO);
  assert.equal(wando.geometry.type, 'MultiPolygon');
  for (const [lat, lng] of [[34.311, 126.755], [34.18, 126.88], [34.155, 126.555]]) {
    assert.equal(judgeLocation(at(lat, lng), REGIONS, []).region?.id, WANDO);
  }
  assert.equal(judgeLocation(at(34.24, 126.83), REGIONS, []).kind, 'outside');
});

test('밖이면 가장 가까운 지역과 경계까지 거리를 알려 준다', () => {
  const verdict = judgeLocation(at(37.5665, 126.978), REGIONS, []);
  assert.equal(verdict.kind, 'outside');
  assert.equal(verdict.nearest.name, '동두천시');
  assert.ok(verdict.distanceM > 30_000 && verdict.distanceM < 40_000);
});

test('경계 바로 안쪽은 안, 바로 바깥은 밖이고 거리는 경계까지', () => {
  assert.equal(judgeLocation(at(36.05, 127.0005), [box], []).kind, 'success');
  const outside = judgeLocation(at(36.05, 126.999), [box], []);
  assert.equal(outside.kind, 'outside');
  assert.ok(Math.abs(outside.distanceM - 90) < 2, `${outside.distanceM}`);
});

test('구멍 안은 지역 밖으로 본다', () => {
  assert.equal(pointInGeometry(127.05, 36.05, box.geometry), false);
  assert.equal(pointInGeometry(127.03, 36.05, box.geometry), true);
  assert.ok(distanceToBoundaryMeters(127.05, 36.05, box.geometry) < 1000);
});

test(`오차가 ${MAX_ACCURACY_M}m보다 크면 판정하지 않는다`, () => {
  assert.equal(judgeLocation(at(38.1059, 127.9897, MAX_ACCURACY_M), REGIONS, []).kind, 'success');
  assert.equal(judgeLocation(at(38.1059, 127.9897, MAX_ACCURACY_M + 1), REGIONS, []).kind, 'inaccurate');
  assert.equal(judgeLocation(at(38.1059, 127.9897, Number.NaN), REGIONS, []).kind, 'inaccurate');
});

test('이미 받은 지역은 다시 찍히지 않는다', () => {
  assert.equal(judgeLocation(at(38.1059, 127.9897), REGIONS, [YANGGU]).kind, 'already');
});

test('거리는 1km 미만은 m, 이상은 km로 보여 준다', () => {
  assert.equal(formatDistance(94), '90m');
  assert.equal(formatDistance(4058), '4.1km');
});
