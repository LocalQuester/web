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

// 받은 지역 원판. Figma에서 내보낸 그림에 흐림(opacity)이 이미 들어 있어서 그만큼 덜 흐리게 그린다
const DISC_BAKED_OPACITY = 0.72;

// 이만큼(px) 움직여야 끌기로 본다. 그보다 짧으면 누른 칸을 고른 것
const DRAG_THRESHOLD = 6;
// 손을 멈춘 채 이만큼(ms) 지나서 떼면 관성 없이 멈춘다
const IDLE_RELEASE_MS = 80;
const ARROW_STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

type Drag = {
  pointerId: number;
  startX: number;
  startPosition: number;
  lastPosition: number;
  lastTime: number;
  /** 칸/ms */
  velocity: number;
  moved: boolean;
  /** 누른 칸 번호 (빈 곳이면 null) */
  pressedIndex: number | null;
};

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** 움직임 줄이기 설정을 켰는지 */
function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribeReducedMotion, () => window.matchMedia(REDUCED_MOTION).matches, () => false);
}

/**
 * 둥근 회전 선택판. 지역 원판이 원호를 따라 놓이고, 끌거나 키보드 화살표로 돌린다.
 * 손을 떼면 가장 가까운 칸에 멈추고(관성 포함), 끝에서 처음으로 이어진다.
 * 위치는 부모가 갖고(position), 가운데 칸이 선택된 지역이다.
 */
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

  // 끌기·애니메이션 중에는 렌더링을 기다리지 않고 최신 위치를 바로 읽는다
  const positionRef = useRef(position);
  const targetRef = useRef(position);
  const frameRef = useRef<number | null>(null);
  const dragRef = useRef<Drag | null>(null);

  // 부모가 위치를 바꾸면(처음 자리 잡기 등) 따라간다
  useEffect(() => {
    if (frameRef.current === null && !dragRef.current) positionRef.current = position;
  }, [position]);

  // 화면을 떠나면 돌던 애니메이션을 멈춘다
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
    // 멀리 갈수록 조금 더 오래, 그래도 0.55초 안에 멈춘다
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
    // 최근 움직임에 무게를 둔 속도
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
      // 끌지 않고 누르기만 했으면 그 칸을 가운데로
      animateTo(targetForIndex(drag.pressedIndex, positionRef.current, count));
      return;
    }
    const idle = event.timeStamp - drag.lastTime > IDLE_RELEASE_MS;
    animateTo(snapTarget(positionRef.current, cancelled || idle || reducedMotion ? 0 : drag.velocity));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // 애니메이션 중에 연달아 누르면 멈출 칸 기준으로 이어서 넘긴다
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
    {/* Figma: 아치 안내선 (737:1578) */}
    <Image className={styles.arch} src={`${ASSETS}/arch.svg`} alt="" width={402} height={236} unoptimized draggable={false} />

    {entries.map((entry, index) => {
      const offset = relativeOffset(index, position, count);
      const layout = itemLayout(offset);
      // 가운데 근처 몇 칸만 그린다 (92곳을 다 그리면 돌릴 때마다 무거워진다)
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
            // 가운데 받은 주민증: 지역 캐릭터 원판 (Figma 734:1842)
            <span className={styles.discArt} style={{ inset: '-10% -20% -30% -20%', opacity: layout.opacity }}>
              <Image src={REGION_CHARACTER.disc} alt="" width={140} height={140} unoptimized draggable={false} />
            </span>
          ) : card ? (
            // 받은 주민증: 초록 원판 (Figma 734:1838)
            <span className={styles.discArt} style={{ inset: '-6.94% -13.89% -20.83% -13.89%', opacity: Math.min(1, layout.opacity / DISC_BAKED_OPACITY) }}>
              <Image src={`${ASSETS}/disc-green.svg`} alt="" width={92} height={92} unoptimized draggable={false} />
            </span>
          ) : (
            // 아직 못 받은 주민증: 회색 원판 + 자물쇠 (Figma 734:1848)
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
