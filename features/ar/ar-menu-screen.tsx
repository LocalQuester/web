import Image from 'next/image';
import Link from 'next/link';
import styles from './ar-menu.module.css';

type Tone = 'light' | 'medium' | 'deep';

type MenuCard = {
  id: string;
  title: string;
  description: [string, string];
  tone: Tone;
  href?: string;
};

const cards: MenuCard[] = [
  { id: 'quester-photo', title: 'AR 퀘스터 촬영', description: ['카메라로 내 퀘스터를', '현실 속에서 찍어봐요'], tone: 'light', href: '/ar/camera' },
  { id: 'quester-draw', title: '퀘스터 그리기', description: ['직접 그린 그림으로', '나만의 퀘스터를 꾸며요'], tone: 'medium', href: '/ar/quester' },
  { id: 'guestbook', title: 'AR 방명록', description: ['다녀간 장소에', 'AR 메시지를 남겨요'], tone: 'deep', href: '/ar/guestbook' },
];

function Illustration({ id }: { id: string }) {
  if (id === 'quester-photo') {
    return <div className={styles.illust} aria-hidden="true">
      <Image className={styles.hillBack} src="/figma/ar/quester-hill-back.svg" alt="" width={180} height={57.6797} unoptimized />
      <Image className={styles.hillFront} src="/figma/ar/quester-hill-front.svg" alt="" width={180} height={30} unoptimized />
      <Image className={styles.photo} src="/figma/ar/quester-photo.svg" alt="" width={76} height={88} unoptimized />
    </div>;
  }
  const src = id === 'quester-draw' ? '/figma/ar/draw-illust.svg' : '/figma/ar/guestbook-illust.svg';
  return <div className={styles.illust} aria-hidden="true">
    <Image src={src} alt="" width={180} height={184} unoptimized />
  </div>;
}

function CardContent({ card }: { card: MenuCard }) {
  return <>
    <Illustration id={card.id} />
    <div className={styles.text}>
      <h2 className={styles.title}>{card.title}</h2>
      <p className={styles.description}>{card.description[0]}<br />{card.description[1]}</p>
    </div>
    <span className={styles.arrow} aria-hidden="true">
      <Image src="/figma/ar/arrow-right.svg" alt="" width={16} height={16} unoptimized />
    </span>
  </>;
}

export function ArMenuScreen() {
  return <main className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/home" aria-label="홈으로 돌아가기">
        <Image src="/figma/ar/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.headerTitle}>AR</h1>
      <Link className={styles.help} href="/ar/help" aria-label="AR 도움말">
        <Image src="/figma/ar/help-circle.svg" alt="" width={28} height={28} unoptimized />
        <span aria-hidden="true">?</span>
      </Link>
    </header>
    <nav className={styles.menu} aria-label="AR 메뉴">
      {cards.map(card => {
        const className = `${styles.card} ${styles[card.tone]}`;
        if (!card.href) {
          return <div key={card.id} className={`${className} ${styles.disabled}`} aria-disabled="true">
            <CardContent card={card} />
            <span className={styles.soon}>준비 중</span>
          </div>;
        }
        return <Link key={card.id} className={className} href={card.href}>
          <CardContent card={card} />
        </Link>;
      })}
    </nav>
  </main>;
}
