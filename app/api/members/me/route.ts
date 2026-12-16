import { NextResponse, type NextRequest } from 'next/server';
import { getApiUrl } from '../../../../lib/api-url';

export async function PATCH(request: NextRequest) {
  const apiUrl = getApiUrl();
  const token = request.cookies.get('lq_session')?.value;
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!apiUrl) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const response = await fetch(new URL('/members/me', apiUrl), {
    method: 'PATCH',
    body: await request.text(),
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!response) return NextResponse.json({ error: 'unavailable' }, { status: 502 });
  return NextResponse.json(await response.json().catch(() => ({})), { status: response.status, headers: { 'Cache-Control': 'no-store' } });
}
