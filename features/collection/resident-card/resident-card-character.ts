// 주민증 캐릭터 고르기의 순수 함수. 저장·화면과 떨어뜨려 테스트할 수 있게 둔다.

/** 퀘스터 만들기 기능(다른 브랜치)이 쓰는 저장 키. 여기서는 읽기만 한다 */
export const QUESTERS_KEY = 'localquester:questers';
export const MAIN_QUESTER_KEY = 'localquester:main-quester';
export const QUESTERS_CHANGE_EVENT = 'localquester:questers-change';
/** 퀘스터는 최대 5개 */
export const QUESTER_LIMIT = 5;

/** 주민증에 쓰는 데 필요한 만큼만 읽은 퀘스터 (grid 등 나머지 칸은 보지 않는다) */
export type StoredQuester = { id: string; image: string; createdAt: number; updatedAt: number };

/** 지역마다 고른 캐릭터. 고르지 않은 지역은 기본 캐릭터 */
export type CharacterChoice =
  | { kind: 'quester'; id: string }
  | { kind: 'image'; src: string };
export type CharacterChoices = Record<string, CharacterChoice>;

/** 주민증에 실제로 그릴 캐릭터. placeholder: 기본 캐릭터(위치 핀), quester: 도트 그림, photo: 갤러리 사진 */
export type CardCharacter = { kind: 'placeholder' | 'quester' | 'photo'; src: string };

/** 갤러리 사진을 맞춰 그릴 높이(px) */
export const GALLERY_MAX_SIZE = 512;
/** 주민증 캐릭터 칸 가로세로비 (128.757 × 164.3) */
export const PORTRAIT_ASPECT = 128.757 / 164.3;

const PNG_DATA_URL = /^data:image\/png[;,]/;
const IMAGE_DATA_URL = /^data:image\/(?:png|jpeg|webp|gif)[;,]/;

/** 저장된 퀘스터 목록을 읽는다. 깨졌거나 모양이 다른 항목은 버리고, 같은 id는 처음 것만, 최대 5개 */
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

/** 메인 퀘스터 id. 비었으면 null */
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

/** 저장된 지역별 캐릭터 선택을 읽는다. 모양이 이상한 항목은 버린다 */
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

/** regionId 지역의 선택을 바꾼 새 목록. choice가 null이면 기본 캐릭터로 되돌린다 */
export function withCharacterChoice(choices: CharacterChoices, regionId: string, choice: CharacterChoice | null): CharacterChoices {
  const next = { ...choices };
  if (choice) next[regionId] = choice;
  else delete next[regionId];
  return next;
}

/**
 * 주민증에 그릴 캐릭터를 정한다.
 * 고른 갤러리 사진 → 고른 퀘스터(지워졌으면 건너뜀) → 메인 퀘스터 → 기본 캐릭터 순서
 */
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

/** 고르기 시트에서 지금 선택된 칸: 'default'(기본) / 퀘스터 id / 'image'(갤러리) */
export function selectedChoiceKey(choice: CharacterChoice | undefined, questers: readonly StoredQuester[]) {
  if (choice?.kind === 'image') return 'image';
  if (choice?.kind === 'quester' && questers.some(quester => quester.id === choice.id)) return choice.id;
  return 'default';
}

/** 저장 실패가 저장 공간 부족 때문인지 (브라우저마다 이름·코드가 다르다) */
export function isQuotaError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const { name, code } = error as { name?: unknown; code?: unknown };
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014;
}

/** 저장할 이미지 파일 이름: localquester-○○군-주민증.png */
export function cardFileName(regionName: string) {
  const safe = regionName.replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 20) || 'region';
  return `localquester-${safe}-주민증.png`;
}

/**
 * CSS linear-gradient 각도(0deg = 위쪽, 시계 방향)를 캔버스 그라디언트 시작·끝점으로 바꾼다.
 * 상자 (x, y, width, height) 기준, CSS와 같은 길이 계산
 */
export function cssGradientLine(angleDeg: number, x: number, y: number, width: number, height: number) {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  const cx = x + width / 2;
  const cy = y + height / 2;
  return { x0: cx - dx * half, y0: cy - dy * half, x1: cx + dx * half, y1: cy + dy * half };
}
