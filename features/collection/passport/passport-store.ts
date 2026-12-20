import { useEffect, useSyncExternalStore } from 'react';
import { parsePassportStamps, type PassportStamp } from './passport-data';

const STORAGE_KEY = 'lq:passport-stamps';
const NUMBER_KEY = 'lq:passport-number';
const CHANGE_EVENT = 'lq:passport-stamps-change';
const EMPTY: PassportStamp[] = [];
const emptyStamps = () => EMPTY;
const subscribeNothing = () => () => {};

let cachedRaw: string | null = null;
let cached = EMPTY;

function readPassportStamps() {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {}
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parsePassportStamps(raw);
  }
  return cached;
}

function readPassportNumber() {
  try {
    return window.localStorage.getItem(NUMBER_KEY);
  } catch {
    return null;
  }
}

function save(stamps: PassportStamp[], number?: unknown) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stamps));
    if (typeof number === 'string') window.localStorage.setItem(NUMBER_KEY, number);
    else if (number === null) window.localStorage.removeItem(NUMBER_KEY);
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

async function saveFromServer(response: Response | null) {
  if (!response?.ok) return false;
  const body = await response.json().catch(() => null);
  if (!Array.isArray(body?.stamps)) return false;
  return save(parsePassportStamps(JSON.stringify(body.stamps)), body.number);
}

export async function addPassportStamp(stamp: PassportStamp) {
  const response = await fetch('/api/passport/stamps', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ regionId: stamp.regionId, regionName: stamp.regionName }),
  }).catch(() => null);
  return saveFromServer(response);
}

export async function syncPassport() {
  await saveFromServer(await fetch('/api/passport', { cache: 'no-store' }).catch(() => null));
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function usePassportStamps(enabled = true) {
  useEffect(() => { if (enabled) void syncPassport(); }, [enabled]);
  return useSyncExternalStore(enabled ? subscribe : subscribeNothing, enabled ? readPassportStamps : emptyStamps, emptyStamps);
}

export function usePassportNumber() {
  return useSyncExternalStore(subscribe, readPassportNumber, () => null);
}
