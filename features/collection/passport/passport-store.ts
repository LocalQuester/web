import { useSyncExternalStore } from 'react';
import { parsePassportStamps, withPassportStamp, type PassportStamp } from './passport-data';

const STORAGE_KEY = 'lq:passport-stamps';
const CHANGE_EVENT = 'lq:passport-stamps-change';
const EMPTY: PassportStamp[] = [];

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

export function addPassportStamp(stamp: PassportStamp) {
  const current = readPassportStamps();
  const next = withPassportStamp(current, stamp);
  if (next === current) return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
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

export function usePassportStamps() {
  return useSyncExternalStore(subscribe, readPassportStamps, () => EMPTY);
}
