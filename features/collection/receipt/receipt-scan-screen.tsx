'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BottomNav } from '../../../components/ui/bottom-nav';
import { CtaButton } from '../../../components/ui/cta-button';
import { addStamp } from '../stamps/stamp-store';
import { failureMessage, scanReceipt, waitingProgress, type ScanFailure } from './receipt-api';
import { captureVideoFrame, loadImageFile, type ReceiptImage } from './receipt-image';
import { ScanSteps, type ScanStep } from './scan-steps';
import styles from './receipt-scan-screen.module.css';

const ASSETS = '/figma/collection/scan';

// 영수증 글자는 작아서 최대한 높은 화질을 요청한다(안 되면 가능한 만큼)
const CAMERA_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: { ideal: 'environment' },
  width: { ideal: 2560 },
  height: { ideal: 1440 },
};

// 스캔 완료 화면을 보여 준 뒤 스탬프 화면으로 돌아가기까지(ms)
const DONE_DELAY_MS = 2000;

// capture: 촬영(2단계) / scanning: 스캔 중(3단계) / done·failed: 결과(4단계)
type Phase = 'capture' | 'scanning' | 'done' | 'failed';
type Camera = 'starting' | 'ready' | 'unavailable';

const STEP_OF: Record<Phase, ScanStep> = { capture: 2, scanning: 3, done: 4, failed: 4 };

// 스캔 중 화면의 문서 그림 줄 (Figma 627:2215): 문서 안 위치(top), 길이(width), 초록 줄 여부
const TEXT_LINES = [
  [15, 141, true], [28, 217, false], [41, 204, true], [54, 172, false], [67, 183, false],
  [90, 106, true], [103, 204, true], [116, 172, false], [129, 141, false], [142, 217, false], [155, 183, true],
] as const;

