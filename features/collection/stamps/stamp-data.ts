/** 지역 스탬프 한 개. 영수증 스캔에 성공하면 하나씩 생긴다 */
export type Stamp = {
  id: string;
  /** 스탬프를 받은 지역: 영수증 가게 주소의 시·군 (예: 목포시, 고성군). 비어 있으면 스탬프가 아니다 */
  region: string;
  /** 받은 날짜 (YYYY-MM-DD) */
  date: string;
};

/** 이만큼 모으면 디지털 주민증이 생긴다 */
export const STAMP_GOAL = 10;

/** 디지털 주민증을 받을 수 있는지: 스탬프를 STAMP_GOAL개 다 모아야 열린다 */
export function isResidentCardUnlocked(stampCount: number) {
  return stampCount >= STAMP_GOAL;
}

/**
 * 스탬프 판 위 칸 위치(px, Figma 스탬프 512:1246 기준 판 279 × 394, 칸 크기 70).
 * 길을 따라 1~3은 왼쪽→오른쪽, 4~5는 오른쪽→왼쪽, 6~8은 왼쪽→오른쪽, 9~10 순서
 */
export const STAMP_SLOTS = [
  { x: 1, y: 54 }, { x: 102, y: 54 }, { x: 203, y: 54 },
  { x: 154, y: 144 }, { x: 53, y: 144 },
  { x: 1, y: 234 }, { x: 102, y: 234 }, { x: 203, y: 234 },
  { x: 53, y: 324 }, { x: 154, y: 324 },
] as const;

/** 스탬프에 찍히는 날짜: 2026-05-01 → 5.01 */
export function formatStampDate(date: string) {
  const [, month, day] = date.split('-');
  return `${Number(month)}.${day}`;
}

/** 스탬프 판 위 안내 문구 */
export function stampCountMessage(count: number) {
  if (count <= 0) return '첫 스탬프를 모아 보세요!';
  if (count >= STAMP_GOAL) return '스탬프를 모두 모았어요!';
  return `스탬프를 ${count}개 모았어요!`;
}

/** 지역이 있는 올바른 스탬프인지 */
function isStamp(item: unknown): item is Stamp {
  if (!item || typeof item !== 'object') return false;
  const { id, region, date } = item as Partial<Stamp>;
  return typeof id === 'string' && typeof region === 'string' && region.trim() !== '' && typeof date === 'string';
}

/** 저장된 글자를 스탬프 목록으로. 모양이 이상하거나 지역이 빈 항목은 버리고 최대 STAMP_GOAL개까지 */
export function parseStamps(raw: string | null): Stamp[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter(isStamp)
      .map(({ id, region, date }) => ({ id, region, date }));
  } catch {
    return [];
  }
}

/** 이미 받은 스탬프면 그대로, 그 지역 칸이 다 찼거나 지역이 비어 있으면 그대로, 아니면 끝에 추가 */
export function withStamp(stamps: readonly Stamp[], stamp: Stamp): Stamp[] {
  if (stamps.filter(item => item.region === stamp.region).length >= STAMP_GOAL || !isStamp(stamp) || stamps.some(item => item.id === stamp.id)) return [...stamps];
  return [...stamps, stamp];
}
