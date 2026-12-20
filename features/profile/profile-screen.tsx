'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { BottomNav } from '../../components/ui/bottom-nav';
import { usePassportStamps } from '../collection/passport/passport-store';
import { useResidentCards } from '../collection/resident-card/resident-card-store';
import { useStamps } from '../collection/stamps/stamp-store';
import { ProfileEditSheet } from './profile-edit-sheet';
import styles from './profile-screen.module.css';

const LOCAL_KEYS = ['lq:stamps', 'lq:resident-cards', 'lq:passport-stamps', 'lq:passport-number'];

export function ProfileScreen({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const [editing, setEditing] = useState(false);
  const stats = [
    { label: '영수증 스탬프', count: useStamps().length },
    { label: '여권 도장', count: usePassportStamps().length },
    { label: '디지털 주민증', count: useResidentCards().length },
  ];

  return <div className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/home" aria-label="홈으로 돌아가기">
        <Image src="/figma/collection/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={styles.title}>프로필</h1>
    </header>
    <main className={styles.body}>
      <section className={styles.profile} aria-label="프로필">
        {avatarUrl
          ? <Image className={styles.photo} src={avatarUrl} alt="프로필 사진" width={112} height={112} unoptimized />
          : <span className={styles.initial} aria-hidden="true">{name.slice(0, 1)}</span>}
        <div className={styles.nameRow}>
          <p className={styles.name}>{name}</p>
          <button type="button" className={styles.edit} aria-label="프로필 수정" onClick={() => setEditing(true)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#526158" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          </button>
        </div>
      </section>
      <div className={styles.band} />
      <section className={styles.section} aria-labelledby="activity-title">
        <h2 id="activity-title" className={styles.sectionTitle}>내 활동</h2>
        <ul className={styles.cards}>
          {stats.map(stat => <li key={stat.label} className={styles.card}>
            <span className={styles.count}>{stat.count}</span>
            <span className={styles.label}>{stat.label}</span>
          </li>)}
        </ul>
      </section>
      <section className={styles.section} aria-labelledby="account-title">
        <h2 id="account-title" className={styles.sectionTitle}>계정 정보</h2>
        <div className={styles.row}>
          <span className={styles.rowKey}>닉네임</span>
          <span className={styles.rowValue}>{name}</span>
        </div>
      </section>
      <form className={styles.logout} action="/api/auth/logout" method="post" onSubmit={() => LOCAL_KEYS.forEach(key => localStorage.removeItem(key))}>
        <button className={styles.logoutButton} type="submit">로그아웃</button>
      </form>
    </main>
    <BottomNav />
    {editing && <ProfileEditSheet nickname={name} avatarUrl={avatarUrl} onClose={() => setEditing(false)} />}
  </div>;
}