export function ReceiptScanScreen() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('capture');
  const [camera, setCamera] = useState<Camera>('starting');
  const [image, setImage] = useState<ReceiptImage | null>(null);
  const [progress, setProgress] = useState(0);
  const [failure, setFailure] = useState<ScanFailure | null>(null);
  // 성공해서 새로 받은 스탬프 ID (스탬프 화면에서 강조)
  const [newStampId, setNewStampId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // 촬영 단계에서만 카메라를 켠다. 다른 단계로 가거나 화면을 떠나면 끈다
  useEffect(() => {
    if (phase !== 'capture') return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices?.getUserMedia({ video: CAMERA_CONSTRAINTS, audio: false })
      .then(async result => {
        if (cancelled) { result.getTracks().forEach(track => track.stop()); return; }
        stream = result;
        const video = videoRef.current;
        if (video) {
          video.srcObject = result;
          await video.play().catch(() => undefined);
        }
        setCamera('ready');
      })
      .catch(() => {
        if (!cancelled) setCamera('unavailable');
      });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [phase]);

  // 새 사진으로 바뀌거나 화면을 떠나면 이전 사진의 임시 주소를 정리한다
  useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);

  // 스캔: 사진을 서버로 보내고, 기다리는 동안 진행률을 올린다
  useEffect(() => {
    if (phase !== 'scanning' || !image) return;
    const controller = new AbortController();
    const startedAt = performance.now();
    const timer = window.setInterval(() => setProgress(waitingProgress(performance.now() - startedAt)), 100);
    // 개발용 가짜 응답 종류 (?mock=fail|region|duplicate)
    const mock = new URLSearchParams(window.location.search).get('mock');
    scanReceipt(image.blob, { signal: controller.signal, mock })
      .then(result => {
        window.clearInterval(timer);
        if (result.ok) {
          // 스캔 성공 = 스탬프 하나 찍기
          addStamp(result.stamp);
          setNewStampId(result.stamp.id);
          setProgress(100);
          setPhase('done');
        } else {
          setFailure(result.reason);
          setPhase('failed');
        }
      })
      .catch(() => undefined);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [phase, image]);

  // 완료 화면을 잠깐 보여 준 뒤 스탬프 화면으로 돌아간다
  useEffect(() => {
    if (phase !== 'done') return;
    const target = newStampId ? `/collection/stamps?new=${encodeURIComponent(newStampId)}` : '/collection/stamps';
    const timer = window.setTimeout(() => router.replace(target), DONE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [phase, router, newStampId]);

  function acceptImage(next: ReceiptImage) {
    setImage(next);
    setNotice('');
    setProgress(0);
    setFailure(null);
    setPhase('scanning');
  }

  function retry() {
    setImage(null);
    setCamera('starting');
    setPhase('capture');
  }

  async function capture() {
    const video = videoRef.current;
    if (!video || camera !== 'ready' || busy) return;
    setBusy(true);
    try {
      acceptImage(await captureVideoFrame(video));
    } catch {
      setNotice('사진을 찍지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  async function pickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // 같은 사진을 다시 골라도 change가 일어나도록 비운다
    event.target.value = '';
    if (!file || busy) return;
    setBusy(true);
    try {
      acceptImage(await loadImageFile(file));
    } catch {
      setNotice('사진을 열 수 없어요. 다른 사진을 골라 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return <div className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/collection/stamps" aria-label="스탬프 화면으로 돌아가기">
        <Image src="/figma/collection/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.title}>영수증 스캔</h1>
    </header>

    {/* Figma: 수집-영수증 촬영 627:1909 / 스캔 중 627:1949 / 완료 627:2063 / 실패 670:1444 */}
    <main className={styles.body}>
      <ScanSteps current={STEP_OF[phase]} failed={phase === 'failed'} />

      {phase === 'capture' && <div className={styles.stage}>
        <video ref={videoRef} className={styles.camera} playsInline muted />

        {/* 모서리 가이드: 영수증을 이 안에 맞춰 찍는다 */}
        <span className={`${styles.corner} ${styles.topLeft}`} aria-hidden="true"><Image src={`${ASSETS}/corner-left.svg`} alt="" width={36} height={33.7447} unoptimized /></span>
        <span className={`${styles.corner} ${styles.topRight}`} aria-hidden="true"><Image src={`${ASSETS}/corner-right.svg`} alt="" width={36} height={33.7447} unoptimized /></span>
        <span className={`${styles.corner} ${styles.bottomLeft}`} aria-hidden="true"><Image src={`${ASSETS}/corner-left.svg`} alt="" width={36} height={33.7447} unoptimized /></span>
        <span className={`${styles.corner} ${styles.bottomRight}`} aria-hidden="true"><Image src={`${ASSETS}/corner-right.svg`} alt="" width={36} height={33.7447} unoptimized /></span>

        {camera !== 'ready' && <p className={styles.cameraNotice}>
          {camera === 'starting' ? '카메라를 켜는 중…' : '카메라를 켤 수 없어요.\n왼쪽 아래에서 영수증 사진을 골라 주세요.'}
        </p>}

        <button type="button" className={styles.gallery} onClick={() => fileRef.current?.click()} disabled={busy} aria-label="갤러리에서 영수증 사진 고르기">
          <Image src={`${ASSETS}/gallery.svg`} alt="" width={39.216} height={39.216} unoptimized />
        </button>
        <input ref={fileRef} className={styles.file} type="file" accept="image/*" onChange={pickFile} tabIndex={-1} aria-hidden="true" />

        <button type="button" className={styles.shutter} onClick={capture} disabled={camera !== 'ready' || busy} aria-label="영수증 촬영">
          <Image className={styles.shutterOuter} src={`${ASSETS}/shutter-outer.svg`} alt="" width={64} height={64} unoptimized />
          <Image className={styles.shutterInner} src={`${ASSETS}/shutter-inner.svg`} alt="" width={59} height={59} unoptimized />
        </button>

        {notice && <p className={styles.notice} role="alert">{notice}</p>}
      </div>}

      {phase !== 'capture' && <div className={styles.result}>
        {phase === 'scanning' && <div className={styles.document} aria-hidden="true">
          {TEXT_LINES.map(([top, width, green]) => <span key={top} className={`${styles.textLine} ${green ? styles.green : ''}`} style={{ top, width }} />)}
          <Image className={`${styles.glow} ${styles.glowStart}`} src={`${ASSETS}/scan-glow.svg`} alt="" width={110} height={110} unoptimized />
          <Image className={`${styles.glow} ${styles.glowEnd}`} src={`${ASSETS}/scan-glow.svg`} alt="" width={110} height={110} unoptimized />
        </div>}

        {(phase === 'done' || phase === 'failed') && <div className={styles.outcome} role="status">
          <span className={styles.outcomeIcon} aria-hidden="true">
            <Image className={styles.outcomeGlow} src={`${ASSETS}/${phase === 'done' ? 'done-glow' : 'fail-glow'}.svg`} alt="" width={161} height={161} unoptimized />
            <Image className={styles.outcomeCircle} src={`${ASSETS}/${phase === 'done' ? 'done-circle' : 'fail-circle'}.svg`} alt="" width={100.833} height={100.833} unoptimized />
            {phase === 'done'
              ? <span className={styles.check}>✓</span>
              : <Image className={styles.cross} src={`${ASSETS}/fail-x.svg`} alt="" width={44} height={44} unoptimized />}
          </span>
          <p className={styles.outcomeTitle}>{phase === 'done' ? '스캔 완료!' : '스캔 실패'}</p>
          {phase === 'failed' && failure && <p className={styles.outcomeReason}>{failureMessage(failure)}</p>}
        </div>}
      </div>}

      {(phase === 'scanning' || phase === 'done') && <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="영수증 스캔 진행률">
        <Image
          className={`${styles.progressIcon} ${phase === 'scanning' ? styles.spinning : ''}`}
          src={`${ASSETS}/${phase === 'scanning' ? 'progress-spinner' : 'progress-done'}.svg`}
          alt=""
          width={37}
          height={37}
          unoptimized
        />
        {phase === 'scanning'
          ? <div className={styles.progressText}>
            <p className={styles.progressTitle}>영수증을 스캔 중이에요 ...</p>
            <p className={styles.progressSub}>텍스트와 레이아웃을 분석하고 있어요</p>
          </div>
          : <p className={`${styles.progressTitle} ${styles.progressDone}`}>영수증 스캔을 완료했어요!</p>}
        <p className={styles.percent}>{progress}%</p>
        <span className={styles.bar} aria-hidden="true"><span className={styles.barFill} style={{ width: `${progress}%` }} /></span>
      </div>}

      {phase === 'failed' && <CtaButton className={styles.retry} onClick={retry}>영수증 다시 스캔하기</CtaButton>}
    </main>

    <BottomNav />
  </div>;
}
