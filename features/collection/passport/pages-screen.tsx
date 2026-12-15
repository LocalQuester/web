'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { BottomNav } from '../../../components/ui/bottom-nav';
import { STAMPS_PER_PAGE, formatPassportDate, pageCount } from './passport-data';
import { PassportStamp } from './passport-stamp';
import { usePassportStamps } from './passport-store';
import styles from './pages-screen.module.css';

const SLOTS = [
  { x: 112.26, y: 122.54, rotate: -5.41, opacity: 0.92 },
  { x: 219.25, y: 280.79, rotate: 9.03, opacity: 0.85 },
  { x: 89.96, y: 433.35, rotate: 8.49, opacity: 0.95 },
];

export function PagesScreen({ newRegionId }: { newRegionId: string | null }) {
  const stamps = usePassportStamps();
  const total = pageCount(stamps.length);
  const newIndex = stamps.findIndex((stamp) => stamp.regionId === newRegionId);
  const [page, setPage] = useState<number | null>(null);
  const swipeStart = useRef<number | null>(null);
  const current = Math.min(page ?? Math.max(0, Math.floor(newIndex / STAMPS_PER_PAGE)), total - 1);
  const go = (next: number) => setPage(Math.max(0, Math.min(total - 1, next)));
  const onPage = stamps.slice(current * STAMPS_PER_PAGE, (current + 1) * STAMPS_PER_PAGE);

  return <div className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/collection/passport" aria-label="디지털 여권으로 돌아가기">
        <Image src="/figma/passport/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.headerTitle}>여권</h1>
    </header>

    <main className={styles.content}>
      <section
        className={styles.frame}
        aria-label={`속지 ${current + 1}쪽, 전체 ${total}쪽`}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') go(current - 1);
          if (event.key === 'ArrowRight') go(current + 1);
        }}
        onPointerDown={(event) => { swipeStart.current = event.clientX; }}
        onPointerUp={(event) => {
          const dx = event.clientX - (swipeStart.current ?? event.clientX);
          swipeStart.current = null;
          if (Math.abs(dx) > 40) go(current + (dx < 0 ? 1 : -1));
        }}
      >
        <div key={current} className={styles.page}>
          <Image className={styles.paper} src="/figma/passport/inner/paper.webp" alt="" fill sizes="354px" priority />
          <p className={styles.label} style={{ top: 17 }}>PASSPORT · VISAS</p>
          <ul className={styles.stamps}>
            {onPage.map((stamp, index) => {
              const slot = SLOTS[index];
              const date = formatPassportDate(stamp.collectedAt);
              return <li key={stamp.regionId} aria-label={`${stamp.regionName} 도장, ${date}`}>
                <PassportStamp
                  className={stamp.regionId === newRegionId ? styles.fresh : ''}
                  name={stamp.regionName}
                  date={date}
                  center={slot}
                />
              </li>;
            })}
          </ul>
          {stamps.length === 0 && current === 0 && <p className={styles.empty}>위치를 인증하면 이곳에 도장이 찍혀요</p>}
          <p className={styles.label} style={{ top: 525 }}>LOCAL QUESTER</p>
        </div>
      </section>

      <nav className={styles.pager} aria-label="속지 넘기기">
        <button type="button" onClick={() => go(current - 1)} disabled={current === 0} aria-label="이전 쪽">‹</button>
        <span className={styles.dots} aria-hidden>
          {Array.from({ length: Math.min(total, 5) }, (_, k) => {
            const i = Math.max(0, Math.min(total - 5, current - 2)) + k;
            return <span key={i} className={i === current ? styles.activeDot : ''} />;
          })}
        </span>
        <button type="button" onClick={() => go(current + 1)} disabled={current === total - 1} aria-label="다음 쪽">›</button>
      </nav>
    </main>

    <BottomNav />
  </div>;
}
