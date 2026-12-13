
export const MAX_RECEIPT_SIDE = 2400;
const JPEG_QUALITY = 0.9;

export type ReceiptImage = { blob: Blob; url: string; width: number; height: number };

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

export function captureVideoFrame(video: HTMLVideoElement) {
  return toReceiptImage(video, video.videoWidth, video.videoHeight);
}

export async function loadImageFile(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    return await toReceiptImage(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}
