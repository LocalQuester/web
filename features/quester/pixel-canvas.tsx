'use client';

import { useEffect, useRef, type PointerEvent } from 'react';
import { cellFromPoint, cellsOnLine, drawGrid, paintCells, type Cell, type PixelColor, type PixelGrid } from './pixel-grid';
import styles from './quester.module.css';

const SCALE = 10;

const gridPath = (n: number) => Array.from({ length: n - 1 }, (_, i) => `M${i + 1} 0V${n}M0 ${i + 1}H${n}`).join('');

export function PixelCanvas({ grid, color, mirror, showGrid, label, onStrokeStart, onChange }: {
  grid: PixelGrid; color: PixelColor; mirror: boolean; showGrid: boolean; label: string;
  onStrokeStart: () => void; onChange: (grid: PixelGrid) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(grid);
  const stroke = useRef<{ pointerId: number; last: Cell | null; dirty: boolean } | null>(null);

  useEffect(() => {
    latest.current = grid;
    const context = canvas.current?.getContext('2d');
    if (context) drawGrid(context, grid, SCALE);
  }, [grid]);

  function cellOf(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return cellFromPoint(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height, grid.size);
  }

  function apply(cells: Cell[]) {
    const next = paintCells(latest.current, cells, color, mirror);
    if (next === latest.current || !stroke.current) return;
    if (!stroke.current.dirty) onStrokeStart();
    stroke.current.dirty = true;
    latest.current = next;
    onChange(next);
  }

  function down(event: PointerEvent<HTMLCanvasElement>) {
    const cell = cellOf(event);
    if (stroke.current || event.button !== 0 || !cell) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    stroke.current = { pointerId: event.pointerId, last: cell, dirty: false };
    apply([cell]);
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const current = stroke.current;
    if (current?.pointerId !== event.pointerId) return;
    const cell = cellOf(event);
    if (!cell) {
      current.last = null;
      return;
    }
    if (current.last && cell.x === current.last.x && cell.y === current.last.y) return;
    apply(current.last ? cellsOnLine(current.last, cell) : [cell]);
    current.last = cell;
  }

  function end(event: PointerEvent<HTMLCanvasElement>) {
    if (stroke.current?.pointerId === event.pointerId) stroke.current = null;
  }

  return <div className={styles.board}>
    <canvas
      ref={canvas}
      className={styles.canvas}
      width={grid.size * SCALE}
      height={grid.size * SCALE}
      role="img"
      aria-label={label}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    />
    {showGrid && <svg className={styles.gridLines} viewBox={`0 0 ${grid.size} ${grid.size}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={gridPath(grid.size)} stroke="#e6ebe8" strokeWidth={0.5} vectorEffect="non-scaling-stroke" fill="none" />
    </svg>}
  </div>;
}
