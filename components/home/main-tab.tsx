import { useRef, useState, type PointerEvent } from 'react';
import Image from 'next/image';
import { usePassportStamps } from '../../features/collection/passport/passport-store';
import benefits from './tour-benefits.json';
import styles from './main-tab.module.css';

const assets = '/figma/home/main';
const tourSite = 'https://korean.visitkorea.or.kr/dgtourcard';
const filters = [
  ['주간 TOP10', '인기'], ['즐거운 체험', '체험'],
  ['다양한 볼거리', '관람'], ['숙박 고민 끝!', '숙박'], ['식도락 여행', '음식'], ['특산물을 찾아서', '쇼핑'],
];
export function MainTab({ name, records, preview = false, previewRecords = false, recommendationUnavailable = false, onRecommend }: { name: string; records?: { receipts: number | null }; preview?: boolean; previewRecords?: boolean; recommendationUnavailable?: boolean; onRecommend: (trigger: HTMLButtonElement) => void }) {
  const [filter, setFilter] = useState('인기');
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ pointerId: number; startX: number; scrollLeft: number; active: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const passport = usePassportStamps(!preview);
  const regions = records ? passport.length : undefined;
  const hasRecords = Boolean(records?.receipts || regions);
  const unavailable = records?.receipts === null;
  const cards = benefits.filter(card => {
    if (filter === '인기') return card.weeklyRank !== null;
    return card.category === filter;
  });
  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, scrollLeft: event.currentTarget.scrollLeft, active: false };
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if ((event.buttons & 1) === 0) { endDrag(event); return; }
    if (!drag.active && Math.abs(event.clientX - drag.startX) < 5) return;
    if (!drag.active) {
      drag.active = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    event.currentTarget.scrollLeft = drag.scrollLeft + drag.startX - event.clientX;
    event.preventDefault();
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.active) {
      suppressClickRef.current = true;
      window.setTimeout(() => { suppressClickRef.current = false; }, 0);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
  };

  return (
    <div className={styles.main}>
      <div className={styles.records} aria-label="여행 기록 목록" tabIndex={previewRecords ? 0 : undefined}>
        {(previewRecords ? [true, false] : [false]).map((trip, index) => (
      <section key={index} className={styles.story} aria-label={trip ? "양구 여행 기록" : "여행 기록"}>
        <h1>{name}님의<span>{trip ? <>사과 향 가득<br />양구 여행</> : hasRecords || unavailable ? '여행 기록' : <>여행을<br />채워주세요.</>}</span></h1>
        <p className={styles.distance}>총 이동 {trip ? <strong>74.8</strong> : '-'} km</p>
        <p className={styles.intro}>{trip ? <>한반도섬을 포함해 총 7곳을 방문하셨네요!<br />지역 특산품 구매에 가장 많은 비용을 사용했어요.</> : hasRecords ? '여행 중 남긴 방문과 소비 기록이에요.' : unavailable ? '여행 기록을 모두 불러오지 못했어요.' : <>첫 방문 코스와 영수증으로 남긴 소비 기록이 모여<br />나만의 여행 이야기가 완성돼요.</>}</p>
        <div className={styles.stats}>
          <article><h2>{records ? '방문 지역' : '방문 코스'}</h2><Image src={assets + '/route.svg'} alt="" width={110} height={82} unoptimized /><p>{trip ? '7곳' : regions !== undefined ? `${regions}곳` : '- 곳'}</p></article>
          <article><h2>소비 기록</h2><Image src={assets + '/spending.svg'} alt="" width={105} height={72} unoptimized /><p>{trip ? '5건' : records?.receipts != null ? `${records.receipts}건` : '- 건'}</p></article>
        </div>
      </section>
        ))}
      </div>
      <section aria-label="지역 여행 혜택">
        <h2 className={styles.sectionTitle}>지금 주목할 로컬 PICK</h2>
        <div className={styles.filters} role="group" aria-label="혜택 카테고리">
          {filters.map(([label, value]) => (
            <button key={value} type="button" className={styles.badge} aria-pressed={filter === value}
              onClick={() => { dragRef.current = null; setDragging(false); setFilter(value); }}>{label}</button>
          ))}
        </div>
        <div key={filter} className={styles.gallery} data-dragging={dragging} role="region" aria-label="지역별 할인 혜택, 좌우로 넘기기" tabIndex={cards.length ? 0 : -1}
          onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
          onPointerLeave={event => { if (dragRef.current && !dragRef.current.active) endDrag(event); }}
          onClickCapture={event => { if (suppressClickRef.current && event.detail !== 0) { event.preventDefault(); event.stopPropagation(); suppressClickRef.current = false; } }}
          onDragStart={event => event.preventDefault()}>
          {cards.map(({ id, region, name, offer, photo }) => (
            <a key={id} className={styles.benefitCard} href={tourSite + '/biz/mbrb/mbrbPtcl.do?mbrbId=' + id}>
              <Image src={tourSite + '/upload/mbrb/' + photo} alt="" loading="lazy" width={128} height={177} unoptimized
                onError={(event) => { event.currentTarget.hidden = true; }} />
              <span className={styles.caption}>
                <small>{region}</small>
                <strong>{name}</strong>
                <span>{offer}</span>
              </span>
            </a>
          ))}
        </div>
      </section>
      <section><h2 className={styles.sectionTitle}>이런 곳은 어때요?</h2>
      <button className={styles.recommend} onClick={event => onRecommend(event.currentTarget)} type="button" disabled={recommendationUnavailable}>
        <strong>AI 코스 추천</strong>
        <span>{recommendationUnavailable ? <>미리보기에서는 AI 코스 추천을<br />사용할 수 없어요.</> : <>어떤 여행을 원하세요?<br />취향에 맞는 곳을 추천해 드려요</>}</span>
        <i><Image src={assets + '/arrow.svg'} width={16} height={16} alt="" unoptimized /></i>
      </button>
      </section>
    </div>
  );
}
