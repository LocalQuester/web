import { NextRequest, NextResponse } from 'next/server';
import { getApiUrl } from '../../../../lib/api-url';
import type { ScanResult } from '../../../../features/collection/receipt/receipt-api';

// 영수증 스캔 중계: 웹 화면 → 여기 → api 서버(/receipts/scan) → CLOVA OCR.
// OCR 비밀 키는 api 서버에만 있다. 여기서는 사진 확인과 로그인 토큰 전달만 한다.

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const isDevelopment = process.env.NODE_ENV !== 'production';

function reply(result: ScanResult, status: number) {
  return NextResponse.json(result, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** 개발용 가짜 응답. api 서버가 아직 없을 때 화면을 확인하려고 쓴다 (?mock=fail|region|duplicate) */
async function mockScan(kind: string | null) {
  await new Promise(resolve => setTimeout(resolve, 1800));
  if (kind === 'fail') return reply({ ok: false, reason: 'unreadable' }, 422);
  if (kind === 'region') return reply({ ok: false, reason: 'out-of-region' }, 422);
  if (kind === 'duplicate') return reply({ ok: false, reason: 'duplicate' }, 409);
  const date = new Date().toISOString().slice(0, 10);
  return reply({ ok: true, stamp: { id: `mock-${Date.now()}`, region: '목포시', date }, storeName: 'GS25 목포역점' }, 200);
}

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const image = form?.get('image');
  if (!(image instanceof Blob) || !IMAGE_TYPES.includes(image.type) || image.size > MAX_IMAGE_BYTES) {
    return reply({ ok: false, reason: 'invalid-image' }, 400);
  }

  const mock = request.nextUrl.searchParams.get('mock');
  const apiUrl = getApiUrl();
  if (isDevelopment && (mock !== null || !apiUrl)) return mockScan(mock);
  if (!apiUrl) return reply({ ok: false, reason: 'server' }, 503);

  const token = request.cookies.get('lq_session')?.value;
  if (!token) return reply({ ok: false, reason: 'unauthorized' }, 401);

  const body = new FormData();
  body.append('image', image, 'receipt.jpg');
  try {
    const response = await fetch(new URL('/receipts/scan', apiUrl), {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
    // api에 아직 기능이 없으면(404) 개발 중에는 가짜 응답으로 대신한다
    if (response.status === 404 && isDevelopment) return mockScan(null);
    const result = await response.json().catch(() => ({ ok: false, reason: 'server' }));
    return NextResponse.json(result, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return reply({ ok: false, reason: 'server' }, 502);
  }
}
