'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { CtaButton } from '../../components/ui/cta-button';
import alertStyles from '../onboarding/profile-photo.module.css';
import { PixelCanvas } from './pixel-canvas';
import { createGrid, gridToPng, isGridEmpty, type PixelColor, type PixelGrid } from './pixel-grid';
import {
  QUESTER_MAX, deleteQuester, readMainQuesterId, readQuesters, saveQuester, serverQuesters, setMainQuester, setQuesterLocked, subscribeQuesters,
} from './quester-store';
import styles from './quester.module.css';

const palette = [
  ['#ffffff', '흰색'], ['#fdb4c1', '분홍'], ['#fbeae4', '살구'], ['#bde0f8', '하늘'],
  ['#503942', '고동'], ['#7ed39c', '초록'], ['#f0e2a4', '노랑'],
] as const;
const INITIAL_DRAFT_ID = 'draft-initial';
const HISTORY_LIMIT = 50;
const LIMIT_MESSAGE = `퀘스터는 최대 ${QUESTER_MAX}개까지 만들 수 있어요`;
const SAVE_MESSAGES = {
  created: '퀘스터를 만들었어요',
  updated: '퀘스터를 저장했어요',
  limit: LIMIT_MESSAGE,
  storage: '저장 공간이 부족해 저장하지 못했어요',
};

type CardEdit = { grid: PixelGrid; history: PixelGrid[] };
type Card = CardEdit & { id: string; saved: boolean; locked: boolean };

function scrollToSlide(element: HTMLElement | null, index: number) {
  const slide = element?.children[index] as HTMLElement | undefined;
  if (element && slide) element.scrollTo({ left: slide.offsetLeft - (element.clientWidth - slide.offsetWidth) / 2 });
}

