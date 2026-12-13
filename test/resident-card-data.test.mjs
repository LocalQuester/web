import assert from 'node:assert/strict';
import test from 'node:test';
import { STAMP_GOAL, isResidentCardUnlocked } from '../features/collection/stamps/stamp-data.ts';
import {
  formatCardDate, initialEntryIndex, issuedCount, lastVisitDate, parseResidentCards, residentCardEntries, todayString, withResidentCard,
} from '../features/collection/resident-card/resident-card-data.ts';
import { getCourseRegions, getCurrentCourseRegionId, stampRegionName } from '../features/collection/resident-card/regions.ts';

const regions = [
  { id: 'a', province: '전남', name: '영암군' },
  { id: 'b', province: '경남', name: '하동군' },
  { id: 'c', province: '강원', name: '양구군' },
];

test('스탬프 10개를 모아야 디지털 주민증이 열린다', () => {
  assert.equal(STAMP_GOAL, 10);
  assert.equal(isResidentCardUnlocked(0), false);
  assert.equal(isResidentCardUnlocked(9), false);
  assert.equal(isResidentCardUnlocked(10), true);
});

test('주민증 날짜는 점으로 나눠 표시한다', () => {
  assert.equal(formatCardDate('2026-01-03'), '2026.01.03');
  assert.equal(todayString(new Date(2026, 0, 3)), '2026-01-03');
});

test('저장된 주민증이 이상하거나 같은 지역이 겹치면 버린다', () => {
  assert.deepEqual(parseResidentCards(null), []);
  assert.deepEqual(parseResidentCards('깨진 값'), []);
  assert.deepEqual(parseResidentCards(JSON.stringify([
    { regionId: 'a', issuedAt: '2026-01-03', extra: true },
    { regionId: 'a', issuedAt: '2026-02-01' },
    { regionId: 1 },
  ])), [{ regionId: 'a', issuedAt: '2026-01-03' }]);
});

test('같은 지역 주민증은 한 장만 받는다', () => {
  const one = withResidentCard([], { regionId: 'a', issuedAt: '2026-01-03' });
  assert.equal(withResidentCard(one, { regionId: 'a', issuedAt: '2026-02-01' }).length, 1);
  assert.equal(withResidentCard(one, { regionId: 'b', issuedAt: '2026-02-01' }).length, 2);
});

test('원판 칸은 코스 지역 순서를 따르고, 받은 주민증만 개수에 센다', () => {
  const entries = residentCardEntries(regions, [{ regionId: 'c', issuedAt: '2026-01-03' }, { regionId: 'zzz', issuedAt: '2026-01-01' }]);
  assert.deepEqual(entries.map(entry => entry.region.id), ['a', 'b', 'c']);
  assert.equal(entries[2].card?.issuedAt, '2026-01-03');
  assert.equal(entries[0].card, null);
  assert.equal(issuedCount(entries), 1);
});

test('처음에는 고른 지역, 없으면 가장 최근에 받은 주민증을 가운데에 둔다', () => {
  const entries = residentCardEntries(regions, [{ regionId: 'a', issuedAt: '2026-03-01' }, { regionId: 'b', issuedAt: '2026-01-03' }]);
  assert.equal(initialEntryIndex(entries, 'c'), 2);
  assert.equal(initialEntryIndex(entries, null), 0);
  assert.equal(initialEntryIndex(entries, '없는 지역'), 0);
  assert.equal(initialEntryIndex(residentCardEntries(regions, []), null), 0);
});

test('최근 방문일은 그 지역 스탬프 중 가장 늦은 날, 없으면 발급일이다', () => {
  const stamps = [
    { id: '1', region: '양구군', date: '2026-03-07' },
    { id: '2', region: '양구군', date: '2026-02-01' },
    { id: '3', region: '하동군', date: '2026-04-01' },
  ];
  assert.equal(lastVisitDate('양구군', stamps, '2026-01-03'), '2026-03-07');
  assert.equal(lastVisitDate('영암군', stamps, '2026-01-03'), '2026-01-03');
});

test('코스 지역은 인구감소지역 92곳이고, 개발 중에는 테스트 지역(성북구)이 지금 코스 지역이다', () => {
  const list = getCourseRegions().filter(region => !region.id.startsWith('dev-'));
  assert.equal(new Set(list.map(region => region.id)).size, 92);
  assert.equal(getCourseRegions().find(region => region.id === getCurrentCourseRegionId())?.name, '성북구 (테스트)');
  assert.ok(list.some(region => region.name === '강원 고성군') && list.some(region => region.name === '경남 고성군'));
});

test('스탬프 지역 이름은 겹치는 이름만 시·도를 붙인다', () => {
  assert.equal(stampRegionName('dev-11080'), '성북구');
  assert.equal(stampRegionName('32400'), '강원 고성군');
  assert.equal(stampRegionName('32380'), '양구군');
  assert.equal(stampRegionName('없는-id'), undefined);
});
