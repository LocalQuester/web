import { canRecord, canvasToBlob, captureSize, requestMicrophone, startRecorder } from './capture';
import { checkGalleryFile } from './cutout';
import { backgroundWorkerFailed, decodeToCanvas, makeCharacter, stopBackgroundWorker, type CutoutChoice } from './cutout-image';
import { composeGyroFrame, requestOrientationPermission, startGyro } from './gyro';
import { placeCharacter } from './math';
import { createRenderer, type Renderer, type Scene } from './renderer';
import { NoOverlayError, startXRSession, viewProjection, type CameraBinding, type CameraView } from './xr-session';
import { readMainQuesterId, readQuesters } from '../../quester/quester-store';

export type Phase = 'preview' | 'ar' | 'gyro';
type CameraUi = {
  status(message: string, persist?: boolean): void;
  clearStatus(message: string): void;
  phase(phase: Phase): void;
  recording(on: boolean): void;
  preparing(on: boolean): void;
  processing(text: string | null): void;
  capture(blob: Blob, mimeType: string): void;
  cutout(source: HTMLCanvasElement): Promise<CutoutChoice | null>;
};
type CameraElements = { root: HTMLElement; canvas: HTMLCanvasElement; video: HTMLVideoElement; surface: HTMLElement };

const FINDING_FLOOR = '바닥을 찾고 있어요. 휴대폰을 천천히 좌우로 움직여 주세요.';
const NO_FLOOR_AT_TOUCH = '그 자리의 바닥을 아직 찾는 중이에요. 휴대폰을 천천히 움직인 뒤 다시 눌러 주세요.';
const NO_CAMERA_ACCESS = '이 기기에서는 카메라 합성 촬영(camera-access)을 지원하지 않아요.';
const NO_RECORDER = '이 브라우저는 영상 녹화를 지원하지 않아요.';
const CAMERA_CONSTRAINTS = { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
const DEFAULT_CHARACTER = '/figma/ar/camera/character.png';

function readMainQuesterImage() {
  const mainId = readMainQuesterId();
  const image = readQuesters().find((item) => item.id === mainId)?.image;
  return image?.startsWith('data:image/png') ? image : null;
}

export type ArCamera = ReturnType<typeof createArCamera>;

export function createArCamera({ root, canvas, video, surface }: CameraElements, ui: CameraUi) {
  const forceGyro = new URLSearchParams(location.search).get('mode') === 'gyro';
  const scene: Scene = { placed: null, scale: 1, rotation: 0 };
  let renderer: Renderer | null = null;
  let character: HTMLImageElement | null = null;
  let galleryUrl: string | null = null;
  let arSupported: boolean | null = null;
  let previewStream: MediaStream | null = null;
  let xr: XRSession | null = null;
  let gyro: ReturnType<typeof startGyro> | null = null;
  let startingAR = false;
  let closeRequested = false;
  let closing = false;
  let disposed = false;
  let mode: 'photo' | 'video' = 'photo';
  let pendingPhoto = false;
  let recorder: ReturnType<typeof startRecorder> | null = null;
  let cameraSize: { width: number; height: number } | null = null;
  let preparing = false;
  let resumeAfterGallery = false;
  const frameCanvas = document.createElement('canvas');
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch: { distance: number; angle: number; scale: number; rotation: number } | null = null;
  let suppressSelectUntil = 0;

  let loadId = 0;
  async function loadCharacter(src: string, error: string) {
    const id = ++loadId;
    const image = new Image();
    image.src = src;
    await image.decode().catch(() => {});
    const stale = id !== loadId || disposed;
    if (stale || !image.naturalWidth) {
      if (src.startsWith('blob:')) URL.revokeObjectURL(src);
      return stale ? undefined : ui.status(error);
    }
    character = image;
    renderer?.setImage(image);
    if (galleryUrl && galleryUrl !== src) URL.revokeObjectURL(galleryUrl);
    galleryUrl = src.startsWith('blob:') ? src : null;
  }

  function ensureRenderer() {
    if (renderer) return renderer;
    renderer = createRenderer(canvas);
    if (character) renderer.setImage(character);
    return renderer;
  }

  function resetScene() {
    Object.assign(scene, { placed: null, scale: 1, rotation: 0 });
    pendingPhoto = false;
    recorder?.stop();
  }

  let askedMicrophone = false;
  async function startPreview() {
    if (disposed || previewStream || xr || startingAR || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const audio = canRecord() && !askedMicrophone;
      askedMicrophone = true;
      const stream = await navigator.mediaDevices.getUserMedia({ video: CAMERA_CONSTRAINTS, audio })
        .catch(() => navigator.mediaDevices.getUserMedia({ video: CAMERA_CONSTRAINTS, audio: false }));
      stream.getAudioTracks().forEach((track) => { track.stop(); stream.removeTrack(track); });
      if (disposed || xr || startingAR || previewStream) return stream.getTracks().forEach((track) => track.stop());
      previewStream = stream;
      void stream.getVideoTracks()[0]?.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {});
      video.srcObject = stream;
    } catch (error) {
      console.warn('카메라 미리보기를 시작하지 못했어요.', error);
      ui.status('카메라를 켜지 못했어요. 카메라 권한을 확인해 주세요.');
    }
  }

  function stopPreview() {
    previewStream?.getTracks().forEach((track) => track.stop());
    previewStream = null;
    video.srcObject = null;
  }

  async function checkSupport() {
    if (!window.isSecureContext) {
      ui.status('보안 연결이 필요해요. HTTPS 주소로 접속해 주세요.', true);
      return (arSupported = false);
    }
    arSupported = !forceGyro && Boolean(await navigator.xr?.isSessionSupported('immersive-ar').catch(() => false));
    return arSupported;
  }

  async function startAR() {
    if (xr || startingAR || disposed) return;
    startingAR = true;
    try {
      if (!(await checkSupport())) {
        startingAR = false;
        startGyroMode();
        return;
      }
      stopPreview();
      const session = await startXRSession({
        renderer: ensureRenderer(),
        scene,
        root,
        canSelect: () => !pinch && performance.now() >= suppressSelectUntil,
        onEnd: onSessionEnded,
        onFirstPlace: () => ui.clearStatus(FINDING_FLOOR),
        onNoFloorAtTouch: () => ui.status(NO_FLOOR_AT_TOUCH),
        onFrame: captureXRFrame,
      });
      if (disposed) {
        void session.end().catch(() => {});
        return;
      }
      xr = session;
      ui.phase('ar');
      if (!scene.placed && !preparing) ui.status(FINDING_FLOOR, true);
    } catch (error) {
      if (error instanceof NoOverlayError) {
        arSupported = false;
        startingAR = false;
        return startGyroMode();
      }
      ui.status(`AR 시작 실패: ${error instanceof Error ? error.message : error}`);
    } finally {
      startingAR = false;
      if (!xr) startPreview();
    }
  }

  function onSessionEnded() {
    xr = null;
    cameraSize = null;
    resetScene();
    ui.phase('preview');
    ui.clearStatus(FINDING_FLOOR);
    if (closeRequested) leave();
    else startPreview();
    closeRequested = false;
  }

  function startGyroMode() {
    if (gyro || disposed) return;
    const permission = requestOrientationPermission();
    try {
      gyro = startGyro({ renderer: ensureRenderer(), scene, canvas, video, onFrame: captureGyroFrame });
    } catch (error) {
      return ui.status(error instanceof Error ? error.message : String(error));
    }
    ui.phase('gyro');
    permission.then((state) => { if (state !== 'granted') ui.status('동작 및 방향 권한이 없어 캐릭터가 화면에 고정돼요.'); });
    startPreview();
  }

  function stopGyroMode() {
    gyro?.stop();
    gyro = null;
    resetScene();
    ui.phase('preview');
  }

  const leave = () => (history.length > 1 ? history.back() : location.replace('/ar'));

  const startCamera = () => (arSupported === false ? startGyroMode() : startAR());
  const running = () => Boolean(xr || gyro);

  function takePhoto(frame: HTMLCanvasElement) {
    pendingPhoto = false;
    canvasToBlob(frame, 'image/jpeg', 0.92).then((blob) => { if (!disposed && !closing) ui.capture(blob, 'image/jpeg'); }, () => ui.status('사진을 만들지 못했어요.'));
  }

  function captureXRFrame(view: CameraView, time: number, binding: CameraBinding | null) {
    const camera = view.camera;
    cameraSize = binding && camera ? { width: camera.width, height: camera.height } : null;
    if (!pendingPhoto && !recorder) return;
    if (!binding) {
      if (pendingPhoto) ui.status(NO_CAMERA_ACCESS);
      pendingPhoto = false;
      recorder?.stop();
      return;
    }
    if (!camera) return;
    const { width, height } = captureSize(camera.width, camera.height, !pendingPhoto);
    const image = renderer!.captureXR(binding.getCameraImage(camera), viewProjection(view), scene, time, width, height);
    Object.assign(frameCanvas, { width, height }).getContext('2d')!.putImageData(image, 0, 0);
    if (pendingPhoto) takePhoto(frameCanvas);
    else recorder!.canvas.getContext('2d')!.drawImage(frameCanvas, 0, 0, recorder!.canvas.width, recorder!.canvas.height);
  }

  function captureGyroFrame() {
    if (!video.videoWidth || (!pendingPhoto && !recorder)) return;
    const frame = pendingPhoto ? Object.assign(document.createElement('canvas'), captureSize(canvas.width, canvas.height, false)) : recorder!.canvas;
    composeGyroFrame(frame, video, canvas);
    if (pendingPhoto) takePhoto(frame);
  }

  let startingRecord = false;
  async function startRecording() {
    const size = gyro ? { width: canvas.width, height: canvas.height } : cameraSize;
    if (!size) return ui.status(NO_CAMERA_ACCESS);
    if (!canRecord()) return ui.status(NO_RECORDER);
    if (startingRecord) return;
    startingRecord = true;
    const audio = await requestMicrophone();
    startingRecord = false;
    if (disposed || !running() || mode !== 'video') return audio?.getTracks().forEach((track) => track.stop());
    const { width, height } = captureSize(size.width, size.height, true);
    try {
      recorder = startRecorder(width, height, audio, (blob, type) => {
        recorder = null;
        ui.recording(false);
        if (blob && !disposed && !closing) ui.capture(blob, type);
      });
    } catch (error) {
      audio?.getTracks().forEach((track) => track.stop());
      return ui.status(`녹화를 시작하지 못했어요: ${error instanceof Error ? error.message : error}`);
    }
    ui.recording(true);
  }

  function resumeIfAllowed() {
    if (!resumeAfterGallery || xr || startingAR || preparing || disposed) return;
    if (!(navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation?.isActive) return;
    resumeAfterGallery = false;
    startAR();
  }

  const showProcessing = (text: string) => { scene.hidden = true; ui.processing(text); };

  async function prepareCharacter(file: File) {
    const original = await decodeToCanvas(file);
    const choice = await ui.cutout(original.canvas);
    if (choice === 'gallery') return choice;
    if (choice ? !backgroundWorkerFailed() : resumeAfterGallery) {
      resumeAfterGallery = false;
      startAR();
    }
    if (!choice) return null;
    return makeCharacter(original, choice.polygon, showProcessing, async () => { await xr?.end().catch(() => {}); });
  }

  async function onGalleryFile(file: File | undefined) {
    if (!file || preparing) return;
    const rejection = checkGalleryFile(file);
    if (rejection) {
      ui.status(rejection);
      return resumeIfAllowed();
    }
    preparing = true;
    ui.preparing(true);
    try {
      const blob = await prepareCharacter(file);
      if (blob === 'gallery') return;
      if (blob) {
        await loadCharacter(URL.createObjectURL(blob), '캐릭터 이미지를 불러오지 못했어요.');
      }
    } catch (error) {
      console.error(error);
      ui.status(`캐릭터 이미지를 준비하지 못했어요: ${error instanceof Error ? error.message : error}`);
    } finally {
      ui.processing(null);
      scene.hidden = false;
      preparing = false;
      ui.preparing(false);
      if (xr && !scene.placed) ui.status(FINDING_FLOOR, true);
    }
    resumeIfAllowed();
  }

  function moveGyroCharacter(event: PointerEvent) {
    if (!gyro || pinch || pointers.size !== 1 || performance.now() < suppressSelectUntil) return;
    const hit = gyro.floorHit(event.clientX, event.clientY);
    if (hit) scene.placed = placeCharacter(scene.placed, hit, { x: 0, y: 0, z: 0 });
  }

  function twoFingers() {
    const [a, b] = [...pointers.values()];
    return { distance: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  const onBeforeXRSelect = (event: Event) => {
    if (!surface.contains(event.target as Node) || pinch || performance.now() < suppressSelectUntil) event.preventDefault();
  };
  const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) closing = false; };
  root.addEventListener('beforexrselect', onBeforeXRSelect);
  window.addEventListener('pageshow', onPageShow);
  loadCharacter(readMainQuesterImage() ?? DEFAULT_CHARACTER, '캐릭터 PNG를 불러오지 못했어요.');
  startPreview();
  checkSupport();

  return {
    rootClick(target: Element) {
      if (running() || startingAR || preparing || target.closest('button, input, [data-sheet]')) return;
      resumeAfterGallery = false;
      startCamera();
    },
    shutter() {
      if (preparing) return;
      if (!running()) startCamera();
      else if (mode === 'photo') pendingPhoto = true;
      else if (recorder) recorder.stop();
      else void startRecording();
    },
    setMode(next: 'photo' | 'video') {
      if (recorder || startingRecord) return false;
      mode = next;
      return true;
    },
    close() {
      closing = true;
      if (xr) {
        closeRequested = true;
        try {
          xr.end().catch(onSessionEnded);
        } catch {
          onSessionEnded();
        }
        return;
      }
      stopGyroMode();
      leave();
    },
    openGallery() {
      if (preparing) return false;
      resumeAfterGallery = Boolean(xr);
      return true;
    },
    galleryCancel: resumeIfAllowed,
    galleryFile: onGalleryFile,
    pointerDown(event: PointerEvent) {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try { surface.setPointerCapture(event.pointerId); } catch {  }
      moveGyroCharacter(event);
      if (pointers.size < 2 || !scene.placed) return;
      pinch = { ...twoFingers(), scale: scene.scale, rotation: scene.rotation };
      suppressSelectUntil = performance.now() + 450;
    },
    pointerMove(event: PointerEvent) {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      moveGyroCharacter(event);
      if (!pinch || pointers.size < 2 || !scene.placed) return;
      const now = twoFingers();
      scene.scale = Math.max(0.5, Math.min(2, pinch.scale * now.distance / Math.max(1, pinch.distance)));
      scene.rotation = pinch.rotation - (now.angle - pinch.angle);
      suppressSelectUntil = performance.now() + 450;
    },
    pointerUp(event: PointerEvent) {
      if (pinch) suppressSelectUntil = performance.now() + 500;
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = null;
    },
    dispose() {
      disposed = true;
      root.removeEventListener('beforexrselect', onBeforeXRSelect);
      window.removeEventListener('pageshow', onPageShow);
      gyro?.stop();
      xr?.end().catch(() => {});
      recorder?.stop();
      stopPreview();
      stopBackgroundWorker();
      if (galleryUrl) URL.revokeObjectURL(galleryUrl);
    },
  };
}
