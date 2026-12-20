'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { BottomNav } from '../ui/bottom-nav';
import { MainTab } from './main-tab';
import { AiCourseTab } from './ai-course-tab';
import styles from './home-screen.module.css';

type HomeTab = 'main' | 'ai' | 'notifications';

type HomeScreenProps = {
  preview?: boolean;
  previewRecommendationAvailable?: boolean;
  previewRecords?: boolean;
  records?: { receipts: number | null };
  displayName?: string | null;
};

export function HomeScreen({ preview = false, previewRecommendationAvailable = true, previewRecords, records, displayName }: HomeScreenProps) {
  const [tab, setTab] = useState<HomeTab>('main');
  const scrollArea = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (tab === 'main') opener.current?.focus();
    else heading.current?.focus();
  }, [tab]);
  function showTab(next: HomeTab, trigger?: HTMLButtonElement) {
    if (trigger) opener.current = trigger;
    setTab(next);
    scrollArea.current?.scrollTo({ top: 0 });
  }
  return (
    <div className={styles.phone}>
      {/* Figma의 iPhone 상태바는 화면 시안 미리보기에서만 보여줘요. */}
      {preview && (
        <div className={styles.statusBar} aria-hidden="true">
          <span>9:41</span>
          <div className={styles.statusIcons}>
            <Image alt="" src="/figma/home/signal.svg" width={19.2} height={12.2} unoptimized />
            <Image alt="" src="/figma/home/wifi.svg" width={17.14} height={12.33} unoptimized />
            <span className={styles.battery} />
          </div>
        </div>
      )}

      {tab === 'main' ? <header className={styles.brandBar}>
        <Image src="/figma/home/main/brand.svg" width={221} height={22} alt="LOCAL QUESTER" unoptimized />
        <button type="button" className={styles.bellButton} aria-label="알림 열기" onClick={event => showTab('notifications', event.currentTarget)}>
          <Image src="/figma/home/main/bell.svg" width={18} height={22} alt="" unoptimized />
        </button>
      </header> : <header className={styles.courseHeader}>
        <button type="button" aria-label="홈으로" onClick={() => showTab('main')}><Image src="/figma/terms/back.svg" alt="" width={24} height={24} unoptimized /></button>
        <h1 ref={heading} tabIndex={-1}>{tab === 'ai' ? 'AI 코스 추천' : '알림'}</h1>
      </header>}
      <main ref={scrollArea} className={tab === 'main' ? styles.mainContent : styles.aiContent}>
        <div hidden={tab !== 'main'}>
          <MainTab records={records} preview={preview} previewRecords={previewRecords} name={displayName || (preview ? '길동' : '여행자')}
            onRecommend={trigger => { if (!preview || previewRecommendationAvailable) showTab('ai', trigger); }} recommendationUnavailable={preview && !previewRecommendationAvailable} />
        </div>
        <div hidden={tab !== 'ai'}>
            <AiCourseTab preview={preview} />
        </div>
        {tab === 'notifications' && <p className={styles.emptyNotifications}>아직 알림이 없어요.</p>}
      </main>

      {/* 팀에서 이미 만든 공통 하단 내비게이션을 재사용합니다. */}
      <BottomNav previewActive={preview ? 'home' : undefined} />
    </div>
  );
}
