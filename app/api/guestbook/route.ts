import type { NextRequest } from 'next/server';
import { forward } from './forward';

export function GET(request: NextRequest) {
  return forward(request, `/guestbook${request.nextUrl.search}`);
}

export async function POST(request: NextRequest) {
  return forward(request, '/guestbook', { method: 'POST', body: await request.text() });
}
