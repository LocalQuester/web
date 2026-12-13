import { useEffect, useSyncExternalStore } from 'react';
import { isResidentCardUnlocked } from '../stamps/stamp-data';
import { stampRegionName } from './regions';
import { parseResidentCards, todayString, withResidentCard, type ResidentCard } from './resident-card-data';

const STORAGE_KEY = 'lq:resident-cards';
const CHANGE_EVENT = 'lq:resident-cards-change';
const EMPTY: ResidentCard[] = [];

let cachedRaw: string | null = null;
let cached: ResidentCard[] = EMPTY;

function readRaw() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function readResidentCards(): ResidentCard[] {
  if (typeof window === 'undefined') return EMPTY;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseResidentCards(raw);
  }
  return cached;
}


export async function syncResidentCards() {
  const response = await fetch('/api/resident-cards', { cache: 'no-store' }).catch(() => null);
  if (!response?.ok) return;
  const { cards } = await response.json();
  if (!Array.isArray(cards)) return;
  writeCards(cards);
}

function writeCards(cards: ResidentCard[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

export async function issueResidentCard(regionId: string, stampCount: number) {
  if (!isResidentCardUnlocked(stampCount)) return false;
  const response = await fetch('/api/resident-cards', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ regionId, region: stampRegionName(regionId) }),
  }).catch(() => null);
  if (response?.status === 503) {
    const current = readResidentCards();
    const next = withResidentCard(current, { regionId, issuedAt: todayString() });
    return next.length === current.length || writeCards(next);
  }
  if (!response?.ok) return false;
  await syncResidentCards();
  return true;
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function useResidentCards() {
  useEffect(() => { void syncResidentCards(); }, []);
  return useSyncExternalStore(subscribe, readResidentCards, () => EMPTY);
}
