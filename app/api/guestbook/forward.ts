import { NextResponse, type NextRequest } from 'next/server';
import { getApiUrl } from '../../../lib/api-url';

export async function forward(request: NextRequest, path: string, init: RequestInit = {}) {
  const apiUrl = getApiUrl();
  const token = request.cookies.get('lq_session')?.value;
  if (!apiUrl) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const response = await fetch(new URL(path, apiUrl), {
    ...init,
    headers: { authorization: `Bearer ${token}`, ...(init.body ? { 'content-type': 'application/json' } : {}) },
    cache: 'no-store',
  }).catch(() => null);
  if (!response) return NextResponse.json({ error: 'unavailable' }, { status: 502 });
  return NextResponse.json(await response.json().catch(() => ({})), { status: response.status, headers: { 'Cache-Control': 'no-store' } });
}
