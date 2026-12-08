'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BottomNav } from '../../../components/ui/bottom-nav';
import { CtaButton } from '../../../components/ui/cta-button';
import { STAMP_GOAL, STAMP_SLOTS, formatStampDate, stampCountMessage, type Stamp } from './stamp-data';
import { useStamps } from './stamp-store';
import styles from './stamp-screen.module.css';

const ASSETS = '/figma/collection/stamps';

/** 모은 스탬프: 초록 배지 + 별 + 날짜·지역 + 흰 핀 */
function CollectedStamp({ stamp }: { stamp: Stamp }) {
  return <>
    <Image className={styles.badge} src={`${ASSETS}/stamp-badge.svg`} alt="" width={70.453} height={70.4436} unoptimized />
    <Image className={styles.star} src={`${ASSETS}/stamp-star.svg`} alt="" width={9.31} height={8.90979} unoptimized />
    <span className={styles.date}>{formatStampDate(stamp.date)}</span>
    <Image className={styles.smallPin} src={`${ASSETS}/stamp-pin.svg`} alt="" width={8.40003} height={8.39889} unoptimized />
    <span className={styles.region}>{stamp.region}</span>
    <Image className={styles.pinBody} src={`${ASSETS}/stamp-pin-body.svg`} alt="" width={27.7203} height={37} unoptimized />
    <Image className={styles.pinDot} src={`${ASSETS}/stamp-pin-dot.svg`} alt="" width={18.7405} height={18.893} unoptimized />
  </>;
}

/** 아직 못 모은 칸: 회색 배지 + 칸 번호 */
function EmptyStamp({ number }: { number: number }) {
  return <>
    <Image className={styles.emptyBadge} src={`${ASSETS}/empty-badge.svg`} alt="" width={70} height={69.9905} unoptimized />
    <Image className={styles.emptyRing} src={`${ASSETS}/empty-ring.svg`} alt="" width={67.653} height={67.644} unoptimized />
    <span className={styles.number}>{number}</span>
    <Image className={styles.pinBody} src={`${ASSETS}/empty-pin-body.svg`} alt="" width={27.7203} height={37} unoptimized />
    <Image className={styles.pinDot} src={`${ASSETS}/empty-pin-dot.svg`} alt="" width={18.7405} height={18.893} unoptimized />
  </>;
}

export function StampScreen({ newStampId }: { newStampId: string | null }) {
  const router = useRouter();
  const stamps = useStamps();
  // 10개를 다 모으면 더 찍을 칸이 없다. 디지털 주민증 발급은 수집 화면에서 따로 한다
  const full = stamps.length >= STAMP_GOAL;

  return <div className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/home" aria-label="홈으로 돌아가기">
        <Image src="/figma/collection/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
    </header>

    <main className={styles.content}>
      {/* Figma: 스탬프 (512:1246) */}
      <section className={styles.card} aria-labelledby="stamp-title">
        <h1 id="stamp-title" className={styles.title}>스탬프 받기</h1>
        <p className={styles.description}>
          구매 내역을 인증하고 지역 스탬프를 하나씩!<br />10개를 모으면 나만의 디지털 주민증이 생겨요.
        </p>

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
      </section>

      <CtaButton className={styles.cta} onClick={() => router.push('/collection/stamps/scan')} disabled={full}>
        {full ? '스탬프를 모두 모았어요' : '영수증 스캔하기'}
      </CtaButton>
    </main>

    <BottomNav />
  </div>;
}
