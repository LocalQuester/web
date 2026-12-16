const VIDEO_MAX_WIDTH = 1080;

export function captureSize(width: number, height: number, forVideo: boolean) {
  const scale = forVideo ? Math.min(1, VIDEO_MAX_WIDTH / width) : 1;
  return { width: Math.round(width * scale) & ~1, height: Math.round(height * scale) & ~1 };
}

export function captureFileName(mimeType: string, date = new Date()) {
  const stamp = date.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const extension = mimeType.startsWith('image/') ? 'jpg' : mimeType.includes('mp4') ? 'mp4' : 'webm';
  return `localquester-${stamp}.${extension}`;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(
    (blob) => (blob ? resolve(blob) : reject(new Error('이미지를 만들지 못했어요.'))), type, quality));
}

export const canRecord = () => typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;

export function requestMicrophone() {
  return navigator.mediaDevices?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).catch(() => null) ?? Promise.resolve(null);
}

export function startRecorder(width: number, height: number, audio: MediaStream | null, onStop: (blob: Blob | null, type: string) => void) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const mimeType = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
    .find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
  const chunks: Blob[] = [];
  const stream = canvas.captureStream(30);
  audio?.getAudioTracks().forEach((track) => stream.addTrack(track));
  const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), videoBitsPerSecond: 8_000_000 });
  recorder.addEventListener('dataavailable', (event) => { if (event.data.size) chunks.push(event.data); });
  recorder.addEventListener('stop', () => {
    audio?.getTracks().forEach((track) => track.stop());
    const type = recorder.mimeType || mimeType || 'video/webm';
    onStop(chunks.length ? new Blob(chunks, { type }) : null, type);
  }, { once: true });
  recorder.start();
  return { canvas, stop: () => { if (recorder.state !== 'inactive') recorder.stop(); } };
}
