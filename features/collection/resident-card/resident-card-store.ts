// 내가 받은 디지털 주민증 목록. 서버(api)가 생기기 전까지는 이 브라우저(localStorage)에 저장한다.
// 서버가 붙으면 readResidentCards/issueResidentCard 안쪽만 API 호출로 바꾸면 되고, 화면 코드는 그대로 쓴다.
import { useSyncExternalStore } from 'react';
import { isResidentCardUnlocked } from '../stamps/stamp-data';
import { parseResidentCards, todayString, withResidentCard, type ResidentCard } from './resident-card-data';

const STORAGE_KEY = 'lq:resident-cards';
const CHANGE_EVENT = 'lq:resident-cards-change';
const EMPTY: ResidentCard[] = [];

// 같은 글자면 같은 배열을 돌려줘야 React가 쓸데없이 다시 그리지 않는다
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

/**
 * 스탬프를 다 모았을 때 regionId 지역 주민증을 발급한다.
 * 스탬프가 모자라거나 저장에 실패하면 false, 이미 받은 지역이면 그대로 true
 */
export function issueResidentCard(regionId: string, stampCount: number) {
  if (!isResidentCardUnlocked(stampCount)) return false;
  const current = readResidentCards();
  const next = withResidentCard(current, { regionId, issuedAt: todayString() });
  if (next.length === current.length) return true;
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

/** 화면에서 쓰는 주민증 목록. 저장소가 바뀌면 화면도 자동으로 다시 그려진다 */
export function useResidentCards() {
  return useSyncExternalStore(subscribe, readResidentCards, () => EMPTY);
}
