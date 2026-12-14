'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { declutter, type ScreenBox } from './declutter';
import { cloudPoint, cloudPositionAt, depthStyle, makeCloudFrame, CLOUD_PERIOD_SECONDS, MIN_RADIUS, type CloudFrame } from './cloud';
import { MAX_LENGTH, PALETTE, isDarkColor, previewText, sampleMessages, type GuestbookMessage } from './guestbook-data';
import {
  cameraYaw, currentScreenAngle, directionAtPoint, directionVector, orientationLookingAt, projectPoint, requestOrientationPermission,
  rotationFromOrientation, subscribeOrientation, type Direction, type Orientation,
} from './orientation';
import styles from './guestbook.module.css';

// 폰 뒷면 카메라의 세로 화각(대략). 카드가 영상을 위아래로 꽉 채우므로 카드 높이 기준으로 쓴다
const VERTICAL_FOV = 63;
// 이 시간 안에 센서 값이 안 오면 PC로 보고 끌어서 둘러보기로 바꾼다
const SENSOR_TIMEOUT_MS = 1500;
// guestbook.module.css의 .bubble 위치와 같아야 한다 (꼬리 끝에서 말풍선 왼쪽까지, 꼬리 높이)
const BUBBLE_LEFT = 19;
const BUBBLE_TAIL = 9.6;
// 해상도를 말하지 않으면 브라우저가 640×480 같은 낮은 화질을 주는 경우가 많아 고화질을 요청한다(안 되면 가능한 만큼)
const CAMERA_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: { ideal: 'environment' },
  width: { ideal: 1920 },
  height: { ideal: 1080 },
  frameRate: { ideal: 30 },
};
// 이만큼(px) 안 움직이고 뗐으면 끌기가 아니라 탭으로 본다
const TAP_SLOP = 8;
// 연속 작성 제한: 한 번 남기면 이 시간 동안 새로 남길 수 없다 (진짜 제한은 서버에서도 해야 한다)
const WRITE_COOLDOWN_MS = 30_000;
// 탭해도 작성창을 열지 않는 요소 (버튼, 입력창, 작성창)
const NO_TAP = 'button, textarea, [data-no-tap]';

// idle: 시작 전 / preview: NFC 안내창 뒤에서 카메라와 구름을 흐리게 보여 줌
// starting: 권한·카메라 요청 중 / aligning: 정면 맞추기 / running: 메시지 구름 표시
type Status = 'idle' | 'preview' | 'starting' | 'aligning' | 'running';
type Control = 'sensor' | 'drag';
// NFC 없이 들어왔을 때 안내창: ask = 태깅할지 묻기 / waiting = 태깅 방법 안내 / null = 닫힘
type Gate = 'ask' | 'waiting' | null;

function bubbleColors(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const rgb = `${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}`;
  return { background: `rgba(${rgb}, .64)`, solid: hex, text: isDarkColor(hex) ? '#ffffff' : '#070707' };
}

