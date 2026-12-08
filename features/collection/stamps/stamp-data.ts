/** 지역 스탬프 한 개. 영수증 스캔에 성공하면 하나씩 생긴다 */
export type Stamp = {
  id: string;
  /** 스탬프를 받은 지역 (예: 목포시) */
  region: string;
  /** 받은 날짜 (YYYY-MM-DD) */
  date: string;
};

/** 이만큼 모으면 디지털 주민증이 생긴다 */
export const STAMP_GOAL = 10;

/**
 * 스탬프 판 위 칸 위치(px, Figma 스탬프 판 305 × 433 기준, 칸 크기 70).
 * 길을 따라 1~3은 왼쪽→오른쪽, 4~5는 오른쪽→왼쪽, 6~8은 왼쪽→오른쪽, 9~10 순서
 */
export const STAMP_SLOTS = [
  { x: 16.5, y: 70 }, { x: 117.5, y: 70 }, { x: 218.5, y: 70 },
  { x: 169.5, y: 160 }, { x: 68.5, y: 160 },
  { x: 16.5, y: 250 }, { x: 117.4, y: 249.9 }, { x: 218.5, y: 249.9 },
  { x: 68.5, y: 340 }, { x: 169.5, y: 340 },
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

/** 저장된 글자를 스탬프 목록으로. 모양이 이상한 항목은 버리고 최대 STAMP_GOAL개까지 */
export function parseStamps(raw: string | null): Stamp[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((item): item is Stamp => Boolean(item) && typeof item.id === 'string' && typeof item.region === 'string' && typeof item.date === 'string')
      .map(({ id, region, date }) => ({ id, region, date }))
      .slice(0, STAMP_GOAL);
  } catch {
    return [];
  }
}

/** 이미 받은 스탬프면 그대로, 칸이 다 찼으면 그대로, 아니면 끝에 추가 */
export function withStamp(stamps: readonly Stamp[], stamp: Stamp): Stamp[] {
  if (stamps.length >= STAMP_GOAL || stamps.some(item => item.id === stamp.id)) return [...stamps];
  return [...stamps, stamp];
}
