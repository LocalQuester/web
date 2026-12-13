'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from '../../../components/ui/bottom-nav';
import { CtaButton } from '../../../components/ui/cta-button';
import { isResidentCardUnlocked, STAMP_GOAL } from '../stamps/stamp-data';
import { filterRegionStamps, useCurrentCourseRegionId, useStamps } from '../stamps/stamp-store';
import { EditSheet } from './edit-sheet';
import { RegionWheel } from './region-wheel';
import { cardFileName, resolveCardCharacter } from './resident-card-character';
import { useCharacterChoices, useQuesters } from './resident-card-character-store';
import { initialEntryIndex, issuedCount, lastVisitDate, residentCardEntries } from './resident-card-data';
import { renderResidentCardPng, saveCardImage, shareCardImage, type CardImageData } from './resident-card-image';
import { issueResidentCard, useResidentCards } from './resident-card-store';
import { ResidentCardView } from './resident-card-view';
import { nearestIndex } from './resident-card-wheel';
import { useResidentNickname } from './resident-nickname-store';
import { REGION_CHARACTER, getCourseRegions, stampRegionName } from './regions';
import styles from './resident-card-screen.module.css';

const ASSETS = '/figma/collection/resident-card';

type CardContent = Omit<CardImageData, 'fontFamily'>;
type Prepared = { key: string; file: File };

/** 화면과 같은 글꼴로 주민증 그림을 만들어 파일로 */
async function renderCardFile(content: CardContent, fontSource: HTMLElement | null) {
  const fontFamily = fontSource ? getComputedStyle(fontSource).fontFamily : 'sans-serif';
  const blob = await renderResidentCardPng({ ...content, fontFamily });
  return new File([blob], cardFileName(content.regionName), { type: 'image/png' });
}

