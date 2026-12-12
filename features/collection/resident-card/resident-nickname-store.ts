// 주민증에 적히는 닉네임. 프로필 API가 생기기 전까지는 이 브라우저(localStorage)에 저장한다.
// 저장된 값이 없으면 온보딩에서 입력한 닉네임(세션 임시 저장)을 그대로 보여 준다.
// 서버가 붙으면 readResidentNickname/saveResidentNickname 안쪽만 API 호출로 바꾸면 된다.
import { useSyncExternalStore } from 'react';
import { readNicknameDraft, subscribeNicknameDraft } from '../../onboarding/profile-nickname-store';

const STORAGE_KEY = 'lq:nickname';
const CHANGE_EVENT = 'lq:nickname-change';

export function readResidentNickname(): string {
  if (typeof window === 'undefined') return '';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return saved;
  } catch {
    // 저장소를 못 쓰면 온보딩 값으로 대신한다
  }
  return readNicknameDraft();
}

/** 검사를 통과한 닉네임만 넘긴다. 저장에 실패하면 false */
export function saveResidentNickname(value: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  const unsubscribeDraft = subscribeNicknameDraft(onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
    unsubscribeDraft();
  };
}

/** 화면에서 쓰는 닉네임. 바뀌면 화면도 자동으로 다시 그려진다 */
export function useResidentNickname() {
  return useSyncExternalStore(subscribe, readResidentNickname, () => '');
}
