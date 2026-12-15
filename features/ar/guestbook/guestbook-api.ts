import type { CloudPosition } from './cloud';
import type { GuestbookMessage } from './guestbook-data';

export type SaveResult =
  | { ok: true; message: GuestbookMessage }
  | { ok: false; reason: 'unauthorized' | 'daily-limit' | 'forbidden-word' | 'failed' | 'cooldown' };

export async function loadGuestbook(spot: string | null): Promise<GuestbookMessage[] | null> {
  const response = await fetch(`/api/guestbook${spot ? `?spot=${encodeURIComponent(spot)}` : ''}`, { cache: 'no-store' }).catch(() => null);
  if (response?.status === 503 || response?.status === 401) return null;
  const body = response?.ok ? await response.json().catch(() => null) : null;
  return Array.isArray(body?.messages) ? body.messages : [];
}

async function save(url: string, method: string, payload: object): Promise<SaveResult> {
  const response = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }).catch(() => null);
  if (response?.status === 401) return { ok: false, reason: 'unauthorized' };
  const body = await response?.json().catch(() => null);
  if (response?.ok && body?.message) return { ok: true, message: body.message };
  if (body?.error === 'daily_limit') return { ok: false, reason: 'daily-limit' };
  if (body?.error === 'cooldown') return { ok: false, reason: 'cooldown' };
  if (body?.error === 'unavailable_word') return { ok: false, reason: 'forbidden-word' };
  return { ok: false, reason: 'failed' };
}

export function createGuestbookMessage(spot: string, text: string, color: string, position: CloudPosition) {
  return save('/api/guestbook', 'POST', { spot, text, color, ...position });
}

export function editGuestbookMessage(id: string, text: string, color: string) {
  return save(`/api/guestbook/${encodeURIComponent(id)}`, 'PATCH', { text, color });
}
