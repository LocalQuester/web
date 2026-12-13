import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAIN_QUESTER_KEY, QUESTER_MAX, STORAGE_KEY, deleteQuester, parseQuesters, readMainQuesterId, readQuesters, saveQuester,
  setMainQuester, setQuesterLocked, subscribeQuesters,
} from '../features/quester/quester-store.ts';

const grid = { size: 1, cells: ['#503942'] };
const image = 'data:image/png;base64,AAAA';
const save = (id, now = 1) => saveQuester(id, grid, image, now);

function withStorage(run) {
  const store = new Map();
  const target = new EventTarget();
  let notifications = 0;
  target.localStorage = {
    failWrite: false,
    getItem: key => store.get(key) ?? null,
    setItem(key, value) {
      if (this.failWrite) throw new DOMException('Storage full', 'QuotaExceededError');
      store.set(key, value);
    },
    removeItem: key => store.delete(key),
  };
  globalThis.window = target;
  const unsubscribe = subscribeQuesters(() => { notifications += 1; });
  try { run(store, () => notifications); }
  finally { unsubscribe(); delete globalThis.window; }
}

test('저장 키 계약', () => {
  assert.equal(STORAGE_KEY, 'localquester:questers');
  assert.equal(MAIN_QUESTER_KEY, 'localquester:main-quester');
});

test('손상된 저장 값은 버리고 최대 개수까지만 읽는다', () => {
  assert.deepEqual(parseQuesters('{oops'), []);
  assert.deepEqual(parseQuesters('{"a":1}'), []);
  const valid = { id: 'a', grid, image, createdAt: 1, updatedAt: 1 };
  assert.deepEqual(parseQuesters(JSON.stringify([valid, { ...valid, id: 2 }, null])).map(q => q.id), ['a']);
  assert.equal(parseQuesters(JSON.stringify(Array(7).fill(valid))).length, QUESTER_MAX);
});

test('최대 5개까지 만들고, 같은 id는 고쳐 쓰며, 저장 실패를 알려 준다', () => withStorage((store, notifications) => {
  assert.equal(save('a', 100), 'created');
  const snapshot = readQuesters();
  assert.equal(readQuesters(), snapshot, '저장 값이 같으면 같은 배열');
  assert.equal(notifications(), 1);

  window.localStorage.failWrite = true;
  assert.equal(save('b'), 'storage');
  window.localStorage.failWrite = false;

  for (const id of ['b', 'c', 'd', 'e']) assert.equal(save(id), 'created');
  assert.equal(save('f'), 'limit');
  assert.equal(save('a', 200), 'updated');
  const a = readQuesters().find(q => q.id === 'a');
  assert.deepEqual([a.createdAt, a.updatedAt], [100, 200]);
  assert.equal(readQuesters().length, QUESTER_MAX);
}));

test('만들기만 해서는 메인이 아니고, 별표로 메인을 정하거나 해제한다', () => withStorage((store, notifications) => {
  assert.equal(readMainQuesterId(), null);
  save('a');
  save('b');
  assert.equal(readMainQuesterId(), null, '만들기만 해서는 메인이 아니다');
  assert.equal(setMainQuester('b'), true);
  assert.equal(store.get(MAIN_QUESTER_KEY), 'b', '메인 키에는 id 문자열만 저장');
  save('b');
  assert.equal(readMainQuesterId(), 'b', '고쳐 저장해도 메인은 그대로');

  assert.equal(setMainQuester('a'), true);
  assert.equal(readMainQuesterId(), 'a');
  assert.equal(notifications(), 5);
  assert.equal(setMainQuester('draft-x'), false, '저장되지 않은 퀘스터는 메인 불가');

  assert.equal(setMainQuester(null), true);
  assert.equal(store.has(MAIN_QUESTER_KEY), false, '해제하면 메인 키를 지운다');
  assert.equal(readMainQuesterId(), null);
  assert.equal(notifications(), 6);
  save('c');
  assert.equal(readMainQuesterId(), null, '새로 만들어도 메인이 생기지 않는다');
  assert.equal(setMainQuester('a'), true);
  assert.equal(readMainQuesterId(), 'a');

  store.set(MAIN_QUESTER_KEY, 'gone');
  assert.equal(readMainQuesterId(), null, '목록에 없는 id는 메인 없음');
}));

test('저장하면 잠기고, 잠금은 다른 값을 건드리지 않고 저장되며, 다시 저장하면 또 잠긴다', () => withStorage((store) => {
  const legacy = { id: 'old', grid, image, createdAt: 1, updatedAt: 1 };
  store.set(STORAGE_KEY, JSON.stringify([legacy]));
  assert.equal(readQuesters()[0].locked, undefined, '예전 데이터는 잠금 값이 없음(풀림)');

  assert.equal(save('a', 5), 'created');
  assert.equal(readQuesters().find(q => q.id === 'a').locked, true);

  assert.equal(setQuesterLocked('a', false), true);
  assert.deepEqual(JSON.parse(store.get(STORAGE_KEY)), [legacy, { id: 'a', grid, image, createdAt: 5, updatedAt: 5, locked: false }]);
  assert.equal(setQuesterLocked('draft-x', true), false, '저장되지 않은 퀘스터는 잠글 수 없음');

  assert.equal(save('a', 9), 'updated');
  assert.equal(readQuesters().find(q => q.id === 'a').locked, true);
}));

test('삭제하면 그 퀘스터만 지우고, 메인이었으면 메인 키도 지우며, 잠긴 퀘스터도 지운다', () => withStorage((store, notifications) => {
  for (const id of ['a', 'b', 'c']) save(id);
  setMainQuester('b');
  setQuesterLocked('c', false);
  const [, b, c] = readQuesters();
  const before = notifications();

  assert.equal(deleteQuester('a'), true, '잠긴 퀘스터도 삭제');
  assert.deepEqual(JSON.parse(store.get(STORAGE_KEY)), [b, c]);
  assert.equal(store.get(MAIN_QUESTER_KEY), 'b', '메인이 아니면 메인 키는 그대로');
  assert.equal(notifications(), before + 1);

  assert.equal(deleteQuester('b'), true);
  assert.equal(store.has(MAIN_QUESTER_KEY), false, '메인을 지우면 메인 키도 지운다');
  assert.deepEqual(readQuesters(), [c], '남은 퀘스터의 값은 그대로');
  assert.equal(deleteQuester('b'), false, '없는 id는 거부');
  assert.equal(notifications(), before + 2);

  for (const id of ['d', 'e', 'f', 'g']) assert.equal(save(id), 'created', '지우면 자리가 비어 다시 만들 수 있음');
  assert.equal(save('h'), 'limit');
}));
