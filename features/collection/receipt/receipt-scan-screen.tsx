'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BottomNav } from '../../../components/ui/bottom-nav';
import { CtaButton } from '../../../components/ui/cta-button';
import { saveCardImage, shareCardImage } from '../resident-card/resident-card-image';
import { addStamp } from '../stamps/stamp-store';
import { scanReceipt, type ReceiptInfo } from './receipt-api';
import { captureVideoFrame, loadImageFile, type ReceiptImage } from './receipt-image';
import { ReceiptPaper } from './receipt-paper';
import { INITIAL_FRAME, type PhotoFrame } from './photo-frame';
import { renderReceiptPng } from './receipt-paper-image';
import { receiptRegionParam } from '../resident-card/regions';
import styles from './receipt-scan-screen.module.css';

const ASSETS = '/figma/collection/scan';

// 영수증 글자는 작아서 최대한 높은 화질을 요청한다(안 되면 가능한 만큼)
const CAMERA_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: { ideal: 'environment' },
  width: { ideal: 2560 },
  height: { ideal: 1440 },
};

// 스캔 중 사진 위에서 톡톡 튀는 흰 점들. 자리·크기·박자는 번호로 정해서 서버와 화면이 같다
const DOTS = Array.from({ length: 30 }, (_, i) => ({
  '--x': `${((i * 61.8034) % 100).toFixed(1)}%`,
  '--y': `${((i * 75.4877) % 100).toFixed(1)}%`,
  '--size': `${4 + ((i * 5) % 7)}px`,
  '--delay': `${(((i * 0.381966) % 1) * 1.6).toFixed(2)}s`,
  '--duration': `${0.9 + (i % 3) * 0.25}s`,
}) as CSSProperties);

// capture: 촬영(2단계) / scanning: 스캔 중(3단계) / done·failed: 결과
/** 화면의 영수증과 같은 글꼴로 PNG 파일을 만든다 */
async function renderReceiptFile(receipt: ReceiptInfo, photo: string | null, frame: PhotoFrame, paper: HTMLElement | null) {
  const font = paper ? getComputedStyle(paper).fontFamily : 'monospace';
  return new File([await renderReceiptPng(receipt, photo, frame, font)], `localquester-receipt-${Date.now()}.png`, { type: 'image/png' });
}

type Phase = 'capture' | 'scanning' | 'done' | 'failed';
type Camera = 'starting' | 'ready' | 'unavailable';

