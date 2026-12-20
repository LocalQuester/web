import Image from 'next/image';
import type { CardCharacter } from './resident-card-character';
import { formatCardDate, type ResidentCardEntry } from './resident-card-data';
import styles from './resident-card-view.module.css';

const ASSETS = '/figma/collection/resident-card';

export function ResidentCardView({ entry, nickname, lastVisit, character, onEdit }: {
  entry: ResidentCardEntry;
  nickname: string;
  lastVisit: string | null;
  character: CardCharacter;
  onEdit: () => void;
}) {
  const { region, card } = entry;
  const titleId = `resident-card-${region.id}`;

  return <article className={`${styles.card} ${card ? '' : styles.locked}`} aria-labelledby={titleId}>
    <p className={styles.badge}>DIGITAL RESIDENT ID</p>

    <div className={`${styles.portrait} ${card && character.kind === 'photo' ? styles.photoFrame : ''}`} aria-hidden>
      {!card && <span className={styles.lock}>🔒</span>}
      {card && character.kind !== 'photo' && <Image className={`${styles.character} ${character.kind === 'quester' ? styles.pixel : ''}`} src={character.src} alt="" width={104.85} height={150.759} unoptimized />}
      {card && character.kind === 'photo' && <Image className={styles.photo} src={character.src} alt="" width={128.757} height={164.3} unoptimized />}
    </div>
    {card && <Image className={styles.sprout} src={`${ASSETS}/sprout-small.png`} alt="" width={24.986} height={13.2} unoptimized />}

    <h2 id={titleId} className={styles.title}>{region.name}<br />디지털 주민증</h2>
    <dl className={styles.info}>
      <div><dt>이름</dt><dd>{card ? nickname || '닉네임 없음' : '-'}</dd></div>
      <div><dt>발급일</dt><dd>{card ? formatCardDate(card.issuedAt) : '-'}</dd></div>
      <div><dt>최근 방문일</dt><dd>{lastVisit ? formatCardDate(lastVisit) : '-'}</dd></div>
    </dl>

    {card && <button type="button" className={styles.edit} onClick={onEdit} aria-label="닉네임·캐릭터 수정">
      <Image src={`${ASSETS}/pencil.svg`} alt="" width={16} height={16} unoptimized />
    </button>}
  </article>;
}
