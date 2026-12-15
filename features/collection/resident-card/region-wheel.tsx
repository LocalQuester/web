'use client';

import Image from 'next/image';
import { useEffect, useId, useRef, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from 'react';
import { formatCardDate, type ResidentCardEntry } from './resident-card-data';
import { REGION_CHARACTER } from './regions';
import {
  dragPosition, easeOutCubic, itemLayout, nearestIndex, relativeOffset, snapTarget, stepTarget, targetForIndex,
} from './resident-card-wheel';
import styles from './region-wheel.module.css';

const ASSETS = '/figma/collection/resident-card';

const DISC_BAKED_OPACITY = 0.72;

const DRAG_THRESHOLD = 6;
const IDLE_RELEASE_MS = 80;
const ARROW_STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

type Drag = {
  pointerId: number;
  startX: number;
  startPosition: number;
  lastPosition: number;
  lastTime: number;
  velocity: number;
  moved: boolean;
  pressedIndex: number | null;
};

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribeReducedMotion, () => window.matchMedia(REDUCED_MOTION).matches, () => false);
}

export function RegionWheel({ entries, position, onPositionChange, labelledBy }: {
  entries: readonly ResidentCardEntry[];
  position: number;
  onPositionChange: (position: number) => void;
  labelledBy: string;
}) {
  const idBase = useId();
  const reducedMotion = usePrefersReducedMotion();
  const count = entries.length;
  const selected = nearestIndex(position, count);

  const positionRef = useRef(position);
  const targetRef = useRef(position);
  const frameRef = useRef<number | null>(null);
  const dragRef = useRef<Drag | null>(null);

  useEffect(() => {
    if (frameRef.current === null && !dragRef.current) positionRef.current = position;
  }, [position]);

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
  }, []);

  function move(next: number) {
    positionRef.current = next;
    onPositionChange(next);
  }

  function stopAnimation() {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
  }

  function animateTo(target: number) {
    stopAnimation();
    targetRef.current = target;
    const from = positionRef.current;
    if (reducedMotion || from === target) {
      move(target);
      return;
    }
    const duration = Math.min(550, 240 + Math.abs(target - from) * 110);
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / duration;
      move(from + (target - from) * easeOutCubic(t));
      frameRef.current = t < 1 ? requestAnimationFrame(tick) : null;
    };
    frameRef.current = requestAnimationFrame(tick);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopAnimation();
    const item = (event.target as Element).closest<HTMLElement>('[data-index]');
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startPosition: positionRef.current,
      lastPosition: positionRef.current,
      lastTime: event.timeStamp,
      velocity: 0,
      moved: false,
      pressedIndex: item ? Number(item.dataset.index) : null,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) < DRAG_THRESHOLD) return;
    drag.moved = true;
    const next = dragPosition(drag.startPosition, dx);
    const dt = event.timeStamp - drag.lastTime;
    if (dt > 0) drag.velocity = 0.8 * ((next - drag.lastPosition) / dt) + 0.2 * drag.velocity;
    drag.lastPosition = next;
    drag.lastTime = event.timeStamp;
    move(next);
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (!drag.moved && !cancelled && drag.pressedIndex !== null) {
      animateTo(targetForIndex(drag.pressedIndex, positionRef.current, count));
      return;
    }
    const idle = event.timeStamp - drag.lastTime > IDLE_RELEASE_MS;
    animateTo(snapTarget(positionRef.current, cancelled || idle || reducedMotion ? 0 : drag.velocity));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const from = frameRef.current !== null ? targetRef.current : positionRef.current;
    let target: number | null = null;
    if (event.key in ARROW_STEPS) target = stepTarget(from, ARROW_STEPS[event.key]);
    else if (event.key === 'Home') target = targetForIndex(0, from, count);
    else if (event.key === 'End') target = targetForIndex(count - 1, from, count);
    if (target === null) return;
    event.preventDefault();
    animateTo(target);
  }

  if (!count) return null;

  return <div
    className={styles.wheel}
    role="listbox"
    tabIndex={0}
    aria-orientation="horizontal"
    aria-labelledby={labelledBy}
    aria-activedescendant={`${idBase}-${selected}`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={event => finishDrag(event, false)}
    onPointerCancel={event => finishDrag(event, true)}
    onLostPointerCapture={event => finishDrag(event, true)}
    onKeyDown={onKeyDown}
  >
    <Image className={styles.arch} src={`${ASSETS}/arch.svg`} alt="" width={402} height={236} unoptimized draggable={false} />

    {entries.map((entry, index) => {
      const offset = relativeOffset(index, position, count);
      const layout = itemLayout(offset);
      if (layout.hidden) return null;
      const isSelected = index === selected;
      const { region, card } = entry;
      return <div
        key={region.id}
        id={`${idBase}-${index}`}
        role="option"
        aria-selected={isSelected}
        aria-label={`${region.name}, ${card ? `${formatCardDate(card.issuedAt)} 발급` : '잠김'}`}
        data-index={index}
        className={styles.item}
        style={{
          transform: `translate(${layout.x}px, ${layout.y}px)`,
          zIndex: Math.round(100 - Math.abs(offset) * 10),
        }}
      >
        <span className={styles.disc} style={{ transform: `scale(${layout.scale})` }} aria-hidden>
          {card && isSelected ? (
            <span className={styles.discArt} style={{ inset: '-10% -20% -30% -20%', opacity: layout.opacity }}>
              <Image src={REGION_CHARACTER.disc} alt="" width={140} height={140} unoptimized draggable={false} />
            </span>
          ) : card ? (
            <span className={styles.discArt} style={{ inset: '-6.94% -13.89% -20.83% -13.89%', opacity: Math.min(1, layout.opacity / DISC_BAKED_OPACITY) }}>
              <Image src={`${ASSETS}/disc-green.svg`} alt="" width={92} height={92} unoptimized draggable={false} />
            </span>
          ) : (
            <span className={styles.locked} style={{ opacity: layout.opacity }}>
              <span className={styles.discArt} style={{ inset: '-6.94% -13.89% -20.83% -13.89%' }}>
                <Image src={`${ASSETS}/disc-locked.svg`} alt="" width={92} height={92} unoptimized draggable={false} />
              </span>
              <Image className={styles.hole} src={`${ASSETS}/lock-hole.svg`} alt="" width={21.6} height={21.6} unoptimized draggable={false} />
              <span className={styles.lock}>🔒</span>
            </span>
          )}
        </span>

        {isSelected ? (
          <span className={styles.selectedLabel} style={{ top: 50 * layout.scale + 6.5, opacity: layout.opacity }} aria-hidden>
            <span className={styles.selectedName}>{region.name}</span>
            <span className={styles.selectedDate}>{card ? `${formatCardDate(card.issuedAt)} 발급` : '아직 받지 않았어요'}</span>
          </span>
        ) : (
          <span
            className={`${styles.label} ${card ? '' : styles.lockedLabel}`}
            style={{ top: 50 * layout.scale + 6, opacity: layout.opacity, transform: `translateX(-50%) rotate(${layout.labelRotate}deg)` }}
            aria-hidden
          >
            {region.name}
          </span>
        )}
      </div>;
    })}
  </div>;
}