export function ReceiptScanScreen() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('capture');
  const [camera, setCamera] = useState<Camera>('starting');
  const [image, setImage] = useState<ReceiptImage | null>(null);
  // 성공해서 새로 받은 스탬프 ID (스탬프 화면에서 강조)와 영수증 내용
  const [newStampId, setNewStampId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  // 실패 이유별 문구: 중복·지역 외는 따로 알려 주고, 나머지는 공통 문구
  const [failMessage, setFailMessage] = useState('');
  // 완료 화면: 사진 칸에 넣은 사진과 그 배치, 저장·공유할 영수증 그림(미리 만들어 둔다)
  const [photo, setPhoto] = useState<string | null>(null);
  const [frame, setFrame] = useState<PhotoFrame>(INITIAL_FRAME);
  const [prepared, setPrepared] = useState<{ photo: string | null; frame: PhotoFrame; file: File } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState('');
  const paperRef = useRef<HTMLElement>(null);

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
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  // 공유 창은 버튼을 누른 직후에 열어야 하는 브라우저(Safari)가 있어서, 영수증 그림을 미리 만들어 둔다 (사진을 움직이는 동안은 기다린다)
  useEffect(() => {
    if (!receipt) return;
    let cancelled = false;
    const timer = setTimeout(() => renderReceiptFile(receipt, photo, frame, paperRef.current)
      .then(file => { if (!cancelled) setPrepared({ photo, frame, file }); })
      .catch(() => undefined), 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [receipt, photo, frame]);

  // 스캔: 사진을 서버로 보낸다
  useEffect(() => {
    if (phase !== 'scanning' || !image) return;
    const controller = new AbortController();
    // 개발용 가짜 응답 종류 (?mock=fail|region|duplicate)
    const mock = new URLSearchParams(window.location.search).get('mock');
    const region = receiptRegionParam();
    scanReceipt(image.blob, { signal: controller.signal, mock, region })
      .then(result => {
        if (result.ok) {
          // 스캔 성공 = 스탬프 하나 찍기
          addStamp(result.stamp);
          setNewStampId(result.stamp.id);
          setReceipt(result);
          setPhase('done');
        } else {
          setFailMessage(
            result.reason === 'duplicate' ? '이미 사용된 영수증입니다.'
              : result.reason === 'out-of-region' ? '미션 지역이 아닙니다.'
              : '영수증 스캔에 실패했습니다.',
          );
          setPhase('failed');
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [phase, image]);

  function acceptImage(next: ReceiptImage) {
    setImage(next);
    setNotice('');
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

  /** 이미지 저장 / 공유하기. 그림은 이 기기 안에서만 만들고, 서버로 보내지 않는다 */
  async function exportReceipt(kind: 'save' | 'share') {
    if (!receipt || exporting) return;
    setExporting(true);
    setExportNotice('');
    try {
      const file = prepared?.photo === photo && prepared.frame === frame ? prepared.file : await renderReceiptFile(receipt, photo, frame, paperRef.current);
      const outcome = kind === 'save' ? await saveCardImage(file) : await shareCardImage(file, '영수증');
      if (outcome === 'downloaded') setExportNotice(kind === 'save' ? '영수증 이미지를 저장했어요.' : '이 브라우저는 이미지 공유를 지원하지 않아 이미지로 저장했어요.');
    } catch {
      setExportNotice(kind === 'save' ? '이미지를 저장하지 못했어요.' : '공유하지 못했어요.');
    } finally {
      setExporting(false);
    }
  }

  const fullScreen = phase === 'capture' || phase === 'scanning';

  return <div className={`mobile-shell ${styles.screen} ${fullScreen ? styles.fullScreen : ''}`}>
    {/* Figma: 수집-영수증 촬영 627:1909 / 스캔 중 806:1710 / 완료 806:1632 / 실패 670:1444 */}
    {phase === 'capture' && <video ref={videoRef} className={styles.camera} playsInline muted />}
    {phase === 'scanning' && image && <Image className={styles.camera} src={image.url} alt="" fill unoptimized />}

    <header className={styles.header}>
      <Link className={styles.back} href="/collection/stamps" replace aria-label="스탬프 화면으로 돌아가기">
        <Image src="/figma/collection/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.title}>영수증 스캔</h1>
    </header>

    {fullScreen && <div className={styles.frame}>
      {/* 모서리 가이드: 영수증을 이 안에 맞춰 찍는다 */}
      <span className={`${styles.corner} ${styles.topLeft}`} aria-hidden="true"><Image src={`${ASSETS}/corner-left.svg`} alt="" width={36} height={33.7447} unoptimized /></span>
      <span className={`${styles.corner} ${styles.topRight}`} aria-hidden="true"><Image src={`${ASSETS}/corner-right.svg`} alt="" width={36} height={33.7447} unoptimized /></span>
      <span className={`${styles.corner} ${styles.bottomLeft}`} aria-hidden="true"><Image src={`${ASSETS}/corner-left.svg`} alt="" width={36} height={33.7447} unoptimized /></span>
      <span className={`${styles.corner} ${styles.bottomRight}`} aria-hidden="true"><Image src={`${ASSETS}/corner-right.svg`} alt="" width={36} height={33.7447} unoptimized /></span>

      {/* 스캔 중: OCR이 글자를 찾는 듯 여러 군데서 점이 톡톡 튄다 */}
      {phase === 'scanning' && <div className={styles.dots} aria-hidden="true">
        {DOTS.map((style, index) => <span key={index} className={styles.dot} style={style} />)}
      </div>}
    </div>}

    {phase === 'capture' && <>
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
    </>}


    {phase === 'done' && receipt && <main className={styles.body} aria-label="영수증 스캔 완료">
      <ReceiptPaper ref={paperRef} receipt={receipt} photo={photo} frame={frame} onFrame={setFrame}
        onPhoto={file => { setPhoto(URL.createObjectURL(file)); setFrame(INITIAL_FRAME); }} />
      <div className={styles.actions}>
        <button type="button" className={styles.save} disabled={exporting} onClick={() => exportReceipt('save')}>이미지 저장</button>
        <button type="button" className={styles.share} disabled={exporting} onClick={() => exportReceipt('share')}>공유하기</button>
      </div>
      <p className={styles.exportNotice} role="status">{exportNotice}</p>
      <CtaButton className={styles.done} onClick={() => router.replace(newStampId ? `/collection/stamps?new=${encodeURIComponent(newStampId)}` : '/collection/stamps')}>완료</CtaButton>
    </main>}

    {phase === 'failed' && <>
      <main className={styles.body} />
      <div className={styles.alert} role="alertdialog" aria-modal="true" aria-labelledby="scan-failed-title" aria-describedby="scan-failed-message">
        <div className={styles.alertContent}>
          <p id="scan-failed-title" className={styles.alertTitle}>스캔 실패</p>
          <p id="scan-failed-message" className={styles.alertMessage}>{failMessage}{'\n'}다시 스캔하시겠습니까?</p>
        </div>
        <div className={styles.alertActions}>
          <button type="button" className={styles.alertAction} onClick={retry} autoFocus>예</button>
          <button type="button" className={`${styles.alertAction} ${styles.alertNo}`} onClick={() => router.replace('/collection/stamps')}>아니요</button>
        </div>
      </div>
    </>}

    {!fullScreen && <BottomNav />}
  </div>;
}
