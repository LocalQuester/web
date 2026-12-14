import type { NextRequest } from 'next/server';
import { forward } from '../forward';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return forward(request, `/guestbook/${encodeURIComponent(id)}`, { method: 'PATCH', body: await request.text() });
}