const createId = () => `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const remember = (edit: CardEdit) => [...edit.history, edit.grid].slice(-HISTORY_LIMIT);

export function QuesterCreateScreen() {
  const saved = useSyncExternalStore(subscribeQuesters, readQuesters, serverQuesters);
  const mainId = useSyncExternalStore(subscribeQuesters, readMainQuesterId, () => null);
  const [draftIds, setDraftIds] = useState<string[]>([]);
  const [edits, setEdits] = useState<Partial<Record<string, CardEdit>>>({});
  const [active, setActive] = useState(0);
  const [color, setColor] = useState<PixelColor>('#503942');
  const [mirror, setMirror] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const pendingScrollId = useRef<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const toastSeq = useRef(0);

  const savedIds = new Set(saved.map(q => q.id));
  const ids = [...savedIds, ...draftIds.filter(id => !savedIds.has(id))].slice(0, QUESTER_MAX);
  if (ids.length === 0) ids.push(INITIAL_DRAFT_ID);
  const cards: Card[] = ids.map(id => ({
    id,
    saved: savedIds.has(id),
    locked: saved.find(q => q.id === id)?.locked === true,
    grid: edits[id]?.grid ?? saved.find(q => q.id === id)?.grid ?? createGrid(),
    history: edits[id]?.history ?? [],
  }));
  const canAdd = cards.length < QUESTER_MAX;
  const slideCount = cards.length + 1;
  const activeIndex = Math.min(active, slideCount - 1);
  const activeCard = cards[activeIndex] as Card | undefined;
  const cardKey = ids.join(',');
  const locked = activeCard?.locked === true;
  const customSelected = color !== null && !palette.some(([value]) => value === color);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  useEffect(() => {
    const index = pendingScrollId.current ? cardKey.split(',').indexOf(pendingScrollId.current) : -1;
    pendingScrollId.current = null;
    if (index >= 0) scrollToSlide(list.current, index);
  }, [cardKey]);

  function showToast(message: string) {
    window.clearTimeout(toastTimer.current);
    setToast({ id: ++toastSeq.current, message });
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }

  function syncActive() {
    const [first, second] = Array.from(list.current?.children ?? []) as HTMLElement[];
    if (!first || !list.current) return;
    const step = second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
    setActive(Math.max(0, Math.min(slideCount - 1, Math.round(list.current.scrollLeft / step))));
  }

  function keyDown(event: KeyboardEvent<HTMLUListElement>) {
    const offset = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (event.target !== event.currentTarget || !offset) return;
    event.preventDefault();
    scrollToSlide(list.current, Math.max(0, Math.min(slideCount - 1, activeIndex + offset)));
  }

  function updateCard(card: Card, update: (edit: CardEdit) => CardEdit) {
    setEdits(previous => ({ ...previous, [card.id]: update(previous[card.id] ?? card) }));
  }

  function addCard() {
    if (!canAdd) return showToast(LIMIT_MESSAGE);
    const id = createId();
    pendingScrollId.current = id;
    setDraftIds([...cards.filter(card => !card.saved).map(card => card.id), id]);
  }

  function create() {
    if (!activeCard || isGridEmpty(activeCard.grid)) return;
    const result = saveQuester(activeCard.id, activeCard.grid, gridToPng(activeCard.grid));
    if (result === 'created' || result === 'updated') pendingScrollId.current = activeCard.id;
    showToast(SAVE_MESSAGES[result]);
  }

  function toggleLock(card: Card) {
    if (!setQuesterLocked(card.id, !card.locked)) showToast('잠금을 저장하지 못했어요');
    else if (!card.locked) setEdits(p => ({ ...p, [card.id]: undefined }));
  }

  function toggleMain(card: Card) {
    const isMain = card.id === mainId;
    if (!setMainQuester(isMain ? null : card.id)) showToast('메인 퀘스터를 저장하지 못했어요');
    else showToast(isMain ? '메인 퀘스터를 해제했어요' : '메인 퀘스터로 정했어요');
  }

  function confirmDelete() {
    const index = ids.indexOf(deletingId ?? '');
    setDeletingId(null);
    if (!deleteQuester(ids[index])) return showToast('퀘스터를 삭제하지 못했어요');
    setDraftIds(previous => previous.filter(id => id !== ids[index]));
    setEdits(previous => ({ ...previous, [ids[index]]: undefined }));
    pendingScrollId.current = ids[index + 1] ?? ids[index - 1] ?? INITIAL_DRAFT_ID;
    showToast('퀘스터를 삭제했어요');
  }

  const icon = (name: string, size = 22, height = size) => <Image src={`/figma/quester/${name}.svg`} alt="" width={size} height={height} unoptimized />;

  return <main className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/ar" aria-label="AR 메뉴로 돌아가기">
        <Image src="/figma/quester/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.headerTitle}>AR</h1>
    </header>
    <h2 className={styles.title}>나만의 퀘스터</h2>
    <p className={styles.lead}>아이덴티티를 나타내는 퀘스터를 꾸며보세요</p>

    <ul ref={list} className={styles.carousel} tabIndex={0} aria-label="나만의 퀘스터 목록 (좌우로 넘기기)" onScroll={syncActive} onKeyDown={keyDown}>
      {cards.map((card, index) => <li key={card.id} className={styles.slide} inert={index !== activeIndex} aria-label={`${index + 1}번째 퀘스터`}>
        <section className={styles.card}>
          <div className={styles.cardTop}>
            <span className={styles.counter}>{String(index + 1).padStart(2, '0')} / {String(QUESTER_MAX).padStart(2, '0')}</span>
            {card.saved && <button type="button" className={styles.cardToggle} aria-label="메인 퀘스터" aria-pressed={card.id === mainId} onClick={() => toggleMain(card)}>
              {icon(card.id === mainId ? 'star-on' : 'star-off', 24)}
            </button>}
            {card.saved && <button type="button" className={styles.cardToggle} aria-label="퀘스터 잠금" aria-pressed={card.locked} onClick={() => toggleLock(card)}>
              {icon(card.locked ? 'lock-on' : 'lock-off', 24)}
            </button>}
            {card.saved && <button type="button" className={styles.cardToggle} aria-label="퀘스터 삭제" onClick={() => setDeletingId(card.id)}>
              {icon('delete', 18)}
            </button>}
          </div>

          <div className={styles.drawArea}>
            <PixelCanvas
              grid={card.grid}
              color={color}
              mirror={mirror}
              showGrid={showGrid}
              label={`${index + 1}번째 퀘스터 그리기 판`}
              onStrokeStart={() => updateCard(card, edit => ({ ...edit, history: remember(edit) }))}
              onChange={grid => updateCard(card, edit => ({ ...edit, grid }))}
            />
            {mirror && <Image className={styles.mirrorGuide} src="/figma/quester/mirror-guide.svg" alt="" width={2} height={234} unoptimized />}
            {card.locked && <div className={styles.lockOverlay}>
              <p className={styles.lockBadge}><strong>{icon('lock-badge', 16)}잠긴 퀘스터</strong>잠금을 풀면 편집할 수 있어요</p>
            </div>}
          </div>
        </section>
      </li>)}

      <li className={styles.slide} inert={activeIndex !== cards.length} aria-label="퀘스터 추가">
        <button type="button" className={styles.addCard} aria-disabled={!canAdd} onClick={addCard}>
          <span className={styles.addIcon} aria-hidden="true">+</span>
          <span className={styles.addTitle}>새 퀘스터<br />추가하기</span>
        </button>
      </li>
    </ul>

    <div className={styles.dots} role="group" aria-label="카드 이동">
      {Array.from({ length: slideCount }, (_, index) => <button
        key={index}
        type="button"
        className={styles.dot}
        aria-label={index < cards.length ? `${index + 1}번째 퀘스터로 이동` : '퀘스터 추가 카드로 이동'}
        aria-current={index === activeIndex}
        onClick={() => scrollToSlide(list.current, index)}
      />)}
    </div>

    <div className={`${styles.palette} ${locked ? styles.faded : ''}`} role="group" aria-label="색 고르기">
      {palette.map(([value, name]) => <button
        key={value}
        type="button"
        className={styles.swatch}
        style={{ background: value }}
        aria-label={name}
        aria-pressed={color === value}
        disabled={locked}
        onClick={() => setColor(value)}
      />)}
      <label className={`${styles.swatch} ${styles.custom}`} data-selected={customSelected} title="색 직접 고르기">
        <Image src="/figma/quester/palette-rainbow.png" alt="" width={26} height={26} unoptimized />
        <input
          className={styles.colorInput}
          type="color"
          aria-label="색 직접 고르기"
          disabled={locked}
          value={customSelected ? color : '#ff7a59'}
          onChange={event => setColor(event.target.value)}
        />
      </label>
      <span className={styles.divider} />
      <button type="button" className={`${styles.iconButton} ${styles.eraser}`} aria-label="지우개" aria-pressed={color === null} disabled={locked} onClick={() => setColor(null)}>
        {icon('eraser')}
      </button>
    </div>

    <div className={`${styles.tools} ${locked ? styles.faded : ''}`}>
      <button type="button" className={styles.iconButton} aria-label="대칭" aria-pressed={mirror} disabled={locked} onClick={() => setMirror(value => !value)}>{icon('mirror')}</button>
      <button type="button" className={styles.iconButton} aria-label="모눈" aria-pressed={showGrid} disabled={locked} onClick={() => setShowGrid(value => !value)}>{icon('grid', 18)}</button>
      <span className={styles.divider} />
      <button
        type="button"
        className={`${styles.iconButton} ${styles.undo}`}
        aria-label="되돌리기"
        disabled={!activeCard || locked || activeCard.history.length === 0}
        onClick={() => activeCard && updateCard(activeCard, edit => ({ grid: edit.history.at(-1) ?? edit.grid, history: edit.history.slice(0, -1) }))}
      >{icon('undo', 18.3333, 16.4998)}</button>
      <button
        type="button"
        className={styles.iconButton}
        aria-label="리셋"
        disabled={!activeCard || locked || isGridEmpty(activeCard.grid)}
        onClick={() => activeCard && updateCard(activeCard, edit => ({ grid: createGrid(edit.grid.size), history: remember(edit) }))}
      >{icon('reset')}</button>
    </div>

    <p className={styles.helper}>{locked ? '잠긴 퀘스터는 편집할 수 없어요' : '저장하면 퀘스터가 자동으로 잠겨요'}</p>
    <CtaButton className={styles.cta} disabled={!activeCard || locked || isGridEmpty(activeCard.grid)} onClick={create}>
      퀘스터 생성하기
    </CtaButton>

    {deletingId && <dialog
      ref={element => { if (element && !element.open) element.showModal(); }}
      className={`${alertStyles.alert} ${styles.deleteAlert}`}
      aria-labelledby="quester-delete-title"
      aria-describedby="quester-delete-description"
      onCancel={event => { event.preventDefault(); setDeletingId(null); }}
    >
      <div className={alertStyles.alertContent}>
        <h2 id="quester-delete-title">이 퀘스터를 삭제할까요?</h2>
        <p id="quester-delete-description">삭제하면 되돌릴 수 없어요</p>
      </div>
      <div className={alertStyles.alertActions}>
        <button type="button" onClick={() => setDeletingId(null)}>취소</button>
        <button type="button" onClick={confirmDelete}>삭제</button>
      </div>
    </dialog>}

    <p className={styles.toast} role="status" aria-live="polite">
      {toast && <span key={toast.id}>{toast.message}</span>}
    </p>
  </main>;
}
