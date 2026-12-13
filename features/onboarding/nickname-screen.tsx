'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CtaButton } from '../../components/ui/cta-button';
import { useProfileDraft } from './profile-draft-provider';
import { NicknameField } from './nickname-field';
import { nicknameStatus } from './nickname-status';
import styles from './nickname.module.css';

export function NicknameScreen() {
  const { nickname, setNickname } = useProfileDraft();
  const router = useRouter();
  const [isComposing, setIsComposing] = useState(false);
  const status = nicknameStatus(nickname);
  const canContinue = status === 'valid' && !isComposing;

  return <main className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/onboarding/terms" aria-label="약관 동의 화면으로 돌아가기">
        <Image src="/figma/nickname/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
    </header>
    <form className={styles.form} onSubmit={event => {
      event.preventDefault();
      if (canContinue) router.push('/onboarding/profile-photo');
    }}>
      <section className={styles.content} aria-labelledby="nickname-title">
        <h1 id="nickname-title">사용할 닉네임을<br />입력해주세요.</h1>
        <div className={styles.fieldGroup}>
          <NicknameField
            id="nickname"
            value={nickname}
            status={status}
            isComposing={isComposing}
            onValueChange={setNickname}
            onComposingChange={setIsComposing}
          />
        </div>
      </section>
      <div className={styles.cta}><CtaButton type="submit" disabled={!canContinue}>다음</CtaButton></div>
    </form>
  </main>;
}
