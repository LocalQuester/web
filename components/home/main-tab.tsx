import { CtaButton } from '../ui/cta-button';
import styles from './home-screen.module.css';

type TabProps = {
  onAction: (message: string) => void;
};

export function MainTab({ onAction }: TabProps) {
  return (
    <section id="home-main-panel" role="tabpanel" aria-label="MAIN">
      <div className={styles.hero}>
        <h1>인구 소멸 지역 여행,<br />포근하게 시작해요</h1>
        <p className={styles.heroDescription}>
          지역 상점/체험 할인, 로컬 미션, AI 추천 루트를 한 번에 관리합니다.
        </p>
        <div className={styles.guide}>
          <div className={styles.guideFace} aria-hidden="true">
            <span className={styles.smile} />
          </div>
          <div className={styles.guideCopy}>
            <strong>도토리 가이드</strong>
            <p>&quot;힐링 목적이면 강변 산책 루트가 딱!&quot;</p>
          </div>
        </div>
      </div>

      <div className={styles.mainCta}>
        <CtaButton onClick={() => onAction('혜택 지도 화면은 다음 단계에서 연결할 예정이에요.')}>
          지도에서 혜택 보기
        </CtaButton>
      </div>

      <div className={styles.infoCards}>
        <button
          type="button"
          className={styles.infoCard}
          onClick={() => onAction('연계 관광 화면은 다음 단계에서 연결할 예정이에요.')}
        >
          <strong>연계 관광</strong>
          <span>인근 3개 시/군 묶음 코스<br />체류 시간 +46%</span>
        </button>
        <button
          type="button"
          className={styles.infoCard}
          onClick={() => onAction('오늘의 미션 기능은 준비 중이에요.')}
        >
          <strong>오늘의 미션</strong>
          <span>NFC 1회 + 스탬프 2개<br />달성 시 스킨 지급</span>
        </button>
      </div>
    </section>
  );
}
