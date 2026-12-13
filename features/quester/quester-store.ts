import type { PixelGrid } from './pixel-grid';

export const QUESTER_MAX = 5;
export const STORAGE_KEY = 'localquester:questers';
export const MAIN_QUESTER_KEY = 'localquester:main-quester';
export const CHANGE_EVENT = 'localquester:questers-change';

export type QuesterRecord = { id: string; grid: PixelGrid; image: string; createdAt: number; updatedAt: number; locked?: boolean };

const EMPTY: readonly QuesterRecord[] = [];
let cachedRaw: string | null = null;
let cachedList = EMPTY;

function read(key: string) {
  try { return window.localStorage.getItem(key); }
  catch { return null; }
}

function write(key: string, value: string) {
  try { window.localStorage.setItem(key, value); return true; }
  catch { return false; }
}

const notify = () => window.dispatchEvent(new Event(CHANGE_EVENT));

export function parseQuesters(raw: string | null): QuesterRecord[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(value)
      ? value.filter(q => typeof q?.id === 'string' && typeof q.image === 'string' && Array.isArray(q.grid?.cells)).slice(0, QUESTER_MAX)
      : [];
  } catch {
    return [];
  }
}

export function readQuesters() {
  const raw = read(STORAGE_KEY);
  if (raw !== cachedRaw) [cachedRaw, cachedList] = [raw, parseQuesters(raw)];
  return cachedList;
}

export function readMainQuesterId() {
  const id = read(MAIN_QUESTER_KEY);
  return readQuesters().some(q => q.id === id) ? id : null;
}

export function saveQuester(id: string, grid: PixelGrid, image: string, now = Date.now()) {
  const list = readQuesters();
  const old = list.find(q => q.id === id);
  if (!old && list.length >= QUESTER_MAX) return 'limit';
  const record = { id, grid, image, createdAt: old?.createdAt ?? now, updatedAt: now, locked: true };
  if (!write(STORAGE_KEY, JSON.stringify(old ? list.map(q => q === old ? record : q) : [...list, record]))) return 'storage';
  notify();
  return old ? 'updated' : 'created';
}

export function setMainQuester(id: string | null) {
  if (id === null) {
    try { window.localStorage.removeItem(MAIN_QUESTER_KEY); } catch { return false; }
  } else if (!readQuesters().some(q => q.id === id) || !write(MAIN_QUESTER_KEY, id)) return false;
  notify();
  return true;
}

export function setQuesterLocked(id: string, locked: boolean) {
  const list = readQuesters();
  if (!list.some(q => q.id === id) || !write(STORAGE_KEY, JSON.stringify(list.map(q => q.id === id ? { ...q, locked } : q)))) return false;
  notify();
  return true;
}

export function deleteQuester(id: string) {
  const list = readQuesters();
  if (!list.some(q => q.id === id) || !write(STORAGE_KEY, JSON.stringify(list.filter(q => q.id !== id)))) return false;
  if (read(MAIN_QUESTER_KEY) === id) try { window.localStorage.removeItem(MAIN_QUESTER_KEY); } catch {}
  notify();
  return true;
}

export function subscribeQuesters(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

export const serverQuesters = () => EMPTY;
