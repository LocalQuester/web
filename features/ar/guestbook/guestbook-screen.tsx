'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { declutter, type ScreenBox } from './declutter';
import { cloudPoint, cloudPositionAt, depthStyle, makeCloudFrame, CLOUD_PERIOD_SECONDS, MIN_RADIUS, type CloudFrame } from './cloud';
import { createGuestbookMessage, editGuestbookMessage, loadGuestbook } from './guestbook-api';
import { MAX_LENGTH, PALETTE, bubbleColors, previewText, type GuestbookMessage } from './guestbook-data';
import { getCurrentCoords } from '../../collection/passport/locate';
import { judgeLocation } from '../../collection/passport/passport-geo';
import { loadPassportRegions } from '../../collection/passport/regions';
import {
  cameraYaw, currentScreenAngle, directionAtPoint, directionVector, orientationLookingAt, projectPoint, requestOrientationPermission,
  rotationFromOrientation, subscribeOrientation, type Direction, type Orientation,
} from './orientation';
import styles from './guestbook.module.css';

const VERTICAL_FOV = 63;
const SENSOR_TIMEOUT_MS = 1500;
const BUBBLE_LEFT = 19;
const BUBBLE_TAIL = 9.6;
const CAMERA_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 },
};
const TAP_SLOP = 8;
const WRITE_COOLDOWN_MS = 30_000;
const NO_TAP = 'button, textarea, [data-no-tap]';

type Status = 'idle' | 'preview' | 'starting' | 'aligning' | 'running';
type Control = 'sensor' | 'drag';
const SAVE_ERRORS = {
  cooldown: '잠시 후 다시 남길 수 있어요',
  'daily-limit': '한 장소에는 하루 3개까지 남길 수 있어요',
  'forbidden-word': '사용할 수 없는 단어가 들어 있어요',
  failed: '저장하지 못했어요. 잠시 후 다시 시도해 주세요',
  unauthorized: '로그인이 필요해요',
};

type Gate = 'ask' | 'waiting' | null;

