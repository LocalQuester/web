import { multiply, placeCharacter, type Vec3 } from './math';
import type { Renderer, Scene } from './renderer';

const ENTITY_TYPES: XRHitTestTrackableType[] = ['plane', 'point'];

export type CameraView = XRView & { camera?: { width: number; height: number } };
export type CameraBinding = XRWebGLBinding & { getCameraImage(camera: object): WebGLTexture };

export class NoOverlayError extends Error {}

export const viewProjection = (view: XRView) => multiply(view.projectionMatrix, view.transform.inverse.matrix);

export async function startXRSession({ renderer, scene, root, canSelect, onEnd, onFirstPlace, onNoFloorAtTouch, onFrame }: {
  renderer: Renderer; scene: Scene; root: HTMLElement;
  canSelect: () => boolean; onEnd: () => void; onFirstPlace: () => void; onNoFloorAtTouch: () => void;
  onFrame: (view: CameraView, time: number, binding: CameraBinding | null) => void;
}) {
  const { gl } = renderer;
  await gl.makeXRCompatible();
  const session = await navigator.xr!.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['dom-overlay', 'local-floor', 'camera-access'],
    domOverlay: { root },
  });
  if (!session.domOverlayState) {
    await session.end().catch(() => {});
    throw new NoOverlayError('AR 화면에 버튼을 표시할 수 없어요.');
  }
  session.addEventListener('end', onEnd, { once: true });
  try {
    session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl, { alpha: true, antialias: true }) });
    const cameraAccess = !session.enabledFeatures || session.enabledFeatures.includes('camera-access');
    const binding = cameraAccess && typeof XRWebGLBinding === 'function' ? new XRWebGLBinding(session, gl) as CameraBinding : null;
    const space = await session.requestReferenceSpace('local');
    const viewer = await session.requestReferenceSpace('viewer');
    const hitSource = await session.requestHitTestSource!({ space: viewer, entityTypes: ENTITY_TYPES })!
      .catch(() => session.requestHitTestSource!({ space: viewer })!);
    let touchSource: XRTransientInputHitTestSource | null = null;
    try {
      touchSource = await session.requestHitTestSourceForTransientInput?.({ profile: 'generic-touchscreen', entityTypes: ENTITY_TYPES })
        ?.catch(() => session.requestHitTestSourceForTransientInput!({ profile: 'generic-touchscreen' })) ?? null;
    } catch (error) {
      console.warn('화면 터치 위치 hit-test를 사용할 수 없어 중앙 조준점 모드로 동작합니다.', error);
    }

    const touchHits = new WeakMap<XRInputSource, Float32Array>();
    let centerHit: Float32Array | null = null;
    let cameraPosition: Vec3 = { x: 0, y: 0, z: 0 };

    session.addEventListener('select', (event) => {
      if (!canSelect()) return;
      const touched = touchHits.get(event.inputSource);
      if (touchSource && !touched) {
        if (scene.placed) onNoFloorAtTouch();
        return;
      }
      const hit = touched ?? centerHit;
      if (hit) scene.placed = placeCharacter(scene.placed, hit, cameraPosition);
    });

    const render = (time: number, frame: XRFrame) => {
      session.requestAnimationFrame(render);
      const pose = frame.getViewerPose(space);
      if (!pose) return;
      const hits = frame.getHitTestResults(hitSource);
      const centerPose = hits[0]?.getPose(space);
      centerHit = centerPose ? new Float32Array(centerPose.transform.matrix) : null;
      if (touchSource) {
        for (const result of frame.getHitTestResultsForTransientInput?.(touchSource) ?? []) {
          const hitPose = result.results[0]?.getPose(space);
          if (hitPose) touchHits.set(result.inputSource, new Float32Array(hitPose.transform.matrix));
        }
      }
      cameraPosition = pose.views[0].transform.position;
      if (centerHit && !scene.placed) {
        scene.placed = placeCharacter(null, centerHit, cameraPosition);
        onFirstPlace();
      }
      const layer = session.renderState.baseLayer!;
      renderer.beginFrame(layer.framebuffer);
      for (const view of pose.views) {
        const viewport = layer.getViewport(view)!;
        gl.viewport(viewport.x, viewport.y, viewport.width, viewport.height);
        renderer.drawScene(viewProjection(view), scene, time, centerHit);
      }
      onFrame(pose.views[0], time, binding);
    };
    session.requestAnimationFrame(render);
    return session;
  } catch (error) {
    await session.end().catch(() => {});
    throw error;
  }
}
