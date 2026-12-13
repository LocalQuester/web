// 내가 모은 스탬프 목록. 서버(api)가 생기기 전까지는 이 브라우저(localStorage)에 저장한다.
// 서버가 붙으면 readStamps/addStamp 안쪽만 API 호출로 바꾸면 되고, 화면 코드는 그대로 쓴다.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { DEFAULT_REGION_ID, getCurrentCourseRegionId, stampRegionName } from '../resident-card/regions';

/** 화면 그리기용. 서버 렌더는 localStorage를 못 읽으니 기본 지역으로 그리고, 브라우저에서 다시 맞춘다 */
export const useCurrentCourseRegionId = () => useSyncExternalStore(() => () => {}, getCurrentCourseRegionId, () => DEFAULT_REGION_ID);
import { STAMP_GOAL, parseStamps, withStamp, type Stamp } from './stamp-data';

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

// TODO: 사용자가 여행 지역(getCurrentCourseRegionId)을 다른 곳으로 바꾸면 스탬프를 0개로 비운다.
//       여행 지역 정하기 기능이 생길 때 하기로 했다 (그 전까지는 지역이 바뀌어도 스탬프가 그대로 남는다).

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

/** 서버(api)의 내 스탬프 목록으로 이 브라우저 목록을 맞춘다. 로그인 전이거나 서버가 없으면 그대로 둔다 */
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
  useEffect(() => { void syncStamps(); }, []);
  return useSyncExternalStore(subscribe, readStamps, () => EMPTY);
}

/** 지금 여행 지역의 스탬프만. 여행 지역을 바꾸면 스탬프판이 새로 시작되고, 다른 지역 기록은 서버에 그대로 남는다 */
export function useCurrentRegionStamps() {
  const stamps = useStamps();
  const region = stampRegionName(useCurrentCourseRegionId());
  return useMemo(() => filterRegionStamps(stamps, region), [stamps, region]);
}

/** region(stampRegionName 값) 지역의 스탬프만 */
export function filterRegionStamps(stamps: readonly Stamp[], region: string | undefined) {
  return stamps.filter(stamp => stamp.region === region).slice(0, STAMP_GOAL);
}
