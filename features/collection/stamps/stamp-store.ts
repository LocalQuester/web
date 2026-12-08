// 내가 모은 스탬프 목록. 서버(api)가 생기기 전까지는 이 브라우저(localStorage)에 저장한다.
// 서버가 붙으면 readStamps/addStamp 안쪽만 API 호출로 바꾸면 되고, 화면 코드는 그대로 쓴다.
import { useSyncExternalStore } from 'react';
import { parseStamps, withStamp, type Stamp } from './stamp-data';

const STORAGE_KEY = 'lq:stamps';
const CHANGE_EVENT = 'lq:stamps-change';
const EMPTY: Stamp[] = [];

// 같은 글자면 같은 배열을 돌려줘야 React가 쓸데없이 다시 그리지 않는다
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

/** 스캔에 성공하면 호출한다. 추가됐으면 true */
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

function subscribe(onChange: () => void) {
  // 다른 탭에서 바뀐 것(storage)과 이 탭에서 바뀐 것(CHANGE_EVENT) 모두 듣는다
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** 화면에서 쓰는 스탬프 목록. 저장소가 바뀌면 화면도 자동으로 다시 그려진다 */
export function useStamps() {
  return useSyncExternalStore(subscribe, readStamps, () => EMPTY);
}
