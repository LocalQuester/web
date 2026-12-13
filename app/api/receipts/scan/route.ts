import { NextRequest, NextResponse } from 'next/server';
import { getApiUrl } from '../../../../lib/api-url';
import type { ScanResult } from '../../../../features/collection/receipt/receipt-api';
import { getCourseRegions, stampRegionName } from '../../../../features/collection/resident-card/regions';

// 영수증 스캔 중계: 웹 화면 → 여기 → api 서버(/receipts/scan) → CLOVA OCR.
// OCR 비밀 키는 api 서버에만 있다. 여기서는 사진 확인과 로그인 토큰 전달만 한다.

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const isDevelopment = process.env.NODE_ENV !== 'production';

function reply(result: ScanResult, status: number) {
  return NextResponse.json(result, { status, headers: { 'Cache-Control': 'no-store' } });
}

// 개발용 가짜 영수증. 스탬프 지역(시·군)은 화면 쪽에서 가게 주소를 읽어 정한다
const MOCK_RECEIPTS = [
  {
    storeName: 'GS25 목포역점', bizNum: '411-85-12345', address: '전라남도 목포시 영산로 98',
    items: [{ name: '삼각김밥 참치마요', price: '1,500' }, { name: '바나나우유', price: '1,700' }, { name: '생수 500ml', price: '950' }],
    tax: '377', total: '4,150',
  },
  {
    storeName: '강릉 순두부', bizNum: '226-12-34567', address: '강원특별자치도 강릉시 초당순두부길 77',
    items: [{ name: '순두부백반', price: '11,000' }, { name: '모두부', price: '9,000' }],
    tax: '1,818', total: '20,000',
  },
  {
    storeName: '해운대 국밥', bizNum: '617-23-45678', address: '부산광역시 해운대구 해운대해변로 22',
    items: [{ name: '돼지국밥', price: '10,000' }, { name: '수육 小', price: '15,000' }, { name: '공기밥', price: '1,000' }],
    tax: '2,364', total: '26,000',
  },
];

/** 개발용 가짜 응답. api 서버가 아직 없을 때 화면을 확인하려고 쓴다 (?mock=fail|region|duplicate). region이 있으면 그 지역 가게로 바꾼다 */
async function mockScan(kind: string | null, region: string | null) {
  await new Promise(resolve => setTimeout(resolve, 1800));
  if (kind === 'fail') return reply({ ok: false, reason: 'unreadable' }, 422);
  if (kind === 'region') return reply({ ok: false, reason: 'out-of-region' }, 422);
  if (kind === 'duplicate') return reply({ ok: false, reason: 'duplicate' }, 409);
  const date = new Date().toISOString().slice(0, 10);
  const sample = MOCK_RECEIPTS[Math.floor(Date.now() / 1000) % MOCK_RECEIPTS.length];
  const place = getCourseRegions().find(r => stampRegionName(r.id) === region);
  // 예: '전라남도 목포시 영산로 98' → '서울 성북구 영산로 98'
  const receipt = place && region ? { ...sample, address: `${place.province} ${region.split(' ').pop()} ${sample.address.split(' ').slice(2).join(' ')}` } : sample;
  return NextResponse.json({ ok: true, stamp: { id: `mock-${Date.now()}`, region: '', date }, ...receipt }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const image = form?.get('image');
  if (!(image instanceof Blob) || !IMAGE_TYPES.includes(image.type) || image.size > MAX_IMAGE_BYTES) {
    return reply({ ok: false, reason: 'invalid-image' }, 400);
  }

  const mock = request.nextUrl.searchParams.get('mock');
  const region = request.nextUrl.searchParams.get('region');
  const mockRegion = region?.split(',')[0].trim() || null;
  const apiUrl = getApiUrl();
  if (isDevelopment && (mock !== null || !apiUrl)) return mockScan(mock, mockRegion);
  if (!apiUrl) return reply({ ok: false, reason: 'server' }, 503);

  const token = request.cookies.get('lq_session')?.value;
  if (!token) return reply({ ok: false, reason: 'unauthorized' }, 401);

  const body = new FormData();
  body.append('image', image, 'receipt.jpg');
  try {
    const target = new URL('/receipts/scan', apiUrl);
    if (region) target.searchParams.set('region', region);
    const response = await fetch(target, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
    // api에 아직 기능이 없으면(404) 개발 중에는 가짜 응답으로 대신한다
    if (response.status === 404 && isDevelopment) return mockScan(null, mockRegion);
    const result = await response.json().catch(() => ({ ok: false, reason: 'server' }));
    return NextResponse.json(result, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return reply({ ok: false, reason: 'server' }, 502);
  }
}
