import { NextResponse, type NextRequest } from 'next/server';
import { getApiUrl } from '../../../lib/api-url';

async function forward(request: NextRequest, init: RequestInit = {}) {
  const apiUrl = getApiUrl();
  const token = request.cookies.get('lq_session')?.value;
  if (!apiUrl) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const response = await fetch(new URL('/resident-cards', apiUrl), {
    ...init,
    headers: { authorization: `Bearer ${token}`, ...(init.body ? { 'content-type': 'application/json' } : {}) },
    cache: 'no-store',
  }).catch(() => null);
  if (!response) return NextResponse.json({ error: 'unavailable' }, { status: 502 });
  return NextResponse.json(await response.json().catch(() => ({})), { status: response.status, headers: { 'Cache-Control': 'no-store' } });
}

export function GET(request: NextRequest) {
  return forward(request);
}

export async function POST(request: NextRequest) {
  return forward(request, { method: 'POST', body: await request.text() });
}