'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { CtaButton } from '../../../components/ui/cta-button';
import { NicknameField } from '../../onboarding/nickname-field';
import { nicknameStatus } from '../../onboarding/nickname-status';
import { INITIAL_FRAME, photoRect, relativeAspect, type PhotoFrame } from '../receipt/photo-frame';
import { usePhotoFrameGestures } from '../receipt/use-photo-frame-gestures';
import { PORTRAIT_ASPECT, selectedChoiceKey, type CharacterChoice, type StoredQuester } from './resident-card-character';
import { saveCharacterChoice } from './resident-card-character-store';
import { renderFramedPhoto } from './resident-card-image';
import { saveResidentNickname } from './resident-nickname-store';
import styles from './edit-sheet.module.css';

/**
 * 주민증 연필 버튼으로 여는 수정 시트. Figma에 화면이 없어 온보딩 닉네임 입력칸을 그대로 쓴다.
 * 닉네임과 이 지역 캐릭터(기본 · 내 퀘스터 · 갤러리 사진)를 함께 고치고, 저장을 눌러야 둘 다 반영된다.
 * 갤러리 사진은 주민증 캐릭터 칸 모양 안에서 옮기고 확대해 맞춘 뒤 잘라 둔다
 */
export function EditSheet({ nickname: current, regionId, regionName, choice, questers, mainId, defaultSrc, onClose }: {
  nickname: string;
  regionId: string;
  regionName: string;
  choice: CharacterChoice | undefined;
  questers: readonly StoredQuester[];
  mainId: string | null;
  /** 고르지 않았을 때 보이는 캐릭터 (메인 퀘스터, 없으면 지역 기본 캐릭터) */
  defaultSrc: { src: string; pixel: boolean };
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [nickname, setNickname] = useState(current);
  const [isComposing, setIsComposing] = useState(false);
  // 저장 전까지 고른 캐릭터. null은 기본
  const [draft, setDraft] = useState<CharacterChoice | null>(choice ?? null);
  // 맞추는 중인 갤러리 사진 (Blob 주소)
  const [picked, setPicked] = useState<{ url: string; png: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // 내 지금 닉네임은 중복으로 치지 않고, 그대로 두면 검사하지 않는다 (캐릭터만 바꿀 수 있게)
  const status = nicknameStatus(nickname, current);
  const canSave = !isComposing && !busy && (nickname === current || status === 'valid');
  const selected = selectedChoiceKey(draft ?? undefined, questers);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.url); }, [picked]);

  function save() {
    if (!canSave) return;
    if (draft !== (choice ?? null)) {
      const result = saveCharacterChoice(regionId, draft);
      if (result !== 'ok') {
        setError(result === 'quota'
          ? '저장 공간이 부족해요. 더 작은 사진을 고르거나 다른 지역의 갤러리 사진을 지워 주세요.'
          : '저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
        return;
      }
    }
    if (nickname === current || saveResidentNickname(nickname)) onClose();
    else setError('저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // 같은 사진을 다시 골라도 change가 일어나도록 비운다
    event.target.value = '';
    if (!file) return;
    setError('');
    setPicked({ url: URL.createObjectURL(file), png: file.type === 'image/png' });
  }

  async function applyPhoto(frame: PhotoFrame) {
    if (!picked || busy) return;
    setBusy(true);
    try {
      setDraft({ kind: 'image', src: await renderFramedPhoto(picked.url, frame, picked.png) });
    } catch {
      setError('사진을 열 수 없어요. 다른 사진을 골라 주세요.');
    } finally {
      setPicked(null);
      setBusy(false);
    }
  }

  function pick(next: CharacterChoice | null) {
    setDraft(next);
    setError('');
  }

  return <dialog
    ref={dialog}
    className={styles.sheet}
    aria-labelledby="edit-sheet-title"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => {
      // 시트 바깥(어두운 배경)을 누르면 닫는다
      if (event.target === event.currentTarget) onClose();
    }}
  >
    {picked ? <PhotoCrop src={picked.url} busy={busy} onApply={applyPhoto} onCancel={() => setPicked(null)} /> : <form className={styles.body} onSubmit={event => { event.preventDefault(); save(); }}>
      <span className={styles.handle} aria-hidden />
      <h2 id="edit-sheet-title" className={styles.title}>주민증 수정</h2>
      <p className={styles.description}>{regionName} 주민증의 닉네임과 캐릭터를 바꿀 수 있어요.</p>

      <h3 className={styles.groupTitle}>닉네임</h3>
      <NicknameField
        id="resident-nickname"
        value={nickname}
        status={status}
        isComposing={isComposing}
        onValueChange={value => { setNickname(value); setError(''); }}
        onComposingChange={setIsComposing}
      />

      <h3 className={styles.groupTitle}>캐릭터</h3>
      <ul className={styles.grid}>
        <li>
          <button type="button" className={styles.option} aria-pressed={selected === 'default'} onClick={() => pick(null)}>
            <span className={styles.thumb}>
              <Image className={defaultSrc.pixel ? styles.pixel : ''} src={defaultSrc.src} alt="" width={56} height={56} unoptimized />
            </span>
            <span className={styles.label}>기본</span>
          </button>
        </li>
        {questers.map((quester, index) => <li key={quester.id}>
          <button type="button" className={styles.option} aria-pressed={selected === quester.id} onClick={() => pick({ kind: 'quester', id: quester.id })}>
            <span className={styles.thumb}>
              <Image className={styles.pixel} src={quester.image} alt="" width={56} height={56} unoptimized />
            </span>
            <span className={styles.label}>{quester.id === mainId ? '메인' : `퀘스터 ${index + 1}`}</span>
          </button>
        </li>)}
      </ul>
      {questers.length === 0 && <p className={styles.empty}>아직 만든 퀘스터가 없어요. 퀘스터를 만들면 여기에 나와요.</p>}

      <button type="button" className={styles.gallery} aria-pressed={selected === 'image'} onClick={() => fileRef.current?.click()}>
        {draft?.kind === 'image' && <Image className={styles.galleryThumb} src={draft.src} alt="" width={24} height={31} unoptimized />}
        갤러리에서 불러오기
      </button>
      <input ref={fileRef} className={styles.file} type="file" accept="image/*" onChange={pickFile} tabIndex={-1} aria-hidden="true" />

      {error && <p className={styles.error} role="alert">{error}</p>}

      <div className={styles.actions}>
        <button type="button" className={styles.cancel} onClick={onClose}>취소</button>
        <CtaButton type="submit" className={styles.save} disabled={!canSave}>저장</CtaButton>
      </div>
    </form>}
  </dialog>;
}

