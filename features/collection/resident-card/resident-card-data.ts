import type { Stamp } from '../stamps/stamp-data';
import type { CourseRegion } from './regions';

export type ResidentCard = {
  regionId: string;
  region: string;
  issuedAt: string;
};

export type ResidentCardEntry = {
  region: CourseRegion;
  card: ResidentCard | null;
};

export function formatCardDate(date: string) {
  return date.split('-').join('.');
}

export function todayString(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function parseResidentCards(raw: string | null): ResidentCard[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((item): item is ResidentCard => Boolean(item) && typeof item.regionId === 'string' && typeof item.region === 'string' && typeof item.issuedAt === 'string')
      .map(({ regionId, region, issuedAt }) => ({ regionId, region, issuedAt }))
      .reduce<ResidentCard[]>((cards, card) => withResidentCard(cards, card), []);
  } catch {
    return [];
  }
}

export function withResidentCard(cards: readonly ResidentCard[], card: ResidentCard): ResidentCard[] {
  if (cards.some(item => item.regionId === card.regionId)) return [...cards];
  return [...cards, card];
}

export function residentCardEntries(regions: readonly CourseRegion[], cards: readonly ResidentCard[], stampRegionName: (id: string) => string | undefined): ResidentCardEntry[] {
  return regions.map(region => ({ region, card: cards.find(card => card.region === stampRegionName(region.id)) ?? null }));
}

export function issuedCount(entries: readonly ResidentCardEntry[]) {
  return entries.filter(entry => entry.card).length;
}

export function initialEntryIndex(entries: readonly ResidentCardEntry[], preferredRegionId: string | null) {
  const preferred = entries.findIndex(entry => entry.region.id === preferredRegionId);
  if (preferred >= 0) return preferred;
  let latest = -1;
  entries.forEach((entry, index) => {
    if (entry.card && (latest < 0 || entry.card.issuedAt >= entries[latest].card!.issuedAt)) latest = index;
  });
  return Math.max(0, latest);
}

export function lastVisitDate(regionName: string, stamps: readonly Stamp[], issuedAt: string) {
  return stamps
    .filter(stamp => stamp.region === regionName)
    .reduce((latest, stamp) => (stamp.date > latest ? stamp.date : latest), issuedAt);
}
