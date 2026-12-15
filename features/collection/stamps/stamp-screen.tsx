'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { BottomNav } from '../../../components/ui/bottom-nav';
import { CtaButton } from '../../../components/ui/cta-button';
import { issueResidentCard, useResidentCards } from '../resident-card/resident-card-store';
import { getCurrentCourseRegionId, stampRegionName } from '../resident-card/regions';
import { STAMP_GOAL, STAMP_SLOTS, formatStampDate, isResidentCardUnlocked, stampCountMessage, type Stamp } from './stamp-data';
import { useCurrentRegionStamps } from './stamp-store';
import styles from './stamp-screen.module.css';

const ASSETS = '/figma/collection/stamps';

function CollectedStamp({ stamp }: { stamp: Stamp }) {
  const arcId = useId();
  return <>
    <Image className={styles.badge} src={`${ASSETS}/stamp-badge.svg`} alt="" width={70} height={69.9905} unoptimized />
    <Image className={styles.star} src={`${ASSETS}/stamp-star.svg`} alt="" width={8} height={8} unoptimized />
    <Image className={styles.pinBody} src={`${ASSETS}/stamp-pin-body.svg`} alt="" width={27} height={37} unoptimized />
    <Image className={styles.pinDot} src={`${ASSETS}/stamp-pin-dot.svg`} alt="" width={19} height={19} unoptimized />
    <svg className={styles.date} viewBox="0 0 70 70" aria-hidden="true">
      <path id={arcId} d="M1.93 38A33 27.5 0 0 1 67.93 38" fill="none" />
      <text><textPath href={`#${arcId}`} startOffset="50%">{formatStampDate(stamp.date)}</textPath></text>
    </svg>
  </>;
}

function EmptyStamp({ number }: { number: number }) {
  return <>
    <Image className={styles.emptyBadge} src={`${ASSETS}/empty-badge.svg`} alt="" width={70} height={69.9905} unoptimized />
    <Image className={styles.emptyRing} src={`${ASSETS}/empty-ring.svg`} alt="" width={67.653} height={67.644} unoptimized />
    <span className={styles.number}>{number}</span>
    <Image className={styles.emptyPinBody} src={`${ASSETS}/empty-pin-body.svg`} alt="" width={27.7203} height={37} unoptimized />
    <Image className={styles.emptyPinDot} src={`${ASSETS}/empty-pin-dot.svg`} alt="" width={18.7405} height={18.893} unoptimized />
  </>;
}

export function StampScreen({ newStampId }: { newStampId: string | null }) {
  const router = useRouter();
  const stamps = useCurrentRegionStamps();
  const full = isResidentCardUnlocked(stamps.length);
  const regionName = stampRegionName(getCurrentCourseRegionId());
  const hasCard = useResidentCards().some((card) => card.region === regionName);
  const [issueFailed, setIssueFailed] = useState(false);
  useEffect(() => {
    if (full) void issueResidentCard(getCurrentCourseRegionId(), stamps.length);
  }, [full, stamps.length]);

  return <div className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/collection" aria-label="수집으로 돌아가기">
        <Image src="/figma/collection/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.title}>스탬프</h1>
    </header>

    <main className={styles.content}>
      <p className={styles.description}>{STAMP_GOAL}번 인증하면 디지털 주민증을 받아요</p>

      <div className={styles.board}>
        <Image className={styles.road} src={`${ASSETS}/road.svg`} alt="" width={284.749} height={278.007} unoptimized />
        <p className={styles.count} aria-live="polite">{stampCountMessage(stamps.length)}</p>
        <ol className={styles.slots} aria-label={`스탬프 ${STAMP_GOAL}칸 중 ${stamps.length}칸 모음`}>
          {STAMP_SLOTS.map((slot, index) => {
            const stamp = stamps[index];
            return <li
              key={index}
              className={`${styles.slot} ${stamp && stamp.id === newStampId ? styles.fresh : ''}`}
              style={{ left: slot.x, top: slot.y }}
              aria-label={stamp ? `${index + 1}번 스탬프: ${stamp.region}, ${formatStampDate(stamp.date)}` : `${index + 1}번 칸: 아직 없음`}
            >
              {stamp ? <CollectedStamp stamp={stamp} /> : <EmptyStamp number={index + 1} />}
            </li>;
          })}
        </ol>
      </div>

      {!full
        ? <CtaButton className={styles.cta} onClick={() => router.replace('/collection/stamps/scan')}>영수증 스캔하기</CtaButton>
        : hasCard
          ? <p className={styles.earned} role="status">디지털 주민증을 획득했어요</p>
          : <CtaButton className={styles.cta} onClick={async () => setIssueFailed(!await issueResidentCard(getCurrentCourseRegionId(), stamps.length))}>디지털 주민증 받기</CtaButton>}
      {full && !hasCard && issueFailed && <p className={styles.notice} role="alert">주민증 발급에 실패했어요. 잠시 후 다시 시도해 주세요.</p>}
    </main>

    <BottomNav />
  </div>;
}
