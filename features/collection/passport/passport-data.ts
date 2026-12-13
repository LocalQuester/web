
export type PassportStamp = {
  regionId: string;
  regionName: string;
  collectedAt: string;
};

export function parsePassportStamps(raw: string | null): PassportStamp[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is PassportStamp =>
      typeof item?.regionId === 'string' && typeof item.regionName === 'string' && !Number.isNaN(Date.parse(item.collectedAt)));
  } catch {
    return [];
  }
}

export function withPassportStamp(stamps: PassportStamp[], stamp: PassportStamp) {
  return stamps.some((item) => item.regionId === stamp.regionId) ? stamps : [...stamps, stamp];
}

export function formatPassportDate(iso: string) {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
}

export const STAMPS_PER_PAGE = 3;

export function pageCount(stampCount: number) {
  return Math.max(2, Math.ceil(stampCount / STAMPS_PER_PAGE));
}

export function parseMockLocation(value: string | undefined) {
  const [lat, lng, accuracy = 10] = (value ?? '').split(',').map(Number);
  if (!value || ![lat, lng, accuracy].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng, accuracy };
}
