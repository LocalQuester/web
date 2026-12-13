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
  }
  return readNicknameDraft();
}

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

export function useResidentNickname() {
  return useSyncExternalStore(subscribe, readResidentNickname, () => '');
}