/** 갤러리 사진 맞추기: 주민증 캐릭터 칸과 같은 모양(2배 크기) 안에서 끌어 옮기고, 두 손가락·휠로 확대한다 */
function PhotoCrop({ src, busy, onApply, onCancel }: {
  src: string; busy: boolean; onApply: (frame: PhotoFrame) => void; onCancel: () => void;
}) {
  const [frame, setFrame] = useState(INITIAL_FRAME);
  const [aspect, setAspect] = useState(1);
  const slotRef = useRef<HTMLDivElement>(null);
  const gestures = usePhotoFrameGestures(slotRef, true, aspect, setFrame);
  const rect = photoRect(frame, aspect);

  return <div className={styles.body}>
    <span className={styles.handle} aria-hidden />
    <h2 id="edit-sheet-title" className={styles.title}>사진 맞추기</h2>
    <p className={styles.description}>끌어서 옮기고, 두 손가락으로 벌려 확대해 주세요.</p>
    <div ref={slotRef} className={styles.crop} {...gestures}>
      <Image src={src} alt="맞출 사진" unoptimized draggable={false} width={1} height={1}
        style={{ left: `${rect.left * 100}%`, top: `${rect.top * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
        onLoad={event => {
          setAspect(relativeAspect(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight, PORTRAIT_ASPECT));
          setFrame(INITIAL_FRAME);
        }} />
    </div>
    <div className={styles.actions}>
      <button type="button" className={styles.cancel} onClick={onCancel} disabled={busy}>취소</button>
      <CtaButton className={styles.save} onClick={() => onApply(frame)} disabled={busy}>{busy ? '맞추는 중…' : '적용'}</CtaButton>
    </div>
  </div>;
}
