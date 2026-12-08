// 영수증 스캔 요청과 응답의 약속. 웹 API 라우트(/api/receipts/scan)와 api 서버가 같은 모양을 쓴다.
import type { Stamp } from '../stamps/stamp-data';

/** 스캔에 실패한 이유 */
export type ScanFailure =
  | 'unreadable'      // OCR이 가게 정보·주소를 읽지 못함
  | 'out-of-region'   // 여행지 지역의 가게가 아님
  | 'duplicate'       // 이미 스탬프를 받은 영수증 (사업자번호 + 결제 날짜 + 시간)
  | 'invalid-image'   // 사진 파일이 아니거나 너무 큼
  | 'unauthorized'    // 로그인 필요
  | 'network'         // 인터넷 연결 문제
  | 'server';         // 그 밖의 서버 문제

export type ScanResult =
  | { ok: true; stamp: Stamp; storeName: string }
  | { ok: false; reason: ScanFailure };

const FAILURE_MESSAGES: Record<ScanFailure, string> = {
  'unreadable': '영수증 글자를 읽지 못했어요.\n밝은 곳에서 영수증 전체가 보이게 찍어 주세요.',
  'out-of-region': '여행지 지역에서 받은 영수증이 아니에요.',
  'duplicate': '이미 스탬프를 받은 영수증이에요.',
  'invalid-image': '사진 파일을 확인해 주세요.',
  'unauthorized': '로그인한 뒤 다시 시도해 주세요.',
  'network': '인터넷 연결을 확인해 주세요.',
  'server': '잠시 후 다시 시도해 주세요.',
};

export function failureMessage(reason: ScanFailure) {
  return FAILURE_MESSAGES[reason];
}

function isScanFailure(value: unknown): value is ScanFailure {
  return typeof value === 'string' && value in FAILURE_MESSAGES;
}

/** 서버 응답을 확인해서 ScanResult로. 모양이 이상하면 서버 문제로 본다 */
export function parseScanResult(body: unknown): ScanResult {
  if (body && typeof body === 'object') {
    const data = body as Record<string, unknown>;
    const stamp = data.stamp as Record<string, unknown> | undefined;
    if (data.ok === true && stamp && typeof stamp.id === 'string' && typeof stamp.region === 'string' && typeof stamp.date === 'string') {
      return { ok: true, stamp: { id: stamp.id, region: stamp.region, date: stamp.date }, storeName: typeof data.storeName === 'string' ? data.storeName : '' };
    }
    if (data.ok === false && isScanFailure(data.reason)) return { ok: false, reason: data.reason };
  }
  return { ok: false, reason: 'server' };
}

/** 영수증 사진을 웹 API 라우트로 보낸다. mock은 개발용 가짜 응답 종류 */
export async function scanReceipt(image: Blob, { signal, mock }: { signal?: AbortSignal; mock?: string | null } = {}): Promise<ScanResult> {
  const form = new FormData();
  form.append('image', image, 'receipt.jpg');
  const query = mock ? `?mock=${encodeURIComponent(mock)}` : '';
  try {
    const response = await fetch(`/api/receipts/scan${query}`, { method: 'POST', body: form, signal });
    return parseScanResult(await response.json().catch(() => null));
  } catch (error) {
    if (signal?.aborted) throw error;
    return { ok: false, reason: 'network' };
  }
}

/**
 * 서버는 진행률을 알려 주지 않으므로 기다리는 동안 보여 줄 진행률(%)을 만든다.
 * 처음엔 빠르게, 점점 느리게 90%에 다가가고, 결과가 오면 100%로 채운다
 */
export function waitingProgress(elapsedMs: number) {
  return Math.round(90 * (1 - Math.exp(-elapsedMs / 2500)));
}
