import { removeBackground, type Progress } from './background-removal';
import { canvasToBlob } from './capture';
import {
  fillEnclosedHoles, findUniformBackgroundColor, hasTransparentBackground, opaqueBounds, opaqueFraction,
  polygonCrop, removeUniformBackground, sharpenAlpha, type Point,
} from './cutout';

export type CutoutChoice = { polygon: Point[] | null } | 'gallery';
type Drawn = { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D };

const CHARACTER_MAX_SIZE = 1024;
const GALLERY_MAX_PIXELS = 50_000_000;
const DECODE_ERROR = '이미지를 읽지 못했어요. 다른 사진을 골라 주세요.';

function newCanvas(width: number, height: number): Drawn {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  return { canvas, context: canvas.getContext('2d', { willReadFrequently: true })! };
}
const pixelsOf = ({ canvas, context }: Drawn) => context.getImageData(0, 0, canvas.width, canvas.height);

export const nextPaint = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

function readImageSize(blob: Blob) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve({ width: image.naturalWidth, height: image.naturalHeight }); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error(DECODE_ERROR)); };
    image.src = url;
  });
}

export async function decodeToCanvas(source: Blob, maxSize = CHARACTER_MAX_SIZE) {
  const size = await readImageSize(source);
  if (!size.width || !size.height) throw new Error(DECODE_ERROR);
  if (size.width * size.height > GALLERY_MAX_PIXELS) throw new Error('해상도가 너무 큰 이미지예요. 더 작은 사진을 골라 주세요.');
  const scale = Math.min(1, maxSize / Math.max(size.width, size.height));
  const drawn = newCanvas(Math.max(1, Math.round(size.width * scale)), Math.max(1, Math.round(size.height * scale)));
  const bitmap = await createImageBitmap(source, { resizeWidth: drawn.canvas.width, resizeHeight: drawn.canvas.height, resizeQuality: 'high' });
  drawn.context.imageSmoothingQuality = 'high';
  drawn.context.drawImage(bitmap, 0, 0, drawn.canvas.width, drawn.canvas.height);
  bitmap.close();
  return drawn;
}

function progressReporter(show: (text: string) => void): Progress {
  let lastPercent = -1;
  return (key, current, total) => {
    if (key === 'compute:decode') show('배경을 지우고 있어요…');
    if (!key.startsWith('fetch:') || !total) return;
    const percent = Math.floor(current / total * 100);
    if (percent === lastPercent) return;
    lastPercent = percent;
    show(`배경 제거 모델 내려받는 중… ${percent}%\n(처음 한 번만 받아요)`);
  };
}

let worker: Worker | null = null;
let workerReady = false;
let workerFailed = false;
let jobId = 0;
export const backgroundWorkerFailed = () => workerFailed;
const WORKER_START_TIMEOUT = 10_000;
const WORKER_IDLE_TIMEOUT = 90_000;

export function stopBackgroundWorker() {
  worker?.terminate();
  worker = null;
  workerReady = false;
}

function removeInWorker(blob: Blob, progress: Progress) {
  return new Promise<Blob>((resolve, reject) => {
    worker ??= new Worker(new URL('./background-worker.ts', import.meta.url), { type: 'module' });
    const current = worker;
    const id = ++jobId;
    const timer = workerReady ? 0 : setTimeout(() => fail('배경 제거 워커가 응답하지 않아요.'), WORKER_START_TIMEOUT);
    let idle: ReturnType<typeof setTimeout> | undefined;
    const waitForProgress = () => {
      clearTimeout(idle);
      idle = setTimeout(() => fail('배경을 지우는 데 너무 오래 걸려요. 다시 시도해 주세요.', false), WORKER_IDLE_TIMEOUT);
    };
    const cleanup = () => {
      clearTimeout(timer);
      clearTimeout(idle);
      current.removeEventListener('message', onMessage);
      current.removeEventListener('error', onError);
      current.removeEventListener('messageerror', onError);
    };
    const reset = () => {
      cleanup();
      current.terminate();
      if (worker === current) [worker, workerReady] = [null, false];
    };
    const fail = (message: string, broken = true) => {
      reset();
      if (broken) workerFailed = true;
      reject(new Error(message));
    };
    const onMessage = ({ data }: MessageEvent) => {
      if (data.type === 'ready') {
        workerReady = true;
        return clearTimeout(timer);
      }
      if (data.id !== id) return;
      waitForProgress();
      if (data.type === 'progress') return progress(data.key, data.current, data.total);
      if (data.type === 'done') {
        cleanup();
        return resolve(data.blob);
      }
      reset();
      reject(new Error(data.message));
    };
    const onError = (event: Event) => fail((event as ErrorEvent).message || '배경 제거 워커를 시작하지 못했어요.');
    current.addEventListener('message', onMessage);
    current.addEventListener('error', onError);
    current.addEventListener('messageerror', onError);
    current.postMessage({ id, blob });
    waitForProgress();
  });
}

async function removeImageBackground(blob: Blob, show: (text: string) => void, beforeMainThread: () => Promise<void>) {
  if (!workerFailed && typeof Worker === 'function') {
    try {
      return await removeInWorker(blob, progressReporter(show));
    } catch (error) {
      if (!workerFailed) throw error;
      console.warn('워커에서 배경을 지우지 못해 메인 스레드로 다시 시도합니다.', error);
    }
  }
  await beforeMainThread();
  show('배경 제거 도구를 불러오고 있어요…');
  return removeBackground(blob, progressReporter(show));
}

export async function makeCharacter(original: Drawn, drawn: Point[] | null, show: (text: string) => void, beforeMainThread: () => Promise<void>) {
  show('캐릭터를 만들고 있어요…');
  await nextPaint();
  let work = original;
  let polygon: Point[] | null = null;
  if (drawn) {
    const crop = polygonCrop(drawn, original.canvas.width, original.canvas.height);
    work = newCanvas(crop.width, crop.height);
    work.context.drawImage(original.canvas, crop.left, crop.top, crop.width, crop.height, 0, 0, crop.width, crop.height);
    polygon = crop.polygon;
  }
  let result = work;
  const image = pixelsOf(work);
  if (!hasTransparentBackground(image)) {
    const background = findUniformBackgroundColor(image);
    if (background) {
      removeUniformBackground(image, background);
      work.context.putImageData(image, 0, 0);
    } else {
      const cutout = await removeImageBackground(await canvasToBlob(work.canvas, 'image/png'), show, beforeMainThread);
      show('캐릭터를 다듬고 있어요…');
      await nextPaint();
      result = await decodeToCanvas(cutout, Math.max(work.canvas.width, work.canvas.height));
      const cut = pixelsOf(result);
      sharpenAlpha(cut);
      fillEnclosedHoles(cut, image.data);
      result.context.putImageData(cut, 0, 0);
    }
  }
  if (polygon) {
    const { context } = result;
    context.globalCompositeOperation = 'destination-in';
    context.beginPath();
    polygon.forEach(([x, y], index) => (index === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
    context.closePath();
    context.fill();
    context.globalCompositeOperation = 'source-over';
  }
  const final = pixelsOf(result);
  const bounds = opaqueFraction(final) < 0.02 ? null : opaqueBounds(final);
  if (!bounds) throw new Error("캐릭터를 찾지 못했어요. 범위를 다시 그려 보세요.");
  const trimmed = newCanvas(bounds.width, bounds.height);
  trimmed.context.drawImage(result.canvas, bounds.left, bounds.top, bounds.width, bounds.height, 0, 0, bounds.width, bounds.height);
  return canvasToBlob(trimmed.canvas, 'image/png');
}
