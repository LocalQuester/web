'use client';

import 'pretendard/dist/web/static/pretendard.css';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { createArCamera, type ArCamera, type Phase } from './ar-camera';
import { captureFileName } from './capture';
import { CutoutEditor } from './cutout-editor';
import type { CutoutChoice } from './cutout-image';
import styles from './camera.module.css';

const ICONS = '/figma/ar/camera';
type Capture = { url: string; file: File; video: boolean };
type Cutout = { source: HTMLCanvasElement; resolve: (choice: CutoutChoice | null) => void };

export function CameraScreen() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const camera = useRef<ArCamera | null>(null);
  const [phase, setPhase] = useState<Phase>('preview');
  const [mode, setMode] = useState<'photo' | 'video'>('photo');
  const [recording, setRecording] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [status, setStatus] = useState('');
  const [processing, setProcessing] = useState<string | null>(null);
  const [capture, setCapture] = useState<Capture | null>(null);
  const [cutout, setCutout] = useState<Cutout | null>(null);

  useEffect(() => {
    let timer = 0;
    const input = galleryInput.current!;
    const instance = createArCamera(
      { root: root.current!, canvas: canvas.current!, video: video.current!, surface: surface.current! },
      {
        status(message, persist = false) {
          setStatus(message);
          clearTimeout(timer);
          if (!persist) timer = window.setTimeout(() => setStatus(''), 3500);
        },
        clearStatus: (message) => setStatus((current) => (current === message ? '' : current)),
        phase: setPhase,
        recording: setRecording,
        preparing: setPreparing,
        processing: setProcessing,
        capture: (blob, mimeType) => setCapture({
          url: URL.createObjectURL(blob),
          file: new File([blob], captureFileName(mimeType), { type: (blob.type || mimeType).split(';')[0] }),
          video: !mimeType.startsWith('image/'),
        }),
        cutout: (source) => new Promise((resolve) => setCutout({ source, resolve })),
      },
    );
    camera.current = instance;
    input.addEventListener('cancel', instance.galleryCancel);
    return () => {
      clearTimeout(timer);
      input.removeEventListener('cancel', instance.galleryCancel);
      instance.dispose();
    };
  }, []);

  useEffect(() => () => { if (capture) URL.revokeObjectURL(capture.url); }, [capture]);

  async function share() {
    try {
      await navigator.share({ files: [capture!.file], title: '로컬 퀘스터 AR' });
    } catch (error) {
      if (error instanceof Error && error.name !== 'AbortError') setStatus(`공유하지 못했어요: ${error.message}`);
    }
  }

  function save() {
    const link = Object.assign(document.createElement('a'), { href: capture!.url, download: capture!.file.name });
    document.body.append(link);
    link.click();
    link.remove();
  }

  function finishCutout(choice: CutoutChoice | null) {
    if (choice === 'gallery') galleryInput.current?.click();
    cutout?.resolve(choice);
    setCutout(null);
  }

  const className = [styles.root, phase === 'ar' && styles.ar, phase === 'gyro' && styles.gyro,
    mode === 'video' && styles.modeVideo, recording && styles.recording].filter(Boolean).join(' ');

  return (
    <div ref={root} className={className} onClick={(event) => camera.current?.rootClick(event.target as Element)}>
      <video ref={video} className={styles.preview} autoPlay muted playsInline aria-hidden="true" />
      <canvas ref={canvas} className={styles.canvas} aria-label="증강현실 화면" />
      <div ref={surface} className={styles.surface} aria-hidden="true" 
        onPointerDown={(event) => camera.current?.pointerDown(event.nativeEvent)}
        onPointerMove={(event) => camera.current?.pointerMove(event.nativeEvent)}
        onPointerUp={(event) => camera.current?.pointerUp(event.nativeEvent)}
        onPointerCancel={(event) => camera.current?.pointerUp(event.nativeEvent)} />
      <div className={styles.status} role="status" aria-live="polite">{status}</div>

      <div className={styles.top}>
        <div className={styles.modeToggle} data-mode={mode} role="radiogroup" aria-label="촬영 모드">
          <span className={styles.modeKnob} aria-hidden="true" />
          {(['video', 'photo'] as const).map((value) => (
            <button key={value} type="button" role="radio" aria-checked={mode === value}
              onClick={() => { if (camera.current?.setMode(value)) setMode(value); }}>
              {value === 'video' ? '비디오' : '사진'}
            </button>
          ))}
        </div>
        <button className={styles.close} type="button" aria-label="닫기" onClick={() => camera.current?.close()}>
          {['left', 'right'].map((side) => (
            <span key={side} className={`${styles.closeHalf} ${styles[side]}`}>
              <Image src={`${ICONS}/close-half.svg`} alt="" width={8.63333} height={15.6333} unoptimized />
            </span>
          ))}
        </button>
      </div>

      <div className={styles.bottom}>
        <button className={styles.gallery} type="button" aria-label="갤러리에서 캐릭터 불러오기" disabled={preparing}
          onClick={() => { if (camera.current?.openGallery()) galleryInput.current?.click(); }}>
          <Image src={`${ICONS}/gallery.svg`} alt="" width={39.216} height={39.216} unoptimized />
        </button>
        <button className={styles.shutter} type="button" aria-label="촬영" onClick={() => camera.current?.shutter()}>
          <Image src={`${ICONS}/shutter.svg`} alt="" width={64} height={64} loading="eager" unoptimized />
        </button>
      </div>
      <input ref={galleryInput} type="file" accept="image/*" hidden onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        camera.current?.galleryFile(file);
      }} />

      {capture && (
        <div className={styles.captureSheet} data-sheet>
          <div className={styles.captureCard}>
            <div className={styles.capturePreview}>
              {capture.video
                ? <video src={capture.url} controls playsInline loop autoPlay muted />
                // eslint-disable-next-line @next/next/no-img-element -- blob URL 미리보기라 next/image 최적화가 필요 없음
                : <img src={capture.url} alt="촬영한 사진" />}
            </div>
            <div className={styles.captureActions}>
              <button className={styles.secondary} type="button" onClick={() => setCapture(null)}>닫기</button>
              <button className={styles.secondary} type="button" hidden={!navigator.canShare?.({ files: [capture.file] })} onClick={share}>공유</button>
              <button type="button" onClick={save}>저장</button>
            </div>
          </div>
        </div>
      )}

      {cutout && <CutoutEditor source={cutout.source} onDone={finishCutout} />}

      {processing && (
        <div className={styles.processing} data-sheet>
          <span className={styles.spinner} aria-hidden="true" />
          <p role="status" aria-live="polite">{processing}</p>
        </div>
      )}
    </div>
  );
}
