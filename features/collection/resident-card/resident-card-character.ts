
export const QUESTERS_KEY = 'localquester:questers';
export const MAIN_QUESTER_KEY = 'localquester:main-quester';
export const QUESTERS_CHANGE_EVENT = 'localquester:questers-change';
export const QUESTER_LIMIT = 5;

export type StoredQuester = { id: string; image: string; createdAt: number; updatedAt: number };

export type CharacterChoice =
  | { kind: 'quester'; id: string }
  | { kind: 'image'; src: string };
export type CharacterChoices = Record<string, CharacterChoice>;

export type CardCharacter = { kind: 'placeholder' | 'quester' | 'photo'; src: string };

export const GALLERY_MAX_SIZE = 512;
export const PORTRAIT_ASPECT = 128.757 / 164.3;

const PNG_DATA_URL = /^data:image\/png[;,]/;
const IMAGE_DATA_URL = /^data:image\/(?:png|jpeg|webp|gif)[;,]/;

export function parseStoredQuesters(raw: string | null): StoredQuester[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const list: StoredQuester[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const { id, image, createdAt, updatedAt } = item as Record<string, unknown>;
    if (typeof id !== 'string' || !id || seen.has(id)) continue;
    if (typeof image !== 'string' || !PNG_DATA_URL.test(image)) continue;
    seen.add(id);
    list.push({
      id,
      image,
      createdAt: typeof createdAt === 'number' && Number.isFinite(createdAt) ? createdAt : 0,
      updatedAt: typeof updatedAt === 'number' && Number.isFinite(updatedAt) ? updatedAt : 0,
    });
    if (list.length >= QUESTER_LIMIT) break;
  }
  return list;
}

export function parseMainQuesterId(raw: string | null): string | null {
  return raw?.trim() || null;
}

function isChoice(value: unknown): value is CharacterChoice {
  if (!value || typeof value !== 'object') return false;
  const choice = value as Record<string, unknown>;
  if (choice.kind === 'quester') return typeof choice.id === 'string' && choice.id !== '';
  if (choice.kind === 'image') return typeof choice.src === 'string' && IMAGE_DATA_URL.test(choice.src);
  return false;
}

export function parseCharacterChoices(raw: string | null): CharacterChoices {
  if (!raw) return {};
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    const choices: CharacterChoices = {};
    for (const [regionId, choice] of Object.entries(data)) {
      if (isChoice(choice)) choices[regionId] = choice.kind === 'quester' ? { kind: 'quester', id: choice.id } : { kind: 'image', src: choice.src };
    }
    return choices;
  } catch {
    return {};
  }
}

export function withCharacterChoice(choices: CharacterChoices, regionId: string, choice: CharacterChoice | null): CharacterChoices {
  const next = { ...choices };
  if (choice) next[regionId] = choice;
  else delete next[regionId];
  return next;
}

export function resolveCardCharacter(
  choice: CharacterChoice | undefined,
  questers: readonly StoredQuester[],
  mainId: string | null,
  placeholder: string,
): CardCharacter {
  if (choice?.kind === 'image') return { kind: 'photo', src: choice.src };
  if (choice?.kind === 'quester') {
    const picked = questers.find(quester => quester.id === choice.id);
    if (picked) return { kind: 'quester', src: picked.image };
  }
  const main = mainId ? questers.find(quester => quester.id === mainId) : undefined;
  if (main) return { kind: 'quester', src: main.image };
  return { kind: 'placeholder', src: placeholder };
}

export function selectedChoiceKey(choice: CharacterChoice | undefined, questers: readonly StoredQuester[]) {
  if (choice?.kind === 'image') return 'image';
  if (choice?.kind === 'quester' && questers.some(quester => quester.id === choice.id)) return choice.id;
  return 'default';
}

export function isQuotaError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const { name, code } = error as { name?: unknown; code?: unknown };
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014;
}

export function cardFileName(regionName: string) {
  const safe = regionName.replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 20) || 'region';
  return `localquester-${safe}-주민증.png`;
}

export function cssGradientLine(angleDeg: number, x: number, y: number, width: number, height: number) {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  const cx = x + width / 2;
  const cy = y + height / 2;
  return { x0: cx - dx * half, y0: cy - dy * half, x1: cx + dx * half, y1: cy + dy * half };
}