export function GuestbookScreen({ spotId }: { spotId: string | null }) {
  const [messages, setMessages] = useState<GuestbookMessage[]>([]);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftRay, setDraftRay] = useState<number[] | null>(null);
  const [draftText, setDraftText] = useState('');
  const [flash, setFlash] = useState('');
  const canWrite = spotId !== null;
  const [gate, setGate] = useState<Gate>(canWrite ? null : 'ask');
  const [status, setStatus] = useState<Status>('idle');
  const [control, setControl] = useState<Control>('sensor');
  const [hasReading, setHasReading] = useState(false);
  const [notice, setNotice] = useState('');
  const [placeNotice, setPlaceNotice] = useState('');
  const [color, setColor] = useState<string>(PALETTE[0]);
  const [saving, setSaving] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const bubbleRefs = useRef(new Map<string, HTMLDivElement>());
  const bubbleSizes = useRef(new Map<string, { width: number; height: number }>());
  const shifts = useRef(new Map<string, number>());
  const backdropPressRef = useRef(false);
  const cardPressRef = useRef(false);
  const lastWriteRef = useRef(0);
  const orientationRef = useRef<Orientation | null>(null);
  const dragLookRef = useRef<Direction>({ yaw: 0, pitch: 8 });
  const frameRef = useRef<CloudFrame | null>(null);
  const startTimeRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);
  const flashTimerRef = useRef(0);
  const autoFrontRef = useRef(false);
  const cameraRef = useRef<Promise<boolean> | null>(null);
  const dragRef = useRef<{ x: number; y: number; startX: number; startY: number; messageId: string | null } | null>(null);

  const sensing = status === 'aligning' || status === 'running';

  useEffect(() => {
    const stopCamera = () => streamRef.current?.getTracks().forEach(track => track.stop());
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) location.reload(); };
    window.addEventListener('pagehide', stopCamera);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('pagehide', stopCamera);
      window.removeEventListener('pageshow', onPageShow);
      stopCamera();
      void cameraRef.current?.then(stopCamera);
      window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!spotId) return;
    let active = true;
    void loadGuestbook(spotId).then(list => {
      if (!active) return;
      if (list) setMessages(list);
      else setPlaceNotice('방명록을 불러오지 못했어요');
    });
    return () => { active = false; };
  }, [spotId]);

  function showFlash(text: string) {
    setFlash(text);
    window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlash(''), 2500);
  }

  function cloudSeconds() {
    return (performance.now() - startTimeRef.current) / 1000;
  }

  function placeCloud(yaw: number) {
    frameRef.current = makeCloudFrame(yaw);
    startTimeRef.current = performance.now();
  }

  useEffect(() => {
    if (!sensing || control !== 'sensor') return;
    let received = false;
    const unsubscribe = subscribeOrientation(orientation => {
      if (!received) setHasReading(true);
      received = true;
      orientationRef.current = orientation;
      if (autoFrontRef.current) {
        autoFrontRef.current = false;
        placeCloud(cameraYaw(rotationFromOrientation(orientation, currentScreenAngle())));
        setStatus('running');
      }
    });
    const timer = window.setTimeout(() => { if (!received) setControl('drag'); }, SENSOR_TIMEOUT_MS);
    return () => { unsubscribe(); window.clearTimeout(timer); };
  }, [sensing, control]);

  function currentRotation() {
    if (status === 'preview') return rotationFromOrientation(orientationLookingAt({ yaw: 0, pitch: 0 }));
    if (control === 'drag') return rotationFromOrientation(orientationLookingAt(dragLookRef.current));
    const orientation = orientationRef.current;
    return orientation ? rotationFromOrientation(orientation, currentScreenAngle()) : null;
  }

  useEffect(() => {
    if (status !== 'running' && status !== 'preview') return;
    let frame = 0;
    const render = (now: number) => {
      frame = requestAnimationFrame(render);
      const stage = stageRef.current;
      const rotation = currentRotation();
      const cloud = frameRef.current;
      if (!stage || !rotation || !cloud) return;
      const seconds = (now - startTimeRef.current) / 1000;
      const view = { width: stage.clientWidth, height: stage.clientHeight, verticalFov: VERTICAL_FOV };
      const placed: { element: HTMLDivElement; x: number; y: number; scale: number }[] = [];
      const boxes: ScreenBox[] = [];
      messages.forEach((message, index) => {
        const element = bubbleRefs.current.get(message.id);
        if (!element) return;
        const point = projectPoint(rotation, cloudPoint(message, cloud, seconds), view);
        if (!point) { element.style.visibility = 'hidden'; return; }
        const { scale, opacity } = depthStyle(point.depth);
        element.style.visibility = 'visible';
        element.style.opacity = message.mine ? '1' : String(opacity);
        element.style.zIndex = String(message.mine ? 15000 + index : Math.round(10000 - point.depth * 100));

        let size = bubbleSizes.current.get(message.id);
        if (!size) {
          size = { width: element.offsetWidth, height: element.offsetHeight };
          bubbleSizes.current.set(message.id, size);
        }
        placed.push({ element, x: point.x, y: point.y, scale });
        boxes.push({
          id: message.id,
          x: point.x - BUBBLE_LEFT * scale,
          y: point.y - (size.height + BUBBLE_TAIL) * scale,
          width: size.width * scale,
          height: size.height * scale,
          depth: point.depth,
          pinned: message.mine,
        });
      });

      const targets = declutter(boxes);
      placed.forEach(({ element, x, y, scale }, i) => {
        const id = boxes[i].id;
        const current = shifts.current.get(id) ?? 0;
        const shift = current + ((targets.get(id) ?? 0) - current) * 0.2;
        shifts.current.set(id, shift);
        element.style.transform = `translate3d(${x}px, ${y + shift}px, 0) scale(${scale})`;
      });
    };
    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, control, messages]);

  function startCamera() {
    cameraRef.current ??= (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: CAMERA_CONSTRAINTS, audio: false });
        streamRef.current = stream;
        await stream.getVideoTracks()[0]?.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => undefined);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        return true;
      } catch {
        return false;
      }
    })();
    return cameraRef.current;
  }

  const permissionOnTapRef = useRef(false);

  async function start(fromTap = true) {
    if (status !== 'idle' && status !== 'preview') return;
    const needsTap = 'requestPermission' in (globalThis.DeviceOrientationEvent ?? {});
    permissionOnTapRef.current = !fromTap && needsTap;
    const permission = permissionOnTapRef.current ? Promise.resolve('granted' as const) : requestOrientationPermission();
    setStatus('starting');
    autoFrontRef.current = canWrite;
    if (!(await startCamera())) setNotice('카메라를 켤 수 없어요. 말풍선만 보여 드릴게요.');
    if (await permission === 'denied') {
      setControl('drag');
      setNotice('동작 및 방향 권한이 없어 화면을 끌어서 둘러봐야 해요.');
    }
    setStatus('aligning');
  }

  useEffect(() => {
    if (canWrite) {
      void Promise.resolve().then(() => start(false));
      return;
    }
    void Promise.resolve().then(() => {
      placeCloud(0);
      setStatus(current => current === 'idle' ? 'preview' : current);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setFront() {
    const rotation = currentRotation();
    if (!rotation) return;
    placeCloud(cameraYaw(rotation));
    setStatus('running');
  }

  function closeGate() {
    setGate(null);
    void start();
    void browseRegion();
  }

  async function browseRegion() {
    setPlaceNotice('현재 위치를 확인하고 있어요…');
    const [located, regions] = await Promise.all([getCurrentCoords(), loadPassportRegions().catch(() => null)]);
    if (!located.ok || !regions) return setPlaceNotice('위치를 확인할 수 없어요');
    const verdict = judgeLocation(located.coords, regions, []);
    if (verdict.kind === 'inaccurate') return setPlaceNotice('위치가 정확하지 않아 방명록을 불러올 수 없어요');
    if (verdict.kind === 'outside') return setPlaceNotice('인구감소지역에 가면 그 지역 방명록을 볼 수 있어요');
    setPlaceNotice('');
    const list = await loadGuestbook(verdict.region.id);
    if (list) setMessages(list);
    else setPlaceNotice('방명록을 불러오지 못했어요');
  }

  function realign() {
    closeComposer();
    setViewingId(null);
    setStatus('aligning');
  }

  function openComposer(clientX: number, clientY: number) {
    if (!canWrite) {
      showFlash('NFC를 태깅해야 방명록을 남길 수 있어요');
      return;
    }
    const wait = lastWriteRef.current + WRITE_COOLDOWN_MS - Date.now();
    if (wait > 0) {
      showFlash(`${Math.ceil(wait / 1000)}초 뒤에 다시 남길 수 있어요`);
      return;
    }
    const stage = stageRef.current;
    const rotation = currentRotation();
    const cloud = frameRef.current;
    if (!stage || !rotation || !cloud) return;
    const rect = stage.getBoundingClientRect();
    const view = { width: rect.width, height: rect.height, verticalFov: VERTICAL_FOV };
    const ray = directionVector(directionAtPoint(rotation, { x: clientX - rect.left, y: clientY - rect.top }, view));
    if (!cloudPositionAt(ray, cloud, cloudSeconds())) {
      showFlash('말풍선들 가까이를 탭해 주세요');
      return;
    }
    setDraftRay(ray);
  }

  function closeComposer() {
    if (editingId) setDraftText('');
    setDraftRay(null);
    setEditingId(null);
  }

  function startEditing(message: GuestbookMessage) {
    setViewingId(null);
    setEditingId(message.id);
    setDraftText(message.text);
    setColor(message.color);
  }

  async function submitDraft(event: React.FormEvent) {
    event.preventDefault();
    const text = draftText.trim();
    if (!text || saving) return;
    if (editingId) {
      setSaving(true);
      const result = await editGuestbookMessage(editingId, text, color);
      setSaving(false);
      if (!result.ok) return showFlash(SAVE_ERRORS[result.reason]);
      setMessages(list => list.map(message => message.id === editingId ? result.message : message));
      bubbleSizes.current.delete(editingId);
      setEditingId(null);
      setDraftText('');
      showFlash('방명록을 수정했어요');
      return;
    }
    const cloud = frameRef.current;
    if (!draftRay || !cloud || !spotId) return;
    const seconds = cloudSeconds();
    const position = cloudPositionAt(draftRay, cloud, seconds)
      ?? { angle: (360 - (seconds / CLOUD_PERIOD_SECONDS * 360) % 360) % 360, radius: MIN_RADIUS, height: 0 };
    setSaving(true);
    const result = await createGuestbookMessage(spotId, text, color, position);
    setSaving(false);
    if (!result.ok) return showFlash(SAVE_ERRORS[result.reason]);
    lastWriteRef.current = Date.now();
    setMessages(list => [...list, result.message]);
    setDraftRay(null);
    setDraftText('');
    showFlash('방명록을 남겼어요!');
  }

  function onPointerDown(event: React.PointerEvent) {
    const target = event.target as Element;
    if (!sensing || target.closest(NO_TAP)) return;
    const messageId = target.closest('[data-message-id]')?.getAttribute('data-message-id') ?? null;
    dragRef.current = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, messageId };
    if (control === 'drag') event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: React.PointerEvent) {
    const last = dragRef.current;
    const stage = stageRef.current;
    if (!last || !stage || control !== 'drag') return;
    const degreesPerPixel = VERTICAL_FOV / stage.clientHeight;
    const look = dragLookRef.current;
    dragLookRef.current = {
      yaw: (look.yaw - (event.clientX - last.x) * degreesPerPixel + 360) % 360,
      pitch: Math.max(-60, Math.min(60, look.pitch + (event.clientY - last.y) * degreesPerPixel)),
    };
    dragRef.current = { ...last, x: event.clientX, y: event.clientY };
  }
  function onPointerUp(event: React.PointerEvent) {
    if (permissionOnTapRef.current) {
      permissionOnTapRef.current = false;
      void requestOrientationPermission().then(state => setControl(state === 'granted' ? 'sensor' : 'drag'));
    }
    const down = dragRef.current;
    dragRef.current = null;
    if (!down || status !== 'running' || composing || viewingId) return;
    if (Math.hypot(event.clientX - down.startX, event.clientY - down.startY) > TAP_SLOP) return;
    if (down.messageId) {
      backdropPressRef.current = false;
      cardPressRef.current = false;
      setViewingId(down.messageId);
    }
    else openComposer(event.clientX, event.clientY);
  }

  const canSetFront = control === 'drag' || hasReading;
  const composing = draftRay !== null || editingId !== null;
  const hint = status !== 'running' || composing || viewingId ? ''
    : !canWrite ? '둘러보기 모드예요. NFC를 태깅하면 남길 수 있어요'
    : control === 'drag' ? '끌어서 둘러보고, 탭해서 방명록을 남겨 보세요' : '화면을 탭해서 방명록을 남겨 보세요';
  const isCustomColor = !(PALETTE as readonly string[]).includes(color);
  const viewing = messages.find(message => message.id === viewingId);

  return <main className={`mobile-shell ${styles.screen} ${canWrite ? '' : styles.browse}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/ar" aria-label="AR 메뉴로 돌아가기">
        <Image src="/figma/ar/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.headerTitle}>AR</h1>
    </header>

    <div
      ref={stageRef}
      className={`${styles.stage} ${gate ? styles.blocked : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { dragRef.current = null; }}
    >
      <video ref={videoRef} className={styles.camera} playsInline muted />
      <div className={styles.bubbles} aria-label="방명록 메시지">
        {(status === 'running' || status === 'preview') && messages.map(message => {
          const preview = previewText(message.text);
          return <div
            key={message.id}
            ref={element => { if (element) bubbleRefs.current.set(message.id, element); else bubbleRefs.current.delete(message.id); }}
            className={styles.anchor}
            style={{ visibility: 'hidden' }}
          >
            <div className={styles.bubble} style={bubbleColors(message.color)} data-message-id={message.id}>
              {preview.truncated ? <>{preview.text}… <span className={styles.more}>더보기</span></> : message.text}
              <span className={styles.tail} style={{ background: message.color }} aria-hidden="true" />
            </div>
          </div>;
        })}
      </div>

      {status === 'starting' && <p className={styles.starting} role="status">카메라를 켜는 중…</p>}
      {!gate && status === 'idle' && <button type="button" className={styles.start} onClick={() => start()}>
        {canWrite ? '탭해서 AR 방명록 시작' : '탭해서 AR 방명록 둘러보기'}
      </button>}

      {status === 'aligning' && <div className={styles.align}>
        <span className={styles.crosshair} aria-hidden="true" />
        <p className={styles.alignText}>
          {canWrite ? '태깅한 NFC 태그를' : '방명록을 띄울 방향을'} 화면 가운데에 두고
          <br />아래 버튼을 눌러 주세요
        </p>
        <button type="button" className={styles.start} onClick={setFront} disabled={!canSetFront}>
          {canSetFront ? '여기가 정면' : '센서를 확인하는 중…'}
        </button>
      </div>}

      {status === 'running' && <button type="button" className={styles.recenter} onClick={realign}>
        정면 다시 맞추기
      </button>}

      {status === 'running' && composing && <form className={styles.composer} onSubmit={submitDraft} data-no-tap>
        <div className={styles.draftPreview}>
          <div className={`${styles.bubble} ${styles.draftBubble}`} style={bubbleColors(color)}>
            {draftText.trim() ? previewText(draftText.trim()).text : '탭한 자리에 남겨져요'}
            <span className={styles.tail} style={{ background: color }} aria-hidden="true" />
          </div>
        </div>
        <textarea
          className={styles.input}
          value={draftText}
          onChange={event => setDraftText(event.target.value)}
          maxLength={MAX_LENGTH}
          rows={3}
          placeholder="방명록을 남겨 주세요. 말풍선 색은 아래에서 고를 수 있어요."
          aria-label="방명록 내용"
          autoFocus
        />
        <div className={styles.composerFooter}>
          <span className={styles.counter}>{Array.from(draftText).length}/{MAX_LENGTH}</span>
          <button type="button" className={styles.cancel} onClick={closeComposer}>취소</button>
          <button type="submit" className={styles.submit} disabled={!draftText.trim() || saving}>{editingId ? '수정하기' : '남기기'}</button>
        </div>
      </form>}

      {viewing && <div
        className={styles.viewer}
        onPointerDown={() => { backdropPressRef.current = true; }}
        onClick={() => { if (backdropPressRef.current) setViewingId(null); backdropPressRef.current = false; }}
        data-no-tap
      >
        <div
          className={styles.viewerCard}
          style={{ background: viewing.color, color: bubbleColors(viewing.color).color }}
          role="dialog"
          aria-modal="true"
          aria-label="방명록 전체 보기"
          onClick={event => event.stopPropagation()}
          onPointerDown={event => { event.stopPropagation(); cardPressRef.current = true; }}
        >
          {viewing.mine && <span className={styles.viewerBadge}>내 방명록</span>}
          <p className={styles.viewerText}>{viewing.text}</p>
          <div className={styles.viewerActions}>
            {viewing.mine && <button type="button" className={styles.viewerEdit} onClick={event => { if (cardPressRef.current || event.detail === 0) startEditing(viewing); }}>수정</button>}
            <button type="button" className={styles.viewerClose} onClick={event => { if (cardPressRef.current || event.detail === 0) setViewingId(null); }} autoFocus>닫기</button>
          </div>
        </div>
      </div>}

      {(flash || placeNotice || notice || hint) && <p className={styles.notice}>{flash || placeNotice || notice || hint}</p>}
    </div>

    {gate && <div className={styles.dialog} role="alertdialog" aria-labelledby="nfc-title" aria-describedby="nfc-body">
      <div className={styles.dialogContent}>
        <p id="nfc-title" className={styles.dialogTitle}>NFC 태깅</p>
        <p id="nfc-body" className={styles.dialogBody}>
          {gate === 'ask' ? '방명록 NFC를 찾아 태깅해주세요!' : '방명록 표지판의 NFC에 휴대폰 뒷면을\n대 주세요. 태깅하면 작성 화면이 열려요.'}
        </p>
      </div>
      <div className={styles.dialogActions}>
        {gate === 'ask'
          ? <>
            <button type="button" className={styles.dialogAction} onClick={() => setGate('waiting')}>예</button>
            <button type="button" className={`${styles.dialogAction} ${styles.dialogStrong}`} onClick={closeGate}>아니요</button>
          </>
          : <button type="button" className={styles.dialogAction} onClick={closeGate}>둘러보기만 할게요</button>}
      </div>
    </div>}

    {canWrite && <div className={styles.palette} role="radiogroup" aria-label="말풍선 색">
      {PALETTE.map(swatch => <button
        key={swatch}
        type="button"
        role="radio"
        aria-checked={color === swatch}
        aria-label={`색 ${swatch}`}
        className={`${styles.swatch} ${color === swatch ? styles.selected : ''}`}
        style={{ background: swatch }}
        onClick={() => setColor(swatch)}
      />)}
      <label className={`${styles.swatch} ${styles.custom} ${isCustomColor ? styles.selected : ''}`}>
        <Image src="/figma/ar/guestbook/color-custom.png" alt="" width={604} height={602} unoptimized />
        {isCustomColor && <span className={styles.customChip} style={{ background: color }} aria-hidden="true" />}
        <input
          type="color"
          className={styles.colorInput}
          value={isCustomColor ? color : '#ff9f43'}
          onChange={event => setColor(event.target.value)}
          aria-label="색 직접 고르기"
        />
      </label>
    </div>}
  </main>;
}