/** 디지털 주민증 화면. Figma: 디지털 주민증 (727:1699) */
export function ResidentCardScreen({ regionId }: { regionId: string | null }) {
  const stamps = useStamps();
  const currentRegionId = useCurrentCourseRegionId();
  // 주민증은 지금 여행 지역 스탬프로만 받는다
  const currentStamps = useMemo(() => filterRegionStamps(stamps, stampRegionName(currentRegionId)), [stamps, currentRegionId]);
  const cards = useResidentCards();
  const nickname = useResidentNickname();
  const { questers, mainId } = useQuesters();
  const choices = useCharacterChoices();
  const entries = useMemo(() => residentCardEntries(getCourseRegions(), cards), [cards]);

  // 사용자가 돌리기 전에는 ?region= 지역(없으면 가장 최근에 받은 주민증)을 가운데에 둔다.
  // 저장된 주민증은 화면이 뜬 뒤에 읽히므로, 처음 자리는 그때그때 계산한다
  const [position, setPosition] = useState<number | null>(null);
  const wheelPosition = position ?? initialEntryIndex(entries, regionId);
  const entry = entries[nearestIndex(wheelPosition, entries.length)];

  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);

  // 지역마다 고른 캐릭터 → 메인 퀘스터 → 기본 캐릭터
  const placeholder = entry ? REGION_CHARACTER.card : '';
  const character = resolveCardCharacter(entry ? choices[entry.region.id] : undefined, questers, mainId, placeholder);
  const defaultCharacter = resolveCardCharacter(undefined, questers, mainId, placeholder);
  const lastVisit = entry?.card ? lastVisitDate(stampRegionName(entry.region.id) ?? entry.region.name, stamps, entry.card.issuedAt) : null;

  // 저장·공유할 그림 내용. 받은 주민증일 때만 있다
  const plateRef = useRef<HTMLElement>(null);
  const content: CardContent | null = entry?.card
    ? { regionName: entry.region.name, nickname, issuedAt: entry.card.issuedAt, lastVisit, character }
    : null;
  const contentKey = content ? JSON.stringify(content) : '';

  // 공유 창은 버튼을 누른 직후에 열어야 하는 브라우저(Safari)가 있어서, 그림을 미리 만들어 둔다
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  useEffect(() => {
    if (!contentKey) return;
    let cancelled = false;
    renderCardFile(JSON.parse(contentKey) as CardContent, plateRef.current)
      .then(file => { if (!cancelled) setPrepared({ key: contentKey, file }); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [contentKey]);

  const unlocked = isResidentCardUnlocked(currentStamps.length);
  // 지금 코스 지역이고 스탬프를 다 모았으면 이 화면에서도 바로 받을 수 있다
  const canIssueHere = Boolean(entry && !entry.card && entry.region.id === currentRegionId && unlocked);

  // 못 받은 지역을 골랐을 때 버튼 아래 안내
  let lockedMessage = '';
  if (entry && !entry.card && !canIssueHere) {
    lockedMessage = entry.region.id === currentRegionId
      ? `스탬프 ${STAMP_GOAL}개를 모으면 받을 수 있어요. (${currentStamps.length}/${STAMP_GOAL})`
      : '이 지역 여행 코스에서 스탬프를 모으면 받을 수 있어요.';
  }

  /** 이미지 저장 / 공유하기. 그림은 이 기기 안에서만 만들고, 서버로 보내지 않는다 */
  async function exportCard(kind: 'save' | 'share') {
    if (!content || working) return;
    setWorking(true);
    setNotice('');
    try {
      const file = prepared?.key === contentKey ? prepared.file : await renderCardFile(content, plateRef.current);
      const outcome = kind === 'save' ? await saveCardImage(file) : await shareCardImage(file, '디지털 주민증');
      if (outcome === 'downloaded') {
        setNotice(kind === 'save' ? '주민증 이미지를 저장했어요.' : '이 브라우저는 이미지 공유를 지원하지 않아 이미지로 저장했어요.');
      }
    } catch {
      setNotice(kind === 'save' ? '이미지를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.' : '공유하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setWorking(false);
    }
  }

  return <div className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/collection" aria-label="수집 화면으로 돌아가기">
        <Image src="/figma/collection/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.title}>디지털 주민증</h1>
    </header>

    <main className={styles.content}>
      {/* 주민증 받침판 (734:1801) */}
      <section ref={plateRef} className={styles.plate} aria-label="선택한 주민증">
        {entry && <ResidentCardView
          entry={entry}
          nickname={nickname}
          lastVisit={lastVisit}
          character={character}
          onEdit={() => setEditing(true)}
        />}
      </section>

      <div className={styles.actionArea}>
        {canIssueHere && entry ? (
          <CtaButton className={styles.issue} onClick={async () => {
            if (!(await issueResidentCard(entry.region.id, currentStamps.length))) setNotice('주민증을 받지 못했어요. 잠시 후 다시 시도해 주세요.');
          }}>디지털 주민증 받기</CtaButton>
        ) : (
          // 주민증 버튼 (744:1576). 못 받은 지역은 누를 수 없다
          <div className={styles.actions}>
            <button type="button" className={styles.save} disabled={!entry?.card || working} onClick={() => exportCard('save')}>
              <Image src={`${ASSETS}/save.svg`} alt="" width={18} height={18} unoptimized />
              이미지 저장
            </button>
            <button type="button" className={styles.share} disabled={!entry?.card || working} onClick={() => exportCard('share')}>
              <Image src={`${ASSETS}/share.svg`} alt="" width={18} height={18} unoptimized />
              공유하기
            </button>
          </div>
        )}
        <p className={styles.notice} role="status">{notice || lockedMessage}</p>
      </div>

      <div className={styles.listHeader}>
        <h2 id="resident-card-list" className={styles.listTitle}>
          모은 주민증 <span className={styles.listCount}>{issuedCount(entries)}개</span>
        </h2>
        <p className={styles.hint} aria-hidden>좌우로 넘겨 보기 ↔</p>
      </div>

      <RegionWheel
        entries={entries}
        position={wheelPosition}
        onPositionChange={next => { setPosition(next); setNotice(''); }}
        labelledBy="resident-card-list"
      />
    </main>

    <BottomNav />

    {editing && entry && <EditSheet
      nickname={nickname}
      regionId={entry.region.id}
      regionName={entry.region.name}
      choice={choices[entry.region.id]}
      questers={questers}
      mainId={mainId}
      defaultSrc={{ src: defaultCharacter.src, pixel: defaultCharacter.kind === 'quester' }}
      onClose={() => setEditing(false)}
    />}
  </div>;
}
