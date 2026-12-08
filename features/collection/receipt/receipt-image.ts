// 영수증 사진을 서버(OCR)로 보내기 좋은 JPEG로 만든다.
// 폰 사진은 1200만 화소가 넘어 전송이 느리므로, 글자가 읽히는 크기까지만 줄인다.

/** 긴 변 최대 길이(px). 영수증 글자를 읽기에 충분하고 전송은 가볍게 */
export const MAX_RECEIPT_SIDE = 2400;
const JPEG_QUALITY = 0.9;

export type ReceiptImage = { blob: Blob; url: string; width: number; height: number };

/** 비율을 유지하면서 긴 변이 max를 넘지 않게 줄인 크기. 작은 사진은 키우지 않는다 */
export function fitWithin(width: number, height: number, max = MAX_RECEIPT_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

async function toReceiptImage(source: CanvasImageSource, sourceWidth: number, sourceHeight: number): Promise<ReceiptImage> {
  const { width, height } = fitWithin(sourceWidth, sourceHeight);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas를 쓸 수 없어요');
  context.drawImage(source, 0, 0, width, height);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
  if (!blob) throw new Error('사진을 만들 수 없어요');
  return { blob, url: URL.createObjectURL(blob), width, height };
}

/** 카메라 화면의 지금 장면을 찍는다 */
export function captureVideoFrame(video: HTMLVideoElement) {
  return toReceiptImage(video, video.videoWidth, video.videoHeight);
}

/** 갤러리에서 고른 사진. 사진의 회전 정보(EXIF)는 브라우저가 반영해 준다 */
export async function loadImageFile(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    return await toReceiptImage(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}
