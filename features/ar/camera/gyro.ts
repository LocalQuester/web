import { GYRO_VERTICAL_FOV, gyroCameraMatrix, gyroFloorHit, multiply, perspective, placeCharacter, type Orientation } from './math';
import type { Renderer, Scene } from './renderer';

const ORIGIN = { x: 0, y: 0, z: 0 };

export function requestOrientationPermission(): Promise<string> {
  const event = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
  if (typeof event?.requestPermission !== 'function') return Promise.resolve('granted');
  return event.requestPermission().catch(() => 'denied');
}

export function startGyro({ renderer, scene, canvas, video, onFrame }: {
  renderer: Renderer; scene: Scene; canvas: HTMLCanvasElement; video: HTMLVideoElement; onFrame: () => void;
}) {
  let orientation: Orientation | null = null;
  let camera: Float32Array | null = null;
  const onOrientation = (event: DeviceOrientationEvent) => {
    if (event.alpha === null && event.beta === null) return;
    orientation = { alpha: event.alpha ?? 0, beta: event.beta ?? 0, gamma: event.gamma ?? 0 };
  };
  window.addEventListener('deviceorientation', onOrientation);

  const floorHit = (clientX: number, clientY: number) => {
    if (!camera) return null;
    const rect = canvas.getBoundingClientRect();
    return gyroFloorHit(camera, ((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2, rect.width / rect.height);
  };

  let frameId = 0;
  const render = (time: number) => {
    frameId = requestAnimationFrame(render);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    camera = gyroCameraMatrix(orientation ?? { alpha: 0, beta: 70, gamma: 0 }, screen.orientation?.angle ?? window.orientation ?? 0);
    if (!scene.placed && video.videoWidth) {
      const rect = canvas.getBoundingClientRect();
      scene.placed = placeCharacter(null, floorHit(rect.left + rect.width / 2, rect.top + rect.height * 0.6)!, ORIGIN);
    }
    renderer.beginFrame(null);
    renderer.gl.viewport(0, 0, width, height);
    const m = camera;
    const view = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1];
    renderer.drawScene(multiply(perspective(GYRO_VERTICAL_FOV, width / height, 0.05, 50), view), scene, time, null);
    onFrame();
  };
  frameId = requestAnimationFrame(render);

  return {
    floorHit,
    stop() {
      cancelAnimationFrame(frameId);
      window.removeEventListener('deviceorientation', onOrientation);
    },
  };
}

export function composeGyroFrame(target: HTMLCanvasElement, video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  const context = target.getContext('2d')!;
  const scale = Math.max(target.width / video.videoWidth, target.height / video.videoHeight);
  const width = video.videoWidth * scale, height = video.videoHeight * scale;
  context.drawImage(video, (target.width - width) / 2, (target.height - height) / 2, width, height);
  context.drawImage(canvas, 0, 0, target.width, target.height);
}
