'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import {
  maxPreferenceLength,
  latestTripEnd,
  readRecommendedCourse,
  tripNights,
  type RecommendedCourse,
} from '../../lib/course-recommendation';
import { CtaButton } from '../ui/cta-button';
import styles from './ai-course.module.css';

type Recommendation =
  | { status: 'idle' | 'loading' }
  | { status: 'success'; course: RecommendedCourse }
  | { status: 'error'; message: string; signIn?: boolean };

const itinerary = [
  { key: 'morning', label: '오전' },
  { key: 'lunch', label: '점심' },
  { key: 'afternoon', label: '오후' },
] as const;
const budgetOptions = [3, 5, 7, 10, 15, 20, 25, 30];

export function AiCourseTab({ preview }: { preview: boolean }) {
  const [purpose, setPurpose] = useState('');
  const [departure, setDeparture] = useState('');
  const [departureTime, setDepartureTime] = useState('09:00');
  const [arrivalTime, setArrivalTime] = useState('11:00');
  const [company, setCompany] = useState('친구');
  const [headcount, setHeadcount] = useState('2');
  const [customCompany, setCustomCompany] = useState('');
  const [transport, setTransport] = useState('자차');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [datesOpen, setDatesOpen] = useState(false);
  const [budget, setBudget] = useState('1인 7만원');
  const [recommendation, setRecommendation] = useState<Recommendation>({ status: 'idle' });
  const loading = recommendation.status === 'loading';
  const party = (company === 'custom' ? customCompany : company).trim();
  const people = company === '혼자' ? 1 : Number(headcount);
  const nights = tripNights(startDate, endDate);
  const canSubmit = Boolean(purpose.trim() && departure.trim() && departureTime && arrivalTime && party)
    && Number.isSafeInteger(people) && people >= (company === '혼자' ? 1 : 2) && nights !== null;

  function changeStartDate(date: string) {
    setStartDate(date);
    if (tripNights(date, endDate) === null) setEndDate(date);
  }

  async function requestCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !canSubmit) return;

    setRecommendation({ status: 'loading' });
    try {
      const response = await fetch('/api/courses/recommendations', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(preview && { 'x-localquester-preview': 'home' }),
        },
        body: JSON.stringify({
          purpose: purpose.trim(),
          departure: departure.trim(),
          departureTime,
          arrivalTime,
          companions: `${party} (총 ${people}명)`,
          transport,
          budget,
          budgetBasis: 'per_day',
          nights,
          startDate,
          endDate,
        }),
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
      if (response.status === 503 || response.status === 504) {
        setRecommendation({
          status: 'error',
          message: response.status === 504
            ? '추천을 준비하는 데 시간이 오래 걸리고 있어요. 잠시 후 다시 시도해 주세요.'
            : '추천 서비스가 일시적으로 응답하지 않아요. 잠시 후 다시 시도해 주세요.',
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
    <section id="home-ai-panel" className={styles.page} aria-label="AI 코스 추천">
      <form onSubmit={requestCourse}>
        <div className={styles.aiCard} role="group" aria-label="여행 조건">
        <label className={styles.preferenceField}>
          <span>여행 목적</span>
          <textarea
            className={styles.purposeInput}
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="예: 바다 보며 산책하고, 시장에서 점심 먹고 싶어요."
            required
            maxLength={maxPreferenceLength}
            disabled={loading}
          />
        </label>
        <div className={styles.preferences}>
          <label className={styles.preferenceField}>
            <span>출발지</span>
            <input
              type="text"
              value={departure}
              onChange={(e) => setDeparture(e.target.value)}
              placeholder="예: 서울역"
              maxLength={maxPreferenceLength}
              required
              disabled={loading}
            />
          </label>
          <div className={styles.preferenceField}>
            <span id="trip-dates-label">여행 기간</span>
            <button
              type="button"
              id="trip-dates-toggle"
              className={styles.tripDateToggle}
              aria-labelledby="trip-dates-label trip-dates-toggle"
              aria-expanded={datesOpen}
              aria-controls="trip-date-fields"
              onClick={() => setDatesOpen(open => !open)}
            >
              {nights === null ? '달력에서 선택' : `${startDate.slice(5)} ~ ${endDate.slice(5)} · ${nights ? `${nights}박 ${nights + 1}일` : '당일'}`}
            </button>
          </div>
          <fieldset id="trip-date-fields" hidden={!datesOpen} className={`${styles.tripDates} ${styles.fullPreference}`}>
            <legend>여행 날짜 선택</legend>
            <div className={styles.tripDateFields}>
              <label className={styles.preferenceField}>
                <span>시작일</span>
                <input type="date" value={startDate} onChange={(e) => changeStartDate(e.target.value)} required disabled={loading} />
              </label>
              <label className={styles.preferenceField}>
                <span>종료일</span>
                <input type="date" value={endDate} min={startDate || undefined} max={latestTripEnd(startDate)}
                  onChange={(e) => setEndDate(e.target.value)} required disabled={loading || !startDate} />
              </label>
            </div>
            <p className={styles.tripDateHint}>
              최대 7일 · {nights === null ? '시작일과 종료일을 선택해 주세요.' : nights === 0 ? '당일치기' : `${nights}박 ${nights + 1}일`}
            </p>
          </fieldset>
          <label className={styles.preferenceField}>
            <span>출발 시간</span>
            <input
              type="time"
              value={departureTime}
              onChange={(e) => setDepartureTime(e.target.value)}
              required
              disabled={loading}
            />
          </label>
          <label className={styles.preferenceField}>
            <span>도착 시간</span>
            <input
              type="time"
              value={arrivalTime}
              onChange={(e) => setArrivalTime(e.target.value)}
              required
              disabled={loading}
            />
          </label>
          <label className={styles.preferenceField}>
            <span>동행</span>
            <select value={company} onChange={(e) => setCompany(e.target.value)} disabled={loading}>
              <option value="친구">친구</option>
              <option value="혼자">혼자</option>
              <option value="연인">연인</option>
              <option value="가족">가족</option>
              <option value="custom">직접 입력</option>
            </select>
          </label>
          <label className={styles.preferenceField}>
            <span>인원 (본인 포함)</span>
            <input
              type="number"
              min={2}
              value={company === '혼자' ? '1' : headcount}
              onChange={(e) => setHeadcount(e.target.value)}
              required
              disabled={loading || company === '혼자'}
            />
          </label>
          {company === 'custom' && (
            <label className={`${styles.preferenceField} ${styles.fullPreference}`}>
              <span>동행 직접 입력</span>
              <input
                type="text"
                value={customCompany}
                onChange={(e) => setCustomCompany(e.target.value)}
                placeholder="예: 부모님과 아이"
                maxLength={136}
                required
                disabled={loading}
              />
            </label>
          )}
          <label className={styles.preferenceField}>
            <span>이동수단</span>
            <select value={transport} onChange={(e) => setTransport(e.target.value)} disabled={loading}>
              <option value="자차">자차</option>
              <option value="대중교통">대중교통</option>
              <option value="도보">도보</option>
            </select>
          </label>
          <label className={styles.preferenceField}>
            <span>1인 예산 (1일)</span>
            <select value={budget} onChange={(e) => setBudget(e.target.value)} disabled={loading}>
              {budgetOptions.map(amount => (
                <option key={amount} value={`1인 ${amount}만원`}>{amount}만 원</option>
              ))}
              <option value="1인 30만원 초과">30만 원 초과</option>
            </select>
          </label>
        </div>
        </div>
        <div className={styles.aiCta}>
          <CtaButton type="submit" disabled={loading || !canSubmit}>
            {loading ? '추천 코스 받는 중' : recommendation.status === 'error' ? '다시 시도하기' : 'AI 코스 추천받기'}
          </CtaButton>
        </div>
      </form>

      <section hidden={recommendation.status === 'idle'} className={styles.aiResult} aria-labelledby="ai-course-result-title">
        <header className={styles.resultHeader}>
          <h2 id="ai-course-result-title">나의 추천 코스</h2>
        </header>
        <div aria-live="polite">
          {recommendation.status === 'idle' && <p className={styles.resultStatus}>추천받은 오전·점심·오후 일정이 여기에 표시돼요.</p>}
          {loading && <p className={styles.resultStatus}>입력한 조건에 맞는 여행 코스를 찾고 있어요.</p>}
          {recommendation.status === 'error' && (
            <div className={styles.resultError}>
              <p>{recommendation.message}</p>
              {recommendation.signIn && <Link href="/login">로그인하기</Link>}
            </div>
          )}
          {recommendation.status === 'success' && (
            <>
              <h3 className={styles.courseRegion}>{recommendation.course.region}</h3>
              {recommendation.course.days.map((day, index) => {
                const hasMultipleDays = recommendation.course.days.length > 1;
                const SlotTitle = hasMultipleDays ? 'h5' : 'h4';
                return (
                  <div key={index} className={styles.courseDay}>
                    {hasMultipleDays && <h4>{index + 1}일차</h4>}
                    <ol className={styles.itinerary} aria-label={hasMultipleDays ? `${index + 1}일차 일정` : '추천 일정'}>
                      {itinerary.map(({ key, label }) => (
                        <li key={key}>
                          <SlotTitle className={styles.slotTitle}>{label}</SlotTitle>
                          <div>
                            <p>{day[key]}</p>
                            {key === 'lunch' && day.meal && (
                              <p className={styles.mealDetails}>
                                (추천 음식 {day.meal.food} · 1인 예상 {day.meal.estimatedPrice}
                                {' · '}<a
                                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${recommendation.course.region} ${day.meal.restaurant ?? day.meal.food}`)}`}
                                  target="_blank" rel="noopener noreferrer"
                                >{day.meal.restaurant ? `${day.meal.restaurant} 지도에서 보기` : '근처 가게 찾기'}</a>)
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </section>
    </section>
  );
}
