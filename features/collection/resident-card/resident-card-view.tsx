import Image from 'next/image';
import type { CardCharacter } from './resident-card-character';
import { formatCardDate, type ResidentCardEntry } from './resident-card-data';
import styles from './resident-card-view.module.css';

const ASSETS = '/figma/collection/resident-card';

/**
 * 선택한 지역의 주민증 한 장. Figma: 선택한 주민증 (734:1802)
 * 아직 못 받은 지역이면 그림 대신 자물쇠와 안내 문구를 보여 준다.
 * 이미지 저장 그림(resident-card-image.ts)도 같은 좌표로 그리므로, 자리를 바꾸면 거기도 같이 바꾼다.
 */
export function ResidentCardView({ entry, nickname, lastVisit, character, onEdit }: {
  entry: ResidentCardEntry;
  nickname: string;
  /** 최근 방문일 (YYYY-MM-DD). 못 받은 지역은 null */
  lastVisit: string | null;
  /** 주민증에 그릴 캐릭터 (고른 퀘스터·갤러리 사진, 없으면 메인 퀘스터, 그것도 없으면 기본 캐릭터) */
  character: CardCharacter;
  /** 닉네임·캐릭터 수정 시트 열기 */
  onEdit: () => void;
}) {
  const { region, card } = entry;
  const titleId = `resident-card-${region.id}`;

  return <article className={`${styles.card} ${card ? '' : styles.locked}`} aria-labelledby={titleId}>
    <p className={styles.badge}>DIGITAL RESIDENT ID</p>

    {/* 캐릭터 칸 (734:1821) + 캐릭터 (734:1824) + 잎 (734:1823) */}
    <div className={`${styles.portrait} ${card && character.kind === 'photo' ? styles.photoFrame : ''}`} aria-hidden>
      {!card && <span className={styles.lock}>🔒</span>}
      {/* 기본 캐릭터(위치 핀)·도트 퀘스터는 캐릭터 자리에 맞추고, 갤러리 사진은 칸을 꽉 채운다 */}
      {card && character.kind !== 'photo' && <Image className={`${styles.character} ${character.kind === 'quester' ? styles.pixel : ''}`} src={character.src} alt="" width={104.85} height={150.759} unoptimized />}
      {card && character.kind === 'photo' && <Image className={styles.photo} src={character.src} alt="" width={128.757} height={164.3} unoptimized />}
    </div>
    {card && <Image className={styles.sprout} src={`${ASSETS}/sprout-small.png`} alt="" width={24.986} height={13.2} unoptimized />}

    <h2 id={titleId} className={styles.title}>{region.name}<br />디지털 주민증</h2>
    <dl className={styles.info}>
      <div><dt>이름</dt><dd>{nickname || '닉네임 없음'}</dd></div>
      <div><dt>발급일</dt><dd>{card ? formatCardDate(card.issuedAt) : '아직 받지 않았어요'}</dd></div>
      <div><dt>최근 방문일</dt><dd>{lastVisit ? formatCardDate(lastVisit) : '-'}</dd></div>
    </dl>

    {card && <button type="button" className={styles.edit} onClick={onEdit} aria-label="닉네임·캐릭터 수정">
      <Image src={`${ASSETS}/pencil.svg`} alt="" width={16} height={16} unoptimized />
    </button>}
  </article>;
}
