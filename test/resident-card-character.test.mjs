import assert from 'node:assert/strict';
import test from 'node:test';
import {
  QUESTER_LIMIT, cardFileName, cssGradientLine, isQuotaError, parseCharacterChoices, parseMainQuesterId, parseStoredQuesters,
  resolveCardCharacter, selectedChoiceKey, withCharacterChoice,
} from '../features/collection/resident-card/resident-card-character.ts';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PNG2 = PNG + '2';
const quester = (id, extra = {}) => ({ id, grid: { size: 1, cells: [null] }, image: PNG, createdAt: 1, updatedAt: 2, ...extra });

test('퀘스터 목록은 깨졌거나 모양이 다르면 버린다', () => {
  assert.deepEqual(parseStoredQuesters(null), []);
  assert.deepEqual(parseStoredQuesters('깨진 값'), []);
  assert.deepEqual(parseStoredQuesters('{"id":"a"}'), []);
  const list = parseStoredQuesters(JSON.stringify([
    quester('a'), { id: 'b', image: 'https://example.com/x.png' }, { id: 'c', image: 'data:image/jpeg;base64,xx' }, null, 3, quester('a'), quester('d', { createdAt: 'x' }),
  ]));
  assert.deepEqual(list.map(item => item.id), ['a', 'd']);
  assert.equal(list[1].createdAt, 0);
  assert.deepEqual(Object.keys(list[0]).sort(), ['createdAt', 'id', 'image', 'updatedAt']);
});

test('퀘스터는 최대 5개까지만 읽는다', () => {
  const many = Array.from({ length: 8 }, (_, i) => quester(`q${i}`));
  assert.equal(parseStoredQuesters(JSON.stringify(many)).length, QUESTER_LIMIT);
});

test('메인 퀘스터 id가 비었으면 null', () => {
  assert.equal(parseMainQuesterId(null), null);
  assert.equal(parseMainQuesterId(' '), null);
  assert.equal(parseMainQuesterId('q1'), 'q1');
});

test('지역별 캐릭터 선택은 모양이 맞는 것만 남긴다', () => {
  assert.deepEqual(parseCharacterChoices(null), {});
  assert.deepEqual(parseCharacterChoices('[]'), {});
  assert.deepEqual(parseCharacterChoices(JSON.stringify({
    yanggu: { kind: 'quester', id: 'q1', extra: 1 },
    hadong: { kind: 'image', src: 'data:image/jpeg;base64,abc' },
    wando: { kind: 'image', src: 'https://evil.example/x.png' },
    boseong: { kind: 'quester', id: '' },
    yeongam: 'x',
  })), { yanggu: { kind: 'quester', id: 'q1' }, hadong: { kind: 'image', src: 'data:image/jpeg;base64,abc' } });
});

test('선택을 바꾸거나 기본으로 되돌린다', () => {
  const one = withCharacterChoice({}, 'yanggu', { kind: 'quester', id: 'q1' });
  assert.deepEqual(one, { yanggu: { kind: 'quester', id: 'q1' } });
  assert.deepEqual(withCharacterChoice(one, 'yanggu', null), {});
});

test('주민증 캐릭터: 고른 것 → 메인 퀘스터 → 기본 캐릭터', () => {
  const questers = parseStoredQuesters(JSON.stringify([quester('q1'), quester('q2', { image: PNG2 })]));
  const fallback = '/fallback.png';
  assert.deepEqual(resolveCardCharacter(undefined, [], null, fallback), { kind: 'placeholder', src: fallback });
  assert.deepEqual(resolveCardCharacter(undefined, questers, 'q2', fallback), { kind: 'quester', src: PNG2 });
  // 메인 퀘스터를 정하지 않았거나(별 선택은 선택 사항) 지워졌으면 기본 캐릭터
  assert.deepEqual(resolveCardCharacter(undefined, questers, null, fallback), { kind: 'placeholder', src: fallback });
  assert.deepEqual(resolveCardCharacter(undefined, questers, 'gone', fallback), { kind: 'placeholder', src: fallback });
  assert.deepEqual(resolveCardCharacter({ kind: 'quester', id: 'q1' }, questers, 'q2', fallback), { kind: 'quester', src: PNG });
  // 고른 퀘스터가 지워졌으면 메인 퀘스터로
  assert.deepEqual(resolveCardCharacter({ kind: 'quester', id: 'gone' }, questers, 'q2', fallback), { kind: 'quester', src: PNG2 });
  assert.deepEqual(resolveCardCharacter({ kind: 'image', src: 'data:image/jpeg;base64,a' }, questers, 'q2', fallback), { kind: 'photo', src: 'data:image/jpeg;base64,a' });
});

test('고르기 시트에서 선택된 칸', () => {
  const questers = parseStoredQuesters(JSON.stringify([quester('q1')]));
  assert.equal(selectedChoiceKey(undefined, questers), 'default');
  assert.equal(selectedChoiceKey({ kind: 'quester', id: 'q1' }, questers), 'q1');
  assert.equal(selectedChoiceKey({ kind: 'quester', id: 'gone' }, questers), 'default');
  assert.equal(selectedChoiceKey({ kind: 'image', src: 'data:image/png;base64,a' }, questers), 'image');
});

test('저장 공간 부족 오류를 알아본다', () => {
  assert.equal(isQuotaError({ name: 'QuotaExceededError' }), true);
  assert.equal(isQuotaError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' }), true);
  assert.equal(isQuotaError({ code: 22 }), true);
  assert.equal(isQuotaError(new Error('x')), false);
  assert.equal(isQuotaError(null), false);
});

test('저장 파일 이름과 그라디언트 방향', () => {
  assert.equal(cardFileName('양구군'), 'localquester-양구군-주민증.png');
  assert.equal(cardFileName('a/b c'), 'localquester-abc-주민증.png');
  // 180deg = 위에서 아래로
  const down = cssGradientLine(180, 0, 0, 100, 50);
  assert.ok(Math.abs(down.x0 - 50) < 1e-9 && Math.abs(down.y0) < 1e-9 && Math.abs(down.y1 - 50) < 1e-9);
});
