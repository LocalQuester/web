'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { BottomNav } from '../ui/bottom-nav';
import { MainTab } from './main-tab';
import { AiCourseTab } from './ai-course-tab';
import styles from './home-screen.module.css';

type HomeTab = 'main' | 'ai';

type HomeScreenProps = {
  preview?: boolean;
  displayName?: string | null;
};

export function HomeScreen({ preview = false }: HomeScreenProps) {
  const [tab, setTab] = useState<HomeTab>('main');
  const [notice, setNotice] = useState('');
  const mainTab = useRef<HTMLButtonElement>(null);
  const aiTab = useRef<HTMLButtonElement>(null);
  const notify = (message: string) => setNotice(message);
  const switchTab = (next: HomeTab) => {
    setTab(next);
    setNotice('');
  };

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    let next: HomeTab;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        next = tab === 'main' ? 'ai' : 'main';
        break;
      case 'Home':
        next = 'main';
        break;
      case 'End':
        next = 'ai';
        break;
      default:
        return;
    }

    event.preventDefault();
    switchTab(next);
    (next === 'main' ? mainTab : aiTab).current?.focus();
  }

  return (
    <div className={styles.phone}>
      {/* Figma의 iPhone 상태바는 화면 시안 미리보기에서만 보여줘요. */}
      {preview && (
        <div className={styles.statusBar} aria-hidden="true">
          <span>9:41</span>
          <div className={styles.statusIcons}>
            <img alt="" src="/figma/home/signal.svg" width="19.2" height="12.2" />
            <img alt="" src="/figma/home/wifi.svg" width="17.14" height="12.33" />
            <span className={styles.battery} />
          </div>
        </div>
      )}

      <header className={styles.header}>홈</header>

      <div
        className={`${styles.tabs} ${tab === 'main' ? styles.tabsMain : styles.tabsAi}`}
        role="tablist"
        aria-label="홈 화면 탭"
        onKeyDown={handleTabKeyDown}
      >
        <button
          ref={mainTab}
          type="button"
          role="tab"
          tabIndex={tab === 'main' ? 0 : -1}
          aria-selected={tab === 'main'}
          aria-controls="home-main-panel"
          className={`${styles.tab} ${styles.leftTab} ${tab === 'main' ? styles.activeTab : ''}`}
          onClick={() => switchTab('main')}
        >
          <span>MAIN</span>
        </button>
        <button
          ref={aiTab}
          type="button"
          role="tab"
          tabIndex={tab === 'ai' ? 0 : -1}
          aria-selected={tab === 'ai'}
          aria-controls="home-ai-panel"
          className={`${styles.tab} ${styles.rightTab} ${tab === 'ai' ? styles.activeTab : ''}`}
          onClick={() => switchTab('ai')}
        >
          <span>AI 코스 추천</span>
        </button>
      </div>

      <main className={styles.content}>
        <div hidden={tab !== 'main'}>
          <MainTab onAction={notify} />
        </div>
        <div hidden={tab !== 'ai'}>
          <AiCourseTab onAction={notify} />
        </div>
        {notice && <p className={styles.notice} role="status">{notice}</p>}
        {!preview && (
          <form action="/api/auth/logout" method="post">
            <button type="submit">로그아웃</button>
          </form>
        )}
      </main>

      {/* 팀에서 이미 만든 공통 하단 내비게이션을 재사용합니다. */}
      <BottomNav previewActive={preview ? 'home' : undefined} />
    </div>
  );
}
