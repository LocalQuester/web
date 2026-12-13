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

let questersRaw: string | null = null;
let mainRaw: string | null = null;
let questersCache: QuesterSnapshot = EMPTY_QUESTERS;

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
