'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import {
  maxPreferenceLength,
  readRecommendedCourse,
  type RecommendedCourse,
} from '../../lib/course-recommendation';
import { CtaButton } from '../ui/cta-button';
import styles from './home-screen.module.css';

type Recommendation =
  | { status: 'idle' | 'loading' }
  | { status: 'success'; course: RecommendedCourse }
  | { status: 'error'; message: string; signIn?: boolean };

export function AiCourseTab({ preview }: { preview: boolean }) {
  const [purpose, setPurpose] = useState('힐링 + 사진 + 로컬푸드');
  const [company, setCompany] = useState('친구 2명');
  const [transport, setTransport] = useState('자차');
  const [budget, setBudget] = useState('1인 7만원');
  const [recommendation, setRecommendation] = useState<Recommendation>({ status: 'idle' });
  const loading = recommendation.status === 'loading';

  async function requestCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !purpose.trim()) return;

    setRecommendation({ status: 'loading' });
    try {
      const response = await fetch('/api/courses/recommendations', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(preview && { 'x-localquester-preview': 'home' }),
        },
        body: JSON.stringify({ purpose: purpose.trim(), companions: company, transport, budget }),
      });
      if (response.status === 401) {
        setRecommendation({
          status: 'error',
          message: preview ? '시연용 세션이 만료됐어요. 로컬 세션 설정을 확인해 주세요.' : '코스를 추천받으려면 로그인해 주세요.',
          signIn: !preview,
        });
        return;
      }
      const payload = await response.json();
      if (preview && payload?.error === 'preview_not_configured') {
        setRecommendation({
          status: 'error',
          message: '실제 추천을 받으려면 로컬 API 주소와 시연용 세션을 설정해 주세요.',
        });
        return;
      }
      const course = response.ok ? readRecommendedCourse(payload) : null;
      if (!course) throw new Error('Course recommendation unavailable');
      setRecommendation({ status: 'success', course });
    } catch {
      setRecommendation({
        status: 'error',
        message: '여행 코스를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',
      });
    }
  }

  return (
    <section id="home-ai-panel" role="tabpanel" aria-label="AI 코스 추천">
      <form onSubmit={requestCourse}>
        <div className={styles.aiCard}>
          <h1>어떤 여행을 좋아하세요?</h1>
          <div className={styles.preferences}>
            <label className={`${styles.inputShell} ${styles.fullRow}`}>
              <span className={styles.purposePrefix} aria-hidden="true">목적:</span>
              <input
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                aria-label="여행 목적"
                required
                maxLength={maxPreferenceLength}
                disabled={loading}
              />
            </label>
            <label className={styles.inputShell}>
              <span className={styles.visuallyHidden}>동행</span>
              <select value={company} onChange={(e) => setCompany(e.target.value)} aria-label="동행" disabled={loading}>
                <option value="친구 2명">동행: 친구 2명</option>
                <option value="혼자">동행: 혼자</option>
                <option value="연인">동행: 연인</option>
                <option value="가족">동행: 가족</option>
              </select>
            </label>
            <label className={styles.inputShell}>
              <span className={styles.visuallyHidden}>이동수단</span>
              <select value={transport} onChange={(e) => setTransport(e.target.value)} aria-label="이동수단" disabled={loading}>
                <option value="자차">이동수단: 자차</option>
                <option value="대중교통">이동수단: 대중교통</option>
                <option value="도보">이동수단: 도보</option>
              </select>
            </label>
            <label className={styles.inputShell}>
              <span className={styles.visuallyHidden}>예산</span>
              <select value={budget} onChange={(e) => setBudget(e.target.value)} aria-label="예산" disabled={loading}>
                <option value="1인 3만원">예산: 1인 3만원</option>
                <option value="1인 5만원">예산: 1인 5만원</option>
                <option value="1인 7만원">예산: 1인 7만원</option>
                <option value="1인 10만원 이상">예산: 1인 10만원 이상</option>
              </select>
            </label>
            <div className={`${styles.inputShell} ${styles.emptyShell}`} aria-hidden="true" />
          </div>

          <div className={styles.aiResult} aria-live="polite">
            <strong>AI 추천 코스</strong>
            {recommendation.status === 'idle' && <p>여행 조건을 입력하고 코스를 추천받아 보세요.</p>}
            {loading && <p>여행 조건에 맞는 코스를 찾고 있어요.</p>}
            {recommendation.status === 'error' && (
              <>
                <p>{recommendation.message}</p>
                {recommendation.signIn && <Link href="/login">로그인하기</Link>}
              </>
            )}
            {recommendation.status === 'success' && (
              <>
                <p><strong>{recommendation.course.region}</strong></p>
                <p>오전: {recommendation.course.morning}</p>
                <p>점심: {recommendation.course.lunch}</p>
                <p>오후: {recommendation.course.afternoon}</p>
              </>
            )}
          </div>
        </div>
        <div className={styles.aiCta}>
          <CtaButton type="submit" disabled={loading || !purpose.trim()}>
            {loading ? '추천 코스 받는 중' : recommendation.status === 'error' ? '다시 시도하기' : 'AI 코스 추천받기'}
          </CtaButton>
        </div>
      </form>
    </section>
  );
}
