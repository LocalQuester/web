'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Point } from './cutout';
import type { CutoutChoice } from './cutout-image';
import styles from './camera.module.css';

type Shape = 'empty' | 'drawing' | 'closed';
type Lasso = { polygon: Point[]; drawing: boolean; scale: number };

function paint(canvas: HTMLCanvasElement, source: HTMLCanvasElement, { polygon, drawing, scale }: Lasso): Shape {
  const context = canvas.getContext('2d')!;
  const ratio = window.devicePixelRatio || 1;
  const shape = drawing ? 'drawing' : polygon.length >= 3 ? 'closed' : 'empty';
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (polygon.length < 2) return shape;
  const path = () => {
    context.beginPath();
    polygon.forEach(([x, y], index) => context[index ? 'lineTo' : 'moveTo'](x * scale, y * scale));
  };
  context.lineJoin = 'round';
  context.lineCap = 'round';
  if (!drawing && polygon.length >= 3) {
    path();
    context.closePath();
    context.rect(0, 0, canvas.width, canvas.height);
    context.fillStyle = 'rgba(26, 33, 30, .45)';
    context.fill('evenodd');
    path();
    context.closePath();
    context.setLineDash([10 * ratio, 7 * ratio]);
    context.lineWidth = 3 * ratio;
    context.strokeStyle = '#fff';
    context.stroke();
    context.setLineDash([]);
    return shape;
  }
  path();
  context.lineWidth = 3.5 * ratio;
  context.strokeStyle = '#2f7d50';
  context.stroke();
  if (drawing) {
    const [x, y] = polygon[polygon.length - 1];
    context.beginPath();
    context.arc(x * scale, y * scale, 12 * ratio, 0, Math.PI * 2);
    context.fillStyle = 'rgba(255, 255, 255, .6)';
    context.fill();
    context.lineWidth = 2 * ratio;
    context.stroke();
  }
  return shape;
}

export function CutoutEditor({ source, onDone }: { source: HTMLCanvasElement; onDone: (choice: CutoutChoice | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const state = useRef<Lasso>({ polygon: [], drawing: false, scale: 1 });
  const [shape, setShape] = useState<Shape>('empty');
  const closed = shape === 'closed';

  const render = () => setShape(paint(canvasRef.current!, source, state.current));

  useEffect(() => {
    const canvas = canvasRef.current!;
    const stage = stageRef.current!;
    const layout = () => {
      const fit = Math.max(0, Math.min(stage.clientWidth / source.width, stage.clientHeight / source.height));
      const ratio = window.devicePixelRatio || 1;
      canvas.style.width = `${source.width * fit}px`;
      canvas.style.height = `${source.height * fit}px`;
      canvas.width = Math.max(1, Math.round(source.width * fit * ratio));
      canvas.height = Math.max(1, Math.round(source.height * fit * ratio));
      state.current.scale = canvas.width / source.width;
      setShape(paint(canvas, source, state.current));
    };
    const observer = new ResizeObserver(layout);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [source]);

  function toImage(event: PointerEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = event.currentTarget.width / rect.width;
    const { scale } = state.current;
    const x = (event.clientX - rect.left) * ratio / scale;
    const y = (event.clientY - rect.top) * ratio / scale;
    return [Math.max(0, Math.min(source.width, x)), Math.max(0, Math.min(source.height, y))];
  }

  function down(event: PointerEvent<HTMLCanvasElement>) {
    Object.assign(state.current, { drawing: true, polygon: [toImage(event)] });
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch {  }
    render();
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const { drawing, polygon, scale } = state.current;
    if (!drawing) return;
    const point = toImage(event);
    const last = polygon[polygon.length - 1];
    if (Math.hypot(point[0] - last[0], point[1] - last[1]) * scale < 3) return;
    polygon.push(point);
    render();
  }

  function up() {
    if (!state.current.drawing) return;
    state.current.drawing = false;
    if (state.current.polygon.length < 3) state.current.polygon = [];
    render();
  }

  return (
    <div className={styles.cutoutSheet} data-sheet>
      <div className={styles.cutoutHeader}>
        <button className={styles.cutoutBack} type="button" aria-label="취소" onClick={() => onDone(null)}>
          <Image src="/figma/ar/camera/back.svg" alt="" width={28} height={28} unoptimized />
        </button>
        <h1>배경 제거</h1>
      </div>
      <div ref={stageRef} className={styles.cutoutStage}>
        <div className={styles.cutoutCard}>
          <canvas ref={canvasRef} aria-label="캐릭터 범위 그리기" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        </div>
      </div>
      <div className={styles.cutoutGuide}>
        <p className={styles.cutoutTitle}>{closed ? '이 범위 안에서 배경을 지울게요' : '사용할 범위를 그려주세요'}</p>
        <p className={styles.cutoutHint}>{closed ? '범위가 좁을수록 캐릭터를 더 정확하게 찾아요' : '그리지 않으면 이미지 전체를 써요'}</p>
      </div>
      <div className={styles.cutoutChips}>
        <button type="button" aria-label="되돌리기" disabled={shape === 'empty'} onClick={() => { state.current.polygon = []; render(); }}>
          <Image src="/figma/ar/camera/undo.svg" alt="" width={39} height={39} unoptimized />
        </button>
        <button type="button" aria-label="갤러리에서 다른 이미지 고르기" onClick={() => onDone('gallery')}>
          <Image src="/figma/ar/camera/pick-image.svg" alt="" width={39} height={39} unoptimized />
        </button>
      </div>
      <button className={styles.cutoutCta} type="button" onClick={() => onDone({ polygon: closed ? state.current.polygon : null })}>
        배경 지우기
      </button>
    </div>
  );
}
