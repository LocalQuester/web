import { NextResponse, type NextRequest } from 'next/server';
import { getApiUrl } from '../../../../lib/api-url';

export async function POST(request: NextRequest) {
  const apiUrl = getApiUrl();
  const token = request.cookies.get('lq_session')?.value;
  if (!apiUrl) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const response = await fetch(new URL('/passport/stamps', apiUrl), {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: await request.text(),
    cache: 'no-store',
  }).catch(() => null);
  if (!response) return NextResponse.json({ error: 'unavailable' }, { status: 502 });
  return NextResponse.json(await response.json().catch(() => ({})), { status: response.status, headers: { 'Cache-Control': 'no-store' } });
}
