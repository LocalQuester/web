import type { Coords } from './passport-types';

const GOOD_ACCURACY_M = 50;

export type LocateFailure = 'denied' | 'unavailable' | 'timeout' | 'insecure';

export function getCurrentCoords(): Promise<{ ok: true; coords: Coords } | { ok: false; reason: LocateFailure }> {
  if (!window.isSecureContext) return Promise.resolve({ ok: false, reason: 'insecure' });
  if (!('geolocation' in navigator)) return Promise.resolve({ ok: false, reason: 'unavailable' });
  return new Promise((resolve) => {
    let best: Coords | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
      resolve(best ? { ok: true, coords: best } : { ok: false, reason: 'timeout' });
    };
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (!best || coords.accuracy < best.accuracy) best = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
        if (best.accuracy <= GOOD_ACCURACY_M) finish();
        else timer ??= setTimeout(finish, 12_000);
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED || !best) {
          navigator.geolocation.clearWatch(watchId);
          clearTimeout(timer);
          resolve({ ok: false, reason: error.code === error.PERMISSION_DENIED ? 'denied' : error.code === error.TIMEOUT ? 'timeout' : 'unavailable' });
        }
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
    );
  });
}

export async function locationPermission(): Promise<PermissionState> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state;
  } catch {
    return 'prompt';
  }
}