export function GuestbookScreen({ spotId }: { spotId: string | null }) {
  const [messages, setMessages] = useState<GuestbookMessage[]>(() => sampleMessages(spotId ?? 'preview'));
  // 전체 내용 창에 띄운 메시지
  const [viewingId, setViewingId] = useState<string | null>(null);
  // 수정 중인 내 메시지
  const [editingId, setEditingId] = useState<string | null>(null);
  // 작성 중일 때 탭한 방향(눈에서 나가는 벡터)
  const [draftRay, setDraftRay] = useState<number[] | null>(null);
  const [draftText, setDraftText] = useState('');
  const [flash, setFlash] = useState('');
  // NFC 태그 URL(?spot=...)로 들어와야 작성할 수 있다. 아니면 둘러보기만
  const canWrite = spotId !== null;
  const [gate, setGate] = useState<Gate>(canWrite ? null : 'ask');
  const [status, setStatus] = useState<Status>('idle');
  const [control, setControl] = useState<Control>('sensor');
  const [hasReading, setHasReading] = useState(false);
  const [notice, setNotice] = useState('');
  const [color, setColor] = useState<string>(PALETTE[0]);

  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const bubbleRefs = useRef(new Map<string, HTMLDivElement>());
  const bubbleSizes = useRef(new Map<string, { width: number; height: number }>());
  // 겹침을 피하려고 위아래로 옮긴 거리(px)
  const shifts = useRef(new Map<string, number>());
  // 전체 내용 창 바깥을 실제로 눌렀는지. 창을 연 탭의 클릭이 바깥에 떨어져 바로 닫히는 것을 막는다
  const backdropPressRef = useRef(false);
  // 마지막으로 새 방명록을 남긴 시각
  const lastWriteRef = useRef(0);
  const orientationRef = useRef<Orientation | null>(null);
  const dragLookRef = useRef<Direction>({ yaw: 0, pitch: 8 });
  const frameRef = useRef<CloudFrame | null>(null);
  const startTimeRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);
  const flashTimerRef = useRef(0);
  // NFC로 들어왔으면 첫 센서 값으로 정면을 자동으로 정한다
  const autoFrontRef = useRef(false);
  const cameraRef = useRef<Promise<boolean> | null>(null);

  const sensing = status === 'aligning' || status === 'running';

  // 화면을 떠나면 카메라를 끄고 알림 타이머를 정리한다
  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    window.clearTimeout(flashTimerRef.current);
  }, []);

  // 잠깐 보였다 사라지는 안내
  function showFlash(text: string) {
    setFlash(text);
    window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlash(''), 2500);
  }

  // 구름이 돌기 시작한 뒤 지난 시간(초)
  function cloudSeconds() {
    return (performance.now() - startTimeRef.current) / 1000;
  }

  // 센서 구독 + 센서가 안 오면 끌어서 둘러보기로 전환
  useEffect(() => {
    if (!sensing || control !== 'sensor') return;
    let received = false;
    const unsubscribe = subscribeOrientation(({ orientation }) => {
      if (!received) setHasReading(true);
      received = true;
      orientationRef.current = orientation;
      // NFC를 태깅할 때 휴대폰 뒷면이 표지판을 향하므로, 그 직후 카메라 방향을 정면으로 쓴다
      if (autoFrontRef.current) {
        autoFrontRef.current = false;
        frameRef.current = makeCloudFrame(cameraYaw(rotationFromOrientation(orientation, currentScreenAngle())));
        startTimeRef.current = performance.now();
        setStatus('running');
      }
    });
    const timer = window.setTimeout(() => { if (!received) setControl('drag'); }, SENSOR_TIMEOUT_MS);
    return () => { unsubscribe(); window.clearTimeout(timer); };
  }, [sensing, control]);

  function currentRotation() {
    // 안내창 뒤 미리보기: 센서 없이 정면을 바라본 채로 구름이 도는 모습만 보여 준다
    if (status === 'preview') return rotationFromOrientation(orientationLookingAt({ yaw: 0, pitch: 0 }));
    if (control === 'drag') return rotationFromOrientation(orientationLookingAt(dragLookRef.current));
    const orientation = orientationRef.current;
    return orientation ? rotationFromOrientation(orientation, currentScreenAngle()) : null;
  }

  // 매 프레임 말풍선 위치를 계산한다. React 상태 대신 DOM을 직접 움직여 초당 60번 다시 그리지 않게 한다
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
        // 내가 남긴 메시지는 흐려지지 않고 다른 말풍선보다 항상 위(최근 것일수록 위)
        element.style.opacity = message.mine ? '1' : String(opacity);
        // 나머지는 가까운 메시지가 위에 오도록
        element.style.zIndex = String(message.mine ? 15000 + index : Math.round(10000 - point.depth * 100));

        // 말풍선 크기는 글이 바뀌지 않으면 그대로라 한 번만 잰다
        let size = bubbleSizes.current.get(message.id);
        if (!size) {
          size = { width: element.offsetWidth, height: element.offsetHeight };
          bubbleSizes.current.set(message.id, size);
        }
        placed.push({ element, x: point.x, y: point.y, scale });
        // CSS에서 말풍선을 꼬리 끝(anchor) 기준 왼쪽 19px, 위로 (높이 + 꼬리 9.6px)만큼 옮겨 그린다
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
        // 목표 위치로 조금씩 다가가서 겹침이 풀릴 때 튀지 않게 한다
        const current = shifts.current.get(id) ?? 0;
        const shift = current + ((targets.get(id) ?? 0) - current) * 0.2;
        shifts.current.set(id, shift);
        element.style.transform = `translate3d(${x}px, ${y + shift}px, 0) scale(${scale})`;
      });
    };
    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
    // currentRotation은 ref만 읽으므로 control이 바뀔 때만 다시 시작하면 된다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, control, messages]);

  // 뒷면 카메라 켜기. 여러 번 불려도 한 번만 요청한다
  function startCamera() {
    cameraRef.current ??= (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: CAMERA_CONSTRAINTS, audio: false });
        streamRef.current = stream;
        // 지원하는 기기(주로 Android)는 계속 초점을 맞추게 한다. 안 되면 그냥 넘어간다
        const [track] = stream.getVideoTracks();
        await track?.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => undefined);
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

  // NFC 없이 들어오면 안내창 뒤로 카메라와 메시지 구름을 흐리게 보여 줘서 궁금하게 만든다
  useEffect(() => {
    if (canWrite) return;
    let cancelled = false;
    startCamera().then(() => {
      if (cancelled) return;
      frameRef.current = makeCloudFrame(0);
      startTimeRef.current = performance.now();
      setStatus(current => current === 'idle' ? 'preview' : current);
    });
    return () => { cancelled = true; };
    // 처음 한 번만 실행한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function start() {
    if (status !== 'idle' && status !== 'preview') return;
    // iPhone 권한 창은 터치 직후에만 뜨므로 await 전에 먼저 요청한다
    const permission = requestOrientationPermission();
    setStatus('starting');
    autoFrontRef.current = canWrite;
    if (!(await startCamera())) setNotice('카메라를 켤 수 없어요. 말풍선만 보여 드릴게요.');
    if (await permission === 'denied') {
      setControl('drag');
      setNotice('동작 및 방향 권한이 없어 화면을 끌어서 둘러봐야 해요.');
    }
    setStatus('aligning');
  }

  // 지금 카메라가 보는 방향을 "정면"으로 정한다. 나중에 NFC를 태깅하는 순간으로 바뀐다
  function setFront() {
    const rotation = currentRotation();
    if (!rotation) return;
    frameRef.current = makeCloudFrame(cameraYaw(rotation));
    startTimeRef.current = performance.now();
    setStatus('running');
  }

  // 안내창을 닫으면 바로 둘러보기를 시작한다. 이 탭이 iPhone 방향 권한 요청에 필요한 사용자 동작이 된다
  function closeGate() {
    setGate(null);
    void start();
  }

  // 정면 다시 맞추기: 쓰던 글은 닫는다
  function realign() {
    closeComposer();
    setViewingId(null);
    setStatus('aligning');
  }

  // 탭한 방향에 메시지를 놓을 수 있으면 작성창을 연다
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

  // 내 말풍선 수정: 위치는 그대로 두고 글과 색만 바꾼다
  function startEditing(message: GuestbookMessage) {
    setViewingId(null);
    setEditingId(message.id);
    setDraftText(message.text);
    setColor(message.color);
  }

  function submitDraft(event: React.FormEvent) {
    event.preventDefault();
    const text = draftText.trim();
    if (!text) return;
    if (editingId) {
      setMessages(list => list.map(message => message.id === editingId ? { ...message, text, color } : message));
      // 글이 바뀌면 말풍선 크기도 바뀌므로 다시 잰다
      bubbleSizes.current.delete(editingId);
      setEditingId(null);
      setDraftText('');
      showFlash('방명록을 수정했어요');
      return;
    }
    const cloud = frameRef.current;
    if (!draftRay || !cloud) return;
    // 지금까지 돈 각도를 빼서 저장하므로, 남기는 순간 탭했던 자리에 나타나 구름과 함께 돈다
    const seconds = cloudSeconds();
    const position = cloudPositionAt(draftRay, cloud, seconds)
      ?? { angle: (360 - (seconds / CLOUD_PERIOD_SECONDS * 360) % 360) % 360, radius: MIN_RADIUS, height: 0 };
    lastWriteRef.current = Date.now();
    setMessages(list => [...list, { id: `local-${Date.now()}`, spotId: spotId ?? 'preview', text, color, mine: true, ...position }]);
    setDraftRay(null);
    setDraftText('');
    showFlash('방명록을 남겼어요! 아직은 이 기기에서만 보여요');
  }

  // 포인터: 거의 안 움직이고 떼면 탭(작성). 센서가 없을 때(PC 등)는 끌어서 둘러보기
  const dragRef = useRef<{ x: number; y: number; startX: number; startY: number; messageId: string | null } | null>(null);
  function onPointerDown(event: React.PointerEvent) {
    const target = event.target as Element;
    if (!sensing || target.closest(NO_TAP)) return;
    // 말풍선 위에서 눌렀으면 그 메시지를 기억한다 (탭이면 전체 내용 창, 아니면 작성)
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
    const down = dragRef.current;
    dragRef.current = null;
    if (!down || status !== 'running' || composing || viewingId) return;
    if (Math.hypot(event.clientX - down.startX, event.clientY - down.startY) > TAP_SLOP) return;
    if (down.messageId) {
      backdropPressRef.current = false;
      setViewingId(down.messageId);
    }
    else openComposer(event.clientX, event.clientY);
  }
  function onPointerCancel() { dragRef.current = null; }

  const canSetFront = control === 'drag' || hasReading;
  const composing = draftRay !== null || editingId !== null;
  const hint = status !== 'running' || composing || viewingId ? ''
    : !canWrite ? '둘러보기 모드예요. NFC를 태깅하면 남길 수 있어요'
    : control === 'drag' ? '끌어서 둘러보고, 탭해서 방명록을 남겨 보세요' : '화면을 탭해서 방명록을 남겨 보세요';
  const draftColors = bubbleColors(color);
  const isCustomColor = !(PALETTE as readonly string[]).includes(color);
  const draftLength = Array.from(draftText).length;
  const viewing = messages.find(message => message.id === viewingId) ?? null;
  const viewingColors = viewing ? bubbleColors(viewing.color) : null;

  return <main className={`mobile-shell ${styles.screen}`}>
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
      onPointerCancel={onPointerCancel}
    >
      <video ref={videoRef} className={styles.camera} playsInline muted />
      <div className={styles.bubbles} aria-label="방명록 메시지">
        {(status === 'running' || status === 'preview') && messages.map(message => {
          const colors = bubbleColors(message.color);
          const preview = previewText(message.text);
          return <div
            key={message.id}
            ref={element => { if (element) bubbleRefs.current.set(message.id, element); else bubbleRefs.current.delete(message.id); }}
            className={styles.anchor}
            style={{ visibility: 'hidden' }}
          >
            {/* 말풍선을 탭하면 전체 내용 창이 뜬다 */}
            <div className={styles.bubble} style={{ background: colors.background, color: colors.text }} data-message-id={message.id}>
              {preview.truncated ? <>{preview.text}… <span className={styles.more}>더보기</span></> : message.text}
              <span className={styles.tail} style={{ background: colors.solid }} aria-hidden="true" />
            </div>
          </div>;
        })}
      </div>

      {!gate && (status === 'idle' || status === 'starting') && <button type="button" className={styles.start} onClick={start} disabled={status === 'starting'}>
        {status === 'starting' ? '카메라를 켜는 중…' : canWrite ? '탭해서 AR 방명록 시작' : '탭해서 AR 방명록 둘러보기'}
      </button>}

      {status === 'aligning' && <div className={styles.align}>
        <span className={styles.crosshair} aria-hidden="true" />
        {/* NFC로 왔으면 태그 쪽이 정면, 아니면 원하는 방향 아무 데나 */}
        <p className={styles.alignText}>
          {canWrite ? <>태깅한 NFC 태그를 화면 가운데에 두고</> : <>방명록을 띄울 방향을 화면 가운데에 두고</>}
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
          <div className={`${styles.bubble} ${styles.draftBubble}`} style={{ background: draftColors.background, color: draftColors.text }}>
            {draftText.trim() ? previewText(draftText.trim()).text : '탭한 자리에 남겨져요'}
            <span className={styles.tail} style={{ background: draftColors.solid }} aria-hidden="true" />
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
          <span className={styles.counter}>{draftLength}/{MAX_LENGTH}</span>
          <button type="button" className={styles.cancel} onClick={closeComposer}>취소</button>
          <button type="submit" className={styles.submit} disabled={!draftText.trim()}>{editingId ? '수정하기' : '남기기'}</button>
        </div>
      </form>}

      {viewing && viewingColors && <div
        className={styles.viewer}
        onPointerDown={() => { backdropPressRef.current = true; }}
        onClick={() => { if (backdropPressRef.current) setViewingId(null); backdropPressRef.current = false; }}
        data-no-tap
      >
        <div
          className={styles.viewerCard}
          style={{ background: viewingColors.solid, color: viewingColors.text }}
          role="dialog"
          aria-modal="true"
          aria-label="방명록 전체 보기"
          onClick={event => event.stopPropagation()}
          onPointerDown={event => event.stopPropagation()}
        >
          {viewing.mine && <span className={styles.viewerBadge}>내 방명록</span>}
          <p className={styles.viewerText}>{viewing.text}</p>
          <div className={styles.viewerActions}>
            {viewing.mine && <button type="button" className={styles.viewerEdit} onClick={() => startEditing(viewing)}>수정</button>}
            <button type="button" className={styles.viewerClose} onClick={() => setViewingId(null)} autoFocus>닫기</button>
          </div>
        </div>
      </div>}

      {(flash || notice || hint) && <p className={styles.notice}>{flash || notice || hint}</p>}
    </div>

    {/* Figma: AR 방명록 태깅 (691:1590) */}
    {gate && <div className={styles.dialog} role="alertdialog" aria-labelledby="nfc-title" aria-describedby="nfc-body">
      <div className={styles.dialogContent}>
        <p id="nfc-title" className={styles.dialogTitle}>NFC 태깅</p>
        <p id="nfc-body" className={styles.dialogBody}>
          {gate === 'ask' ? '방명록 NFC를 찾아 태깅해주세요!' : '방명록 표지판의 NFC에 휴대폰 뒷면을 대 주세요. 태깅하면 작성 화면이 열려요.'}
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

    <div className={styles.palette} role="radiogroup" aria-label="말풍선 색">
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
      {/* 무지개: 투명한 색 선택 input을 위에 덮어서 누르면 기기의 색 선택 창이 열린다 */}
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
    </div>
  </main>;
}
