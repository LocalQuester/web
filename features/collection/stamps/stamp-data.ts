export type Stamp = {
  id: string;
  region: string;
  date: string;
};

export const STAMP_GOAL = 10;

export function isResidentCardUnlocked(stampCount: number) {
  return stampCount >= STAMP_GOAL;
}

export const STAMP_SLOTS = [
  { x: 1, y: 54 }, { x: 102, y: 54 }, { x: 203, y: 54 },
  { x: 154, y: 144 }, { x: 53, y: 144 },
  { x: 1, y: 234 }, { x: 102, y: 234 }, { x: 203, y: 234 },
  { x: 53, y: 324 }, { x: 154, y: 324 },
] as const;

export function formatStampDate(date: string) {
  const [, month, day] = date.split('-');
  return month && day ? `${month.padStart(2, '0')}.${day}` : date;
}

export function stampCountMessage(count: number) {
  if (count <= 0) return '첫 스탬프를 모아 보세요!';
  if (count >= STAMP_GOAL) return '스탬프를 모두 모았어요!';
  return `스탬프를 ${count}개 모았어요!`;
}

function isStamp(item: unknown): item is Stamp {
  if (!item || typeof item !== 'object') return false;
  const { id, region, date } = item as Partial<Stamp>;
  return typeof id === 'string' && typeof region === 'string' && region.trim() !== '' && typeof date === 'string';
}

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

export function withStamp(stamps: readonly Stamp[], stamp: Stamp): Stamp[] {
  if (stamps.filter(item => item.region === stamp.region).length >= STAMP_GOAL || !isStamp(stamp) || stamps.some(item => item.id === stamp.id)) return [...stamps];
  return [...stamps, stamp];
}
