'use client';

import { useState } from 'react';
import { CtaButton } from '../ui/cta-button';
import styles from './home-screen.module.css';

type TabProps = {
  onAction: (message: string) => void;
};

export function AiCourseTab({ onAction }: TabProps) {
  const [purpose, setPurpose] = useState('힐링 + 사진 + 로컬푸드');
  const [company, setCompany] = useState('친구 2명');
  const [transport, setTransport] = useState('자차');
  const [budget, setBudget] = useState('1인 7만원');

  return (
    <section id="home-ai-panel" role="tabpanel" aria-label="AI 코스 추천">
      <div className={styles.aiCard}>
        <h1>어떤 여행을 좋아하세요?</h1>
        <div className={styles.preferences}>
          <label className={`${styles.inputShell} ${styles.fullRow}`}>
            <span className={styles.visuallyHidden}>여행 목적</span>
            <input
              value={`목적: ${purpose}`}
              onChange={(e) => setPurpose(e.target.value.replace(/^목적:\s*/, ''))}
              aria-label="여행 목적"
            />
          </label>
          <label className={styles.inputShell}>
            <span className={styles.visuallyHidden}>동행</span>
            <select value={company} onChange={(e) => setCompany(e.target.value)} aria-label="동행">
              <option value="친구 2명">동행: 친구 2명</option>
              <option value="혼자">동행: 혼자</option>
              <option value="연인">동행: 연인</option>
              <option value="가족">동행: 가족</option>
            </select>
          </label>
          <label className={styles.inputShell}>
            <span className={styles.visuallyHidden}>이동수단</span>
            <select value={transport} onChange={(e) => setTransport(e.target.value)} aria-label="이동수단">
              <option value="자차">이동수단: 자차</option>
              <option value="대중교통">이동수단: 대중교통</option>
              <option value="도보">이동수단: 도보</option>
            </select>
          </label>
          <label className={styles.inputShell}>
            <span className={styles.visuallyHidden}>예산</span>
            <select value={budget} onChange={(e) => setBudget(e.target.value)} aria-label="예산">
              <option value="1인 3만원">예산: 1인 3만원</option>
              <option value="1인 5만원">예산: 1인 5만원</option>
              <option value="1인 7만원">예산: 1인 7만원</option>
              <option value="1인 10만원 이상">예산: 1인 10만원 이상</option>
            </select>
          </label>
          <div className={`${styles.inputShell} ${styles.emptyShell}`} aria-hidden="true" />
        </div>

        <div className={styles.aiResult}>
          <strong>AI 추천 코스</strong>
          <p>오전: 숲길 산책(조용함 지수 92)</p>
          <p>점심: 청년 로컬식당(쿠폰 자동 적용)</p>
          <p>오후: 폐교 리모델링 전시 + AR 캐릭터 촬영</p>
        </div>
      </div>
      <div className={styles.extension}>
        <strong>연계 지역 확장</strong>
        <p>현재 코스 만족 시 인근 청송 미식 루트 자동 추천 예정</p>
      </div>
      <div className={styles.aiCta}>
        <CtaButton onClick={() => onAction('현재 코스는 디자인 예시예요. 실제 추천과 여행 시작은 Gemini API 연동 후 연결할 예정이에요.')}>
          이 코스로 여행 시작
        </CtaButton>
      </div>
    </section>
  );
}
