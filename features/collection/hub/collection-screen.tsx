import Image from 'next/image';
import Link from 'next/link';
import { BottomNav } from '../../../components/ui/bottom-nav';
import styles from './collection-screen.module.css';

type Tone = 'light' | 'medium' | 'deep';

type MenuCard = {
  id: string;
  title: string;
  description: [string, string];
  tone: Tone;
  href: string;
};

const ASSETS = '/figma/collection/hub';

const cards: MenuCard[] = [
  { id: 'passport', title: '디지털 여권', description: ['여행지에서 위치를 인증하고', '여권에 도장을 모아요'], tone: 'light', href: '/collection/passport' },
  { id: 'receipt', title: '영수증 인증', description: ['여행지 가게 영수증을 인증하고', '지역 스탬프를 모아요'], tone: 'medium', href: '/collection/stamps' },
  { id: 'resident-card', title: '디지털 주민증', description: ['스탬프 10개로 받은', '지역 주민증을 확인해요'], tone: 'deep', href: '/collection/resident-card' },
];

/** Figma: 수집 진입 (영수증 인증 · 디지털 주민증) (801:1600) */
export function CollectionScreen() {
  return <div className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/home" aria-label="홈으로 돌아가기">
        <Image src="/figma/collection/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.headerTitle}>수집</h1>
    </header>
    <nav className={styles.menu} aria-label="수집 메뉴">
      {cards.map(card => <Link key={card.id} className={`${styles.card} ${styles[card.tone]}`} href={card.href} aria-label={card.title}>
        <Image className={styles.illust} src={`${ASSETS}/${card.id}-illust.svg`} alt="" width={180} height={184} unoptimized />
        <div className={styles.text}>
          <h2 className={styles.title}>{card.title}</h2>
          <p className={styles.description}>{card.description[0]}<br />{card.description[1]}</p>
        </div>
        <span className={styles.arrow} aria-hidden="true">
          <Image src={`${ASSETS}/arrow-right.svg`} alt="" width={16} height={16} unoptimized />
        </span>
      </Link>)}
    </nav>
    <BottomNav />
  </div>;
}
