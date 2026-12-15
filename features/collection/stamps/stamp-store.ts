import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { DEFAULT_REGION_ID, getCurrentCourseRegionId, stampRegionName } from '../resident-card/regions';

export const useCurrentCourseRegionId = () => useSyncExternalStore(() => () => {}, getCurrentCourseRegionId, () => DEFAULT_REGION_ID);
import { STAMP_GOAL, parseStamps, withStamp, type Stamp } from './stamp-data';

const STORAGE_KEY = 'lq:stamps';
const CHANGE_EVENT = 'lq:stamps-change';
const EMPTY: Stamp[] = [];

let cachedRaw: string | null = null;
let cached: Stamp[] = EMPTY;

function readRaw() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function readStamps(): Stamp[] {
  if (typeof window === 'undefined') return EMPTY;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseStamps(raw);
  }
  return cached;
}


export function addStamp(stamp: Stamp) {
  const current = readStamps();
  const next = withStamp(current, stamp);
  if (next.length === current.length) return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

export async function syncStamps() {
  const response = await fetch('/api/stamps', { cache: 'no-store' }).catch(() => null);
  if (!response?.ok) return;
  const { stamps } = await response.json();
  if (!Array.isArray(stamps)) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stamps));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function useStamps() {
  useEffect(() => { void syncStamps(); }, []);
  return useSyncExternalStore(subscribe, readStamps, () => EMPTY);
}

export function useCurrentRegionStamps() {
  const stamps = useStamps();
  const region = stampRegionName(useCurrentCourseRegionId());
  return useMemo(() => filterRegionStamps(stamps, region), [stamps, region]);
}

export function filterRegionStamps(stamps: readonly Stamp[], region: string | undefined) {
  return stamps.filter(stamp => stamp.region === region).slice(0, STAMP_GOAL);
}
