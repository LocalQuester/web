// 디지털 주민증 데이터와 목록 계산. 저장·화면과 떨어진 순수 함수만 둔다.
import type { Stamp } from '../stamps/stamp-data';
import type { CourseRegion } from './regions';

/** 발급받은 주민증 한 장. 지역마다 한 장만 있다 */
export type ResidentCard = {
  regionId: string;
  /** 발급일 (YYYY-MM-DD) */
  issuedAt: string;
};

/** 원판 한 칸: 코스 지역 + (받았으면) 주민증 */
export type ResidentCardEntry = {
  region: CourseRegion;
  card: ResidentCard | null;
};

/** 주민증에 찍는 날짜: 2026-01-03 → 2026.01.03 */
export function formatCardDate(date: string) {
  return date.split('-').join('.');
}

/** 오늘 날짜 (YYYY-MM-DD, 기기 시간대 기준) */
export function todayString(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** 저장된 글자를 주민증 목록으로. 모양이 이상하거나 같은 지역이 겹치면 버린다 */
export function parseResidentCards(raw: string | null): ResidentCard[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((item): item is ResidentCard => Boolean(item) && typeof item.regionId === 'string' && typeof item.issuedAt === 'string')
      .map(({ regionId, issuedAt }) => ({ regionId, issuedAt }))
      .reduce<ResidentCard[]>((cards, card) => withResidentCard(cards, card), []);
  } catch {
    return [];
  }
}

/** 이미 받은 지역이면 그대로, 아니면 끝에 추가 */
export function withResidentCard(cards: readonly ResidentCard[], card: ResidentCard): ResidentCard[] {
  if (cards.some(item => item.regionId === card.regionId)) return [...cards];
  return [...cards, card];
}

/** 코스 지역 순서대로 원판 칸을 만든다. 목록에 없는 지역의 주민증은 보이지 않는다 */
export function residentCardEntries(regions: readonly CourseRegion[], cards: readonly ResidentCard[]): ResidentCardEntry[] {
  return regions.map(region => ({ region, card: cards.find(card => card.regionId === region.id) ?? null }));
}

/** 받은 주민증 개수 (원판에 보이는 것만) */
export function issuedCount(entries: readonly ResidentCardEntry[]) {
  return entries.filter(entry => entry.card).length;
}

/** 처음 가운데에 둘 칸: 원하는 지역 → 가장 최근에 받은 주민증 → 첫 칸 */
export function initialEntryIndex(entries: readonly ResidentCardEntry[], preferredRegionId: string | null) {
  const preferred = entries.findIndex(entry => entry.region.id === preferredRegionId);
  if (preferred >= 0) return preferred;
  let latest = -1;
  entries.forEach((entry, index) => {
    if (entry.card && (latest < 0 || entry.card.issuedAt >= entries[latest].card!.issuedAt)) latest = index;
  });
  return Math.max(0, latest);
}

/** 최근 방문일: 그 지역에서 받은 스탬프 중 가장 늦은 날, 없으면 발급일 */
export function lastVisitDate(regionName: string, stamps: readonly Stamp[], issuedAt: string) {
  return stamps
    .filter(stamp => stamp.region === regionName)
    .reduce((latest, stamp) => (stamp.date > latest ? stamp.date : latest), issuedAt);
}
