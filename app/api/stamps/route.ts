import { NextResponse, type NextRequest } from 'next/server';
import { getApiUrl } from '../../../lib/api-url';

export async function GET(request: NextRequest) {
  const apiUrl = getApiUrl();
  const token = request.cookies.get('lq_session')?.value;
  if (!apiUrl || !token) return NextResponse.json({ stamps: null }, { status: 503 });
  const response = await fetch(new URL('/stamps', apiUrl), { headers: { authorization: `Bearer ${token}` }, cache: 'no-store' }).catch(() => null);
  if (!response?.ok) return NextResponse.json({ stamps: null }, { status: response?.status ?? 502 });
  return NextResponse.json(await response.json(), { headers: { 'Cache-Control': 'no-store' } });
}