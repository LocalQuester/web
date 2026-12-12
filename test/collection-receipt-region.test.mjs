import assert from 'node:assert/strict';
import test from 'node:test';
import { parseScanResult, regionFromAddress } from '../features/collection/receipt/receipt-api.ts';
import { parseStamps, withStamp } from '../features/collection/stamps/stamp-data.ts';

test('도 + 시·군 주소에서 시·군을 뽑는다', () => {
  assert.equal(regionFromAddress('전라남도 목포시 영산로 98'), '목포시');
  assert.equal(regionFromAddress('강원특별자치도 양구군 양구읍 중앙로 45'), '양구군');
  assert.equal(regionFromAddress('경상남도 하동군 화개면 쌍계로 12'), '하동군');
  assert.equal(regionFromAddress('제주특별자치도 서귀포시 중앙로 1'), '서귀포시');
});

test('구가 있는 시는 시까지만 쓴다', () => {
  assert.equal(regionFromAddress('경상남도 창원시 의창구 중앙대로 10'), '창원시');
  assert.equal(regionFromAddress('충청북도 청주시 상당구 상당로 1'), '청주시');
});

test('특별시·광역시는 구·군을 쓰고, 구가 없는 세종은 세종시', () => {
  assert.equal(regionFromAddress('서울특별시 성북구 보문로34길 60'), '성북구');
  assert.equal(regionFromAddress('부산광역시 영도구 태종로 1'), '영도구');
  assert.equal(regionFromAddress('대구광역시 군위군 군위읍 1'), '군위군');
  assert.equal(regionFromAddress('부산광역시 기장군 기장읍 1'), '기장군');
  assert.equal(regionFromAddress('인천광역시 미추홀구 1'), '미추홀구');
  assert.equal(regionFromAddress('서울 강남구 테헤란로 1'), '강남구');
  assert.equal(regionFromAddress('서울특별시성북구보문로 60'), '성북구');
  assert.equal(regionFromAddress('세종특별자치시 한누리대로 2130'), '세종시');
});

test('줄임말·붙여 쓴 주소·앞에 붙은 글자도 읽는다', () => {
  assert.equal(regionFromAddress('전남 목포시 영산로 98'), '목포시');
  assert.equal(regionFromAddress('경기 광주시 오포읍 1'), '광주시');
  assert.equal(regionFromAddress('전라남도목포시용해동 1'), '목포시');
  assert.equal(regionFromAddress('주소: (58750) 전라남도 목포시 영산로 98'), '목포시');
  assert.equal(regionFromAddress('목포시 영산로 98'), '목포시');
  assert.equal(regionFromAddress('  강원도   양구군  '), '양구군');
});

test('주소가 없거나 시·군을 모르면 null', () => {
  assert.equal(regionFromAddress(''), null);
  assert.equal(regionFromAddress(null), null);
  assert.equal(regionFromAddress(undefined), null);
  assert.equal(regionFromAddress(42), null);
  assert.equal(regionFromAddress('영산로 98 1층'), null);
  assert.equal(regionFromAddress('세종대로 110'), null);
  assert.equal(regionFromAddress('GS25 목포역점'), null);
});

test('CLOVA 영수증 필드(storeInfo.addresses)의 주소도 읽는다', () => {
  const region = body => { const result = parseScanResult({ ok: true, stamp: { id: 's', date: '2026-12-07' }, ...body }); return result.ok ? result.stamp.region : null; };
  assert.equal(region({ storeInfo: { addresses: [{ text: '경남 하동군 화개면', formatted: { value: '' } }] } }), '하동군');
  assert.equal(region({ storeInfo: { addresses: [{ text: 'x', formatted: { value: '강원특별자치도 양구군' } }] } }), '양구군');
  assert.equal(region({ storeInfo: { addresses: [null] } }), null);
});

test('스캔 성공 응답의 스탬프 지역은 영수증 가게 주소의 시·군이다', () => {
  const ok = parseScanResult({ ok: true, stamp: { id: 's1', region: '', date: '2026-12-07' }, storeName: '식당', address: '강원특별자치도 양구군 양구읍 중앙로 45' });
  assert.deepEqual(ok, { ok: true, stamp: { id: 's1', region: '양구군', date: '2026-12-07' }, storeName: '식당', address: '강원특별자치도 양구군 양구읍 중앙로 45', items: [] });
  // 주소가 서버 지역 이름보다 먼저다 (목포시로 고정돼 있던 값을 덮어쓴다)
  const fromAddress = parseScanResult({ ok: true, stamp: { id: 's2', region: '목포시', date: '2026-12-07' }, address: '경상남도 창원시 의창구 1' });
  assert.equal(fromAddress.ok && fromAddress.stamp.region, '창원시');
});

test('가게 주소에서 시·군을 못 찾으면 OCR 실패로 보고 스탬프를 주지 않는다', () => {
  const noAddress = parseScanResult({ ok: true, stamp: { id: 's1', region: '', date: '2026-12-07' } });
  assert.deepEqual(noAddress, { ok: false, reason: 'unreadable' });
  const unknown = parseScanResult({ ok: true, stamp: { id: 's1', date: '2026-12-07' }, address: '영산로 98 1층' });
  assert.deepEqual(unknown, { ok: false, reason: 'unreadable' });
});

test('지역이 빈 스탬프는 저장하지도, 읽지도 않는다', () => {
  assert.equal(withStamp([], { id: 'a', region: '', date: '2026-12-07' }).length, 0);
  assert.equal(withStamp([], { id: 'a', region: '   ', date: '2026-12-07' }).length, 0);
  assert.deepEqual(parseStamps(JSON.stringify([{ id: 'a', region: '', date: '2026-12-07' }, { id: 'b', region: '양구군', date: '2026-12-07' }])), [{ id: 'b', region: '양구군', date: '2026-12-07' }]);
});
