'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { CtaButton } from '../../components/ui/cta-button';
import { NicknameField } from '../onboarding/nickname-field';
import { nicknameMessages, type NicknameStatus } from '../onboarding/nickname-status';
import { validateNickname } from '../onboarding/nickname-validation';
import { PhotoCropEditor, type PhotoCandidate } from '../onboarding/photo-crop-editor';
import { loadPhoto } from '../onboarding/photo-crop';
import { validatePhotoFile } from '../onboarding/photo-validation';
import { profileChanges, renderAvatar } from './profile-edit';
import styles from './profile-edit-sheet.module.css';

const PHOTO_FAILED = '사진을 열 수 없어요. 다른 사진을 골라 주세요.';

export function ProfileEditSheet({ nickname: current, avatarUrl, onClose }: { nickname: string; avatarUrl: string | null; onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [nickname, setNickname] = useState(current);
  const [isComposing, setIsComposing] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [candidate, setCandidate] = useState<PhotoCandidate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const status = validateNickname(nickname);
  const changes = profileChanges(current, nickname, avatar);
  const canSave = !isComposing && !busy && !!changes && (nickname === current || status === 'valid');
  const preview = avatar ?? avatarUrl;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => () => { if (candidate) URL.revokeObjectURL(candidate.src); }, [candidate]);

  async function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    let src: string | null = null;
    try {
      if (await validatePhotoFile(file)) throw new Error('invalid');
      src = URL.createObjectURL(file);
      const image = await loadPhoto(src);
      setCandidate({ src, width: image.naturalWidth, height: image.naturalHeight });
      src = null;
    } catch {
      setError(PHOTO_FAILED);
    } finally {
      if (src) URL.revokeObjectURL(src);
    }
  }

  async function applyCrop(crop: { x: number; y: number; size: number }) {
    if (!candidate) return;
    try {
      setAvatar(renderAvatar(await loadPhoto(candidate.src), crop));
    } catch {
      setError(PHOTO_FAILED);
    }
    setCandidate(null);
  }

  async function save() {
    if (!canSave) return;
    setBusy(true);
    setError('');
    const response = await fetch('/api/members/me', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(changes),
    }).catch(() => null);
    const body = await response?.json().catch(() => ({}));
    if (response?.ok) {
      onClose();
      router.refresh();
      return;
    }
    setBusy(false);
    if (response?.status === 401) setError('로그인이 필요해요');
    else if (response?.status === 409) setError('이미 사용 중인 닉네임이에요');
    else if (body?.error === 'invalid_nickname' && body.reason in nicknameMessages) setError(nicknameMessages[body.reason as NicknameStatus].replace(/^× /, ''));
    else setError('저장하지 못했어요. 잠시 후 다시 시도해 주세요');
  }

  return <dialog
    ref={dialog}
    className={`${styles.sheet} ${candidate ? styles.full : ''}`}
    aria-labelledby={candidate ? undefined : 'profile-edit-title'}
    aria-label={candidate ? '사진 자르기' : undefined}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={event => { if (event.target === event.currentTarget && !busy) onClose(); }}
  >
    {candidate ? <PhotoCropEditor candidate={candidate} busy={false} onCancel={() => setCandidate(null)} onSave={applyCrop} /> : <form className={styles.body} onSubmit={event => { event.preventDefault(); void save(); }}>
      <span className={styles.handle} aria-hidden />
      <h2 id="profile-edit-title" className={styles.title}>프로필 수정</h2>

      <button type="button" className={styles.photoButton} aria-label="사진 바꾸기" disabled={busy} onClick={() => fileRef.current?.click()}>
        {preview
          ? <Image className={styles.photo} src={preview} alt="프로필 사진" width={112} height={112} unoptimized />
          : <span className={styles.initial} aria-hidden="true">{current.slice(0, 1)}</span>}
      </button>
      <button type="button" className={styles.change} disabled={busy} onClick={() => fileRef.current?.click()}>사진 바꾸기</button>
      <input ref={fileRef} className={styles.file} type="file" accept="image/jpeg,image/png" onChange={pickFile} tabIndex={-1} aria-hidden="true" />

      <h3 className={styles.groupTitle}>닉네임</h3>
      <NicknameField
        id="profile-nickname"
        value={nickname}
        status={status}
        isComposing={isComposing}
        onValueChange={value => { if (busy) return; setNickname(value); setError(''); }}
        onComposingChange={setIsComposing}
      />

      {error && <p className={styles.error} role="alert">{error}</p>}

      <div className={styles.actions}>
        <button type="button" className={styles.cancel} disabled={busy} onClick={onClose}>취소</button>
        <CtaButton type="submit" className={styles.save} disabled={!canSave}>저장</CtaButton>
      </div>
    </form>}
  </dialog>;
}
