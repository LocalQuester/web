// 영수증 스캔 요청과 응답의 약속. 웹 API 라우트(/api/receipts/scan)와 api 서버가 같은 모양을 쓴다.
import type { Stamp } from '../stamps/stamp-data';

/** 스캔에 실패한 이유 */
export type ScanFailure =
  | 'unreadable'      // OCR이 가게 정보·주소(시·군)를 읽지 못함
  | 'out-of-region'   // 여행지 지역의 가게가 아님
  | 'duplicate'       // 이미 스탬프를 받은 영수증 (사업자번호 + 결제 날짜 + 시간)
  | 'invalid-image'   // 사진 파일이 아니거나 너무 큼
  | 'unauthorized'    // 로그인 필요
  | 'network'         // 인터넷 연결 문제
  | 'server';         // 그 밖의 서버 문제

/** 영수증에서 읽은 내용. OCR이 못 읽은 항목은 빠진다(지어내지 않는다) */
export type ReceiptInfo = {
  storeName?: string;
  items: { name: string; price?: string }[];
  total?: string;
  tax?: string;
  bizNum?: string;
  address?: string;
};

export type ScanResult =
  | ({ ok: true; stamp: Stamp } & ReceiptInfo)
  | { ok: false; reason: ScanFailure };

const FAILURES: readonly string[] = ['unreadable', 'out-of-region', 'duplicate', 'invalid-image', 'unauthorized', 'network', 'server'];

function isScanFailure(value: unknown): value is ScanFailure {
  return typeof value === 'string' && FAILURES.includes(value);
}

// ── 스탬프 지역: 영수증 가게 주소에서 시·군·구를 뽑는다 ──

// 특별시·광역시는 자치구·군까지 쓴다 (인구감소지역에 부산 영도구, 대구 군위군 같은 구·군이 있다). 세종은 구가 없어 "세종시"
const METROS = '서울|부산|대구|인천|광주|대전|울산|세종';
const METRO = new RegExp(`^(${METROS})(?:특별시|광역시|특별자치시|(?![가-힣]))\\s*`);
// 시 다음의 구·군: 가장 짧게 맞춰서 "성북구보문로"처럼 붙어 있어도 "성북구"만
const DISTRICT = /^([가-힣]{1,4}?[구군])/;
// 도 (긴 이름부터, 줄임말 포함)
const PROVINCE = /^(?:(?:강원|전북|제주)특별자치도|경기도|강원도|충청[남북]도|전라[남북]도|경상[남북]도|제주도|경기|강원|충[남북]|전[남북]|경[남북]|제주)\s*/;
// 도 다음의 시·군: 가장 짧게 맞춰서 "목포시용해동"처럼 붙어 있어도 "목포시"만
const CITY_AFTER_PROVINCE = /^([가-힣]{1,4}?[시군])/;
// 도 없이 시·군부터 쓴 주소: 뒤에 한글이 바로 붙지 않아야 한다 ("목포시 용해동")
const CITY = /^([가-힣]{1,4}[시군])(?![가-힣])/;

/**
 * 한국 주소에서 스탬프 지역(도의 시·군, 특별시·광역시의 구·군)을 뽑는다. 못 찾으면 null.
 * "전라남도 목포시 …" → 목포시, "경상남도 창원시 의창구 …" → 창원시, "서울특별시 성북구 …" → 성북구, "세종특별자치시 …" → 세종시
 */
export function regionFromAddress(address: unknown): string | null {
  if (typeof address !== 'string') return null;
  // 맨 앞이나 한글이 아닌 글자(띄어쓰기·우편번호 등) 바로 뒤에서 지역 이름이 시작한다
  for (const match of address.matchAll(/(^|[^가-힣])[가-힣]/g)) {
    const text = address.slice(match.index + match[1].length);
    const metro = METRO.exec(text);
    if (metro) return (metro[1] !== '세종' && DISTRICT.exec(text.slice(metro[0].length))?.[1]) || `${metro[1]}시`;
    const province = PROVINCE.exec(text);
    const city = CITY.exec(text) ?? (province && CITY_AFTER_PROVINCE.exec(text.slice(province[0].length)));
    if (city) return city[1];
  }
  return null;
}

