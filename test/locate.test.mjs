import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { getCurrentCoords } from '../features/collection/passport/locate.ts';

function fakeGeolocation() {
  const geo = { cleared: 0 };
  geo.watchPosition = (success, error) => { geo.success = success; geo.error = error; return 1; };
  geo.clearWatch = () => { geo.cleared++; };
  globalThis.window = { isSecureContext: true };
  Object.defineProperty(globalThis, 'navigator', { value: { geolocation: geo }, configurable: true });
  return geo;
}

const position = (accuracy) => ({ coords: { latitude: 37.5, longitude: 127, accuracy } });
const geoError = (code) => ({ code, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });

test('50m 이내 위치가 오면 바로 끝낸다', async () => {
  const geo = fakeGeolocation();
  const result = getCurrentCoords();
  geo.success(position(30));
  assert.deepEqual(await result, { ok: true, coords: { lat: 37.5, lng: 127, accuracy: 30 } });
  assert.equal(geo.cleared, 1);
});

test('12초는 첫 위치부터 재고, 위치를 받은 뒤 오류가 와도 가장 정확한 값을 쓴다', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const geo = fakeGeolocation();
    let settled = false;
    const result = getCurrentCoords().then((value) => { settled = true; return value; });
    mock.timers.tick(20_000);
    geo.success(position(300));
    geo.success(position(120));
    geo.error(geoError(3));
    mock.timers.tick(11_999);
    await Promise.resolve();
    assert.equal(settled, false);
    mock.timers.tick(1);
    assert.deepEqual(await result, { ok: true, coords: { lat: 37.5, lng: 127, accuracy: 120 } });
    assert.equal(geo.cleared, 1);
  } finally {
    mock.timers.reset();
  }
});

test('권한을 거부하면 denied', async () => {
  const geo = fakeGeolocation();
  const result = getCurrentCoords();
  geo.error(geoError(1));
  assert.deepEqual(await result, { ok: false, reason: 'denied' });
  assert.equal(geo.cleared, 1);
});
