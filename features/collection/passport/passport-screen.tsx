'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BottomNav } from '../../../components/ui/bottom-nav';
import { CtaButton } from '../../../components/ui/cta-button';
import { usePassportNumber, usePassportStamps } from './passport-store';
import styles from './passport-screen.module.css';

const COVER = '/figma/passport/cover';
const LAYERS = [
  { src: 'background', left: 0, top: 0, width: 354, height: 560 },
  { src: 'dots', left: 0, top: 0, width: 354, height: 560 },
  { src: 'emblem', left: 35.4, top: 147.5, width: 283.2, height: 289.143 },
  { src: 'ring-outer', left: 35.58, top: 147.68, width: 282.84, height: 288.733 },
  { src: 'ring-middle', left: 58.5, top: 171.08, width: 237, height: 241.952 },
  { src: 'ring-inner', left: 82.1, top: 195.16, width: 189.8, height: 193.762 },
];
const px = (box: Record<string, number>) =>
  Object.fromEntries(Object.entries(box).map(([key, value]) => [key, `calc(${value} * var(--px))`]));

export function PassportScreen({ displayName }: { displayName: string | null }) {
  const router = useRouter();
  const stamps = usePassportStamps();
  const number = usePassportNumber();

  return <div className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/collection" aria-label="뒤로 가기">
        <Image src="/figma/passport/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.headerTitle}>디지털 여권</h1>
      <Link className={styles.close} href="/collection" aria-label="닫기">
        <Image src="/figma/passport/close.svg" alt="" width={24} height={24} unoptimized />
      </Link>
    </header>

    <main className={styles.content}>
      <Link className={styles.passport} href="/collection/passport/pages" aria-label={`여권 속지 열기, 도장 ${stamps.length}개`}>
        {LAYERS.map(({ src, ...box }) =>
          <Image key={src} className={styles.layer} src={`${COVER}/${src}.svg`} alt="" width={box.width} height={box.height} unoptimized style={px(box)} />)}
        <span className={styles.brand}><span className={styles.brandTop}>LOCALQUESTER</span><br /><span className={styles.brandBottom}>PASSPORT</span></span>
        <span className={styles.number}>{number ?? '발급 전'}</span>
        <span className={styles.owner}>{displayName ?? '탐험가'} 님</span>
      </Link>

      <CtaButton className={styles.cta} onClick={() => router.push('/collection/passport/verify')}>스탬프 모으기</CtaButton>
    </main>

    <BottomNav />
  </div>;
}
