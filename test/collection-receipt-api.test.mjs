import assert from 'node:assert/strict';
import test from 'node:test';
import { parseScanResult } from '../features/collection/receipt/receipt-api.ts';

test('스캔 성공 응답에서 스탬프를 꺼낸다', () => {
  const result = parseScanResult({ ok: true, stamp: { id: 's1', region: '목포시', date: '2026-12-07' }, storeName: 'GS25' });
  assert.deepEqual(result, { ok: true, stamp: { id: 's1', region: '목포시', date: '2026-12-07' }, storeName: 'GS25', items: [] });
});

test('실패 이유가 있으면 그대로, 모양이 이상한 응답은 서버 문제로 본다', () => {
  assert.deepEqual(parseScanResult({ ok: false, reason: 'duplicate' }), { ok: false, reason: 'duplicate' });
  assert.deepEqual(parseScanResult({ ok: false, reason: '모르는 이유' }), { ok: false, reason: 'server' });
  assert.deepEqual(parseScanResult({ ok: true, stamp: { id: 1 } }), { ok: false, reason: 'server' });
  assert.deepEqual(parseScanResult(null), { ok: false, reason: 'server' });
});



// CLOVA 영수증 OCR 응답 (api가 그대로 넘겨 준 모양)
const clova = {
  ok: true,
  stamp: { id: 's1', date: '2026-12-07' },
  images: [{ receipt: { result: {
    storeInfo: {
      name: { text: 'GS25 목포역점' },
      bizNum: { text: '411-85-12345' },
      addresses: [{ text: '전남 목포시 영산로 98', formatted: { value: '전라남도 목포시 영산로 98' } }],
    },
    subResults: [{ items: [
      { name: { text: '바나나우유' }, price: { price: { text: '1,700' } } },
      { name: { text: '생수' } },
      { price: { price: { text: '500' } } },
    ] }],
    totalPrice: { price: { text: '2,650' } },
    subTotal: [{ taxPrice: [{ text: '241' }] }],
  } } }],
};

test('CLOVA 영수증 응답에서 가게·품목·합계·부가세·사업자번호·주소를 읽는다', () => {
  assert.deepEqual(parseScanResult(clova), {
    ok: true,
    stamp: { id: 's1', region: '목포시', date: '2026-12-07' },
    storeName: 'GS25 목포역점',
    items: [{ name: '바나나우유', price: '1,700' }, { name: '생수' }],
    total: '2,650',
    tax: '241',
    bizNum: '411-85-12345',
    address: '전남 목포시 영산로 98',
  });
});

test('api가 보낸 평평한 값을 먼저 쓴다', () => {
  const result = parseScanResult({ ...clova, storeName: '가게', items: [{ name: '라면', price: '1,200' }], total: '1,200', tax: '109', bizNum: '1', address: '전라남도 목포시 1' });
  assert.equal(result.ok && result.storeName, '가게');
  assert.deepEqual(result.ok && result.items, [{ name: '라면', price: '1,200' }]);
  assert.deepEqual(result.ok && [result.total, result.tax, result.bizNum, result.address], ['1,200', '109', '1', '전라남도 목포시 1']);
});

test('못 읽은 항목은 지어내지 않고 뺀다', () => {
  const result = parseScanResult({ ok: true, stamp: { id: 's1', date: '2026-12-07' }, storeInfo: { name: { text: '  ' }, addresses: [{ text: '목포시 영산로 98' }] }, totalPrice: {} });
  assert.deepEqual(result, { ok: true, stamp: { id: 's1', region: '목포시', date: '2026-12-07' }, items: [], address: '목포시 영산로 98' });
});
