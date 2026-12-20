'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CtaButton } from '../../components/ui/cta-button';
import { useProfileDraft } from './profile-draft-provider';
import { NicknameField } from './nickname-field';
import { nicknameMessages, type NicknameStatus } from './nickname-status';
import { validateNickname } from './nickname-validation';
import styles from './nickname.module.css';

export function NicknameScreen() {
  const { nickname, setNickname } = useProfileDraft();
  const router = useRouter();
  const [isComposing, setIsComposing] = useState(false);
  const [serverStatus, setServerStatus] = useState<NicknameStatus | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const latestRequest = useRef(0);
  const status = serverStatus ?? validateNickname(nickname);
  const canContinue = status === 'valid' && !isComposing && !saving;

  useEffect(() => () => { latestRequest.current += 1; }, []);

  async function save() {
    const request = ++latestRequest.current;
    setSaving(true);
    setFailed(false);
    const response = await fetch('/api/members/me', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nickname: nickname.normalize('NFC') }),
    }).catch(() => null);
    const body = await response?.json().catch(() => ({}));
    if (request !== latestRequest.current) return;
    if (response?.ok) { router.push('/onboarding/profile-photo'); return; }
    setSaving(false);
    if (response?.status === 401) router.replace('/login');
    else if (response?.status === 409) setServerStatus('duplicate');
    else if (body?.error === 'invalid_nickname' && body.reason in nicknameMessages) setServerStatus(body.reason);
    else setFailed(true);
  }

  return <main className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/onboarding/terms" aria-label="약관 동의 화면으로 돌아가기">
        <Image src="/figma/nickname/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
    </header>
    <form className={styles.form} onSubmit={event => {
      event.preventDefault();
      if (canContinue) void save();
    }}>
      <section className={styles.content} aria-labelledby="nickname-title">
        <h1 id="nickname-title">사용할 닉네임을<br />입력해주세요.</h1>
        <div className={styles.fieldGroup}>
          <NicknameField
            id="nickname"
            value={nickname}
            status={status}
            isComposing={isComposing}
            onValueChange={value => { if (saving) return; setNickname(value); setServerStatus(null); setFailed(false); }}
            onComposingChange={setIsComposing}
          />
          {failed && <p className={` ${styles.error}`} role="alert">저장하지 못했어요. 잠시 후 다시 시도해 주세요</p>}
        </div>
      </section>
      <div className={styles.cta}><CtaButton type="submit" disabled={!canContinue}>다음</CtaButton></div>
    </form>
  </main>;
}
