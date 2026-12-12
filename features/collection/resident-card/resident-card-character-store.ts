// 주민증 캐릭터: (1) 퀘스터 만들기 기능이 저장한 퀘스터를 읽기만 하고, (2) 지역마다 고른 캐릭터를 이 브라우저에 저장한다.
// 서버로는 아무것도 보내지 않는다. 서버가 붙으면 read/save 안쪽만 바꾸면 되고, 화면 코드는 그대로 쓴다.
import { useSyncExternalStore } from 'react';
import {
  MAIN_QUESTER_KEY, QUESTERS_CHANGE_EVENT, QUESTERS_KEY, isQuotaError, parseCharacterChoices, parseMainQuesterId, parseStoredQuesters,
  withCharacterChoice, type CharacterChoice, type CharacterChoices, type StoredQuester,
} from './resident-card-character';

const CHOICES_KEY = 'lq:resident-card-characters';
const CHOICES_CHANGE_EVENT = 'lq:resident-card-characters-change';

export type QuesterSnapshot = { questers: StoredQuester[]; mainId: string | null };

const EMPTY_QUESTERS: QuesterSnapshot = { questers: [], mainId: null };
const EMPTY_CHOICES: CharacterChoices = {};

function readItem(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

// 같은 글자면 같은 객체를 돌려줘야 React가 쓸데없이 다시 그리지 않는다
let questersRaw: string | null = null;
let mainRaw: string | null = null;
let questersCache: QuesterSnapshot = EMPTY_QUESTERS;

/** 내가 만든 퀘스터와 메인 퀘스터 id (읽기 전용) */
export function readQuesters(): QuesterSnapshot {
  if (typeof window === 'undefined') return EMPTY_QUESTERS;
  const raw = readItem(QUESTERS_KEY);
  const main = readItem(MAIN_QUESTER_KEY);
  if (raw !== questersRaw || main !== mainRaw) {
    questersRaw = raw;
    mainRaw = main;
    questersCache = { questers: parseStoredQuesters(raw), mainId: parseMainQuesterId(main) };
  }
  return questersCache;
}

let choicesRaw: string | null = null;
let choicesCache: CharacterChoices = EMPTY_CHOICES;

export function readCharacterChoices(): CharacterChoices {
  if (typeof window === 'undefined') return EMPTY_CHOICES;
  const raw = readItem(CHOICES_KEY);
  if (raw !== choicesRaw) {
    choicesRaw = raw;
    choicesCache = parseCharacterChoices(raw);
  }
  return choicesCache;
}

export type SaveChoiceResult = 'ok' | 'quota' | 'error';

/** regionId 지역의 캐릭터를 저장한다. null이면 기본 캐릭터로 되돌린다. 저장 공간이 모자라면 'quota' */
export function saveCharacterChoice(regionId: string, choice: CharacterChoice | null): SaveChoiceResult {
  const next = withCharacterChoice(readCharacterChoices(), regionId, choice);
  try {
    window.localStorage.setItem(CHOICES_KEY, JSON.stringify(next));
  } catch (error) {
    return isQuotaError(error) ? 'quota' : 'error';
  }
  window.dispatchEvent(new Event(CHOICES_CHANGE_EVENT));
  return 'ok';
}

function subscribe(onChange: () => void) {
  // 다른 탭(storage), 이 탭의 퀘스터 화면(QUESTERS_CHANGE_EVENT), 이 화면의 선택(CHOICES_CHANGE_EVENT) 모두 듣는다
  window.addEventListener('storage', onChange);
  window.addEventListener(QUESTERS_CHANGE_EVENT, onChange);
  window.addEventListener(CHOICES_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(QUESTERS_CHANGE_EVENT, onChange);
    window.removeEventListener(CHOICES_CHANGE_EVENT, onChange);
  };
}

export function useQuesters() {
  return useSyncExternalStore(subscribe, readQuesters, () => EMPTY_QUESTERS);
}

export function useCharacterChoices() {
  return useSyncExternalStore(subscribe, readCharacterChoices, () => EMPTY_CHOICES);
}
