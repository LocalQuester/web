import Image from 'next/image';
import styles from './scan-steps.module.css';

const ASSETS = '/figma/collection/scan';
const STEPS = [1, 2, 3, 4] as const;

export type ScanStep = (typeof STEPS)[number];

/** 영수증 스캔 1~4단계 표시 (Figma step). 지난 단계는 ✓, 지금 단계는 번호에 테두리, 실패하면 지금 단계가 빨간색 */
export function ScanSteps({ current, failed = false }: { current: ScanStep; failed?: boolean }) {
  return <div className={styles.steps} role="img" aria-label={`4단계 중 ${current}단계${failed ? ' 실패' : ''}`}>
    <div className={styles.lines} aria-hidden="true">
      {STEPS.slice(1).map(step => <Image
        key={step}
        className={styles.line}
        src={`${ASSETS}/${step <= current ? 'step-line-done' : 'step-line'}.svg`}
        alt=""
        width={99}
        height={1}
        unoptimized
      />)}
    </div>
    <ol className={styles.circles} aria-hidden="true">
      {STEPS.map(step => {
        const state = step < current ? 'done' : step === current ? 'current' : 'pending';
        return <li key={step} className={`${styles.step} ${styles[state]}`}>
          {state === 'current' && <Image className={styles.halo} src={`${ASSETS}/${failed ? 'step-failed-halo' : 'step-current-halo'}.svg`} alt="" width={32} height={32} unoptimized />}
          <Image className={styles.circle} src={`${ASSETS}/${state === 'pending' ? 'step-pending' : state === 'current' && failed ? 'step-failed' : 'step-done'}.svg`} alt="" width={20} height={20} unoptimized />
          <span className={styles.label}>{state === 'done' ? '✓' : step}</span>
        </li>;
      })}
    </ol>
  </div>;
}