/** 객체 안쪽 값 꺼내기: at(data, 'images', 0, 'receipt') */
function at(value: unknown, ...path: Array<string | number>): unknown {
  return path.reduce<unknown>((v, key) => (v && typeof v === 'object' ? (v as Record<string | number, unknown>)[key] : undefined), value);
}
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const str = (value: unknown) => (typeof value === 'string' && value.trim()) || undefined;
/** 글자 또는 CLOVA 필드 { text } */
const textOf = (field: unknown) => str(field) ?? str(at(field, 'text'));

/**
 * 영수증 내용과 가게 주소 후보. api가 보낸 평평한 값(storeName, items, total …)을 먼저 쓰고,
 * 없으면 CLOVA 영수증 응답(images[0].receipt.result, 또는 result를 그대로 보낸 경우)에서 읽는다
 */
function readReceipt(data: Record<string, unknown>) {
  const result = at(data, 'images', 0, 'receipt', 'result') ?? data;
  const store = at(result, 'storeInfo');
  const addresses = list(at(store, 'addresses'));
  const flatItems = list(data.items);
  const items = (flatItems.length ? flatItems : list(at(result, 'subResults')).flatMap(sub => list(at(sub, 'items')))).flatMap(item => {
    const name = textOf(at(item, 'name'));
    const price = textOf(at(item, 'price')) ?? textOf(at(item, 'price', 'price'));
    return name ? [price ? { name, price } : { name }] : [];
  });
  const fields = {
    storeName: str(data.storeName) ?? textOf(at(store, 'name')),
    total: textOf(data.total) ?? textOf(at(result, 'totalPrice', 'price')),
    tax: textOf(data.tax) ?? textOf(at(result, 'vatPrice')) ?? textOf(at(result, 'vatPrice', 'price')) ?? textOf(at(result, 'subTotal', 0, 'taxPrice', 0)),
    bizNum: textOf(data.bizNum) ?? textOf(at(store, 'bizNum')),
    address: str(data.address) ?? addresses.map(textOf).find(Boolean),
  };
  const receipt: ReceiptInfo = { ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value)), items };
  // 스탬프 지역을 찾을 가게 주소: address(글자)와 storeInfo.addresses[{ text, formatted: { value } }]
  return { receipt, addresses: [data.address, ...addresses.map(field => str(at(field, 'formatted', 'value')) ?? textOf(field))] };
}

/** 서버 응답을 확인해서 ScanResult로. 모양이 이상하면 서버 문제로 본다 */
export function parseScanResult(body: unknown): ScanResult {
  if (body && typeof body === 'object') {
    const data = body as Record<string, unknown>;
    const stamp = data.stamp as Record<string, unknown> | undefined;
    if (data.ok === true && stamp && typeof stamp.id === 'string' && typeof stamp.date === 'string') {
      const { receipt, addresses } = readReceipt(data);
      // 스탬프 지역은 영수증 가게 주소의 시·군. 시·군을 못 읽으면 OCR 실패와 같이 보고 스탬프를 주지 않는다
      const region = [...addresses, stamp.region].map(regionFromAddress).find(Boolean);
      if (!region) return { ok: false, reason: 'unreadable' };
      return { ok: true, stamp: { id: stamp.id, region, date: stamp.date }, ...receipt };
    }
    if (data.ok === false && isScanFailure(data.reason)) return { ok: false, reason: data.reason };
  }
  return { ok: false, reason: 'server' };
}

/** 영수증 사진을 웹 API 라우트로 보낸다. mock은 개발용 가짜 응답 종류 */
export async function scanReceipt(image: Blob, { signal, mock, region }: { signal?: AbortSignal; mock?: string | null; region?: string } = {}): Promise<ScanResult> {
  const form = new FormData();
  form.append('image', image, 'receipt.jpg');
  const params = new URLSearchParams();
  if (mock) params.set('mock', mock);
  if (region) params.set('region', region);
  const query = params.size ? `?${params}` : '';
  try {
    const response = await fetch(`/api/receipts/scan${query}`, { method: 'POST', body: form, signal });
    const result = parseScanResult(await response.json().catch(() => null));
    // 주소에서는 '고성군'까지만 읽힌다. 요청한 지역이면 서버와 같은 이름('강원 고성군')으로 맞춘다
    if (result.ok && region?.split(' ').pop() === result.stamp.region) result.stamp.region = region;
    return result;
  } catch (error) {
    if (signal?.aborted) throw error;
    return { ok: false, reason: 'network' };
  }
}

