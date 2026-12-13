import type { Stamp } from '../stamps/stamp-data';

export type ScanFailure =
  | 'unreadable'
  | 'out-of-region'
  | 'duplicate'
  | 'invalid-image'
  | 'unauthorized'
  | 'network'
  | 'server';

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


const METROS = '서울|부산|대구|인천|광주|대전|울산|세종';
const METRO = new RegExp(`^(${METROS})(?:특별시|광역시|특별자치시|(?![가-힣]))\\s*`);
const DISTRICT = /^([가-힣]{1,4}?[구군])/;
const PROVINCE = /^(?:(?:강원|전북|제주)특별자치도|경기도|강원도|충청[남북]도|전라[남북]도|경상[남북]도|제주도|경기|강원|충[남북]|전[남북]|경[남북]|제주)\s*/;
const CITY_AFTER_PROVINCE = /^([가-힣]{1,4}?[시군])/;
const CITY = /^([가-힣]{1,4}[시군])(?![가-힣])/;

export function regionFromAddress(address: unknown): string | null {
  if (typeof address !== 'string') return null;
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

function at(value: unknown, ...path: Array<string | number>): unknown {
  return path.reduce<unknown>((v, key) => (v && typeof v === 'object' ? (v as Record<string | number, unknown>)[key] : undefined), value);
}
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const str = (value: unknown) => (typeof value === 'string' && value.trim()) || undefined;
const textOf = (field: unknown) => str(field) ?? str(at(field, 'text'));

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
  return { receipt, addresses: [data.address, ...addresses.map(field => str(at(field, 'formatted', 'value')) ?? textOf(field))] };
}

export function parseScanResult(body: unknown): ScanResult {
  if (body && typeof body === 'object') {
    const data = body as Record<string, unknown>;
    const stamp = data.stamp as Record<string, unknown> | undefined;
    if (data.ok === true && stamp && typeof stamp.id === 'string' && typeof stamp.date === 'string') {
      const { receipt, addresses } = readReceipt(data);
      const region = [...addresses, stamp.region].map(regionFromAddress).find(Boolean);
      if (!region) return { ok: false, reason: 'unreadable' };
      return { ok: true, stamp: { id: stamp.id, region, date: stamp.date }, ...receipt };
    }
    if (data.ok === false && isScanFailure(data.reason)) return { ok: false, reason: data.reason };
  }
  return { ok: false, reason: 'server' };
}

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
    if (result.ok && region?.split(' ').pop() === result.stamp.region) result.stamp.region = region;
    return result;
  } catch (error) {
    if (signal?.aborted) throw error;
    return { ok: false, reason: 'network' };
  }
}

