'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BottomNav } from '../../../components/ui/bottom-nav';
import { CtaButton } from '../../../components/ui/cta-button';
import { getCurrentCoords, locationPermission, type LocateFailure } from './locate';
import { formatPassportDate } from './passport-data';
import { formatDistance, judgeLocation, type LocationVerdict } from './passport-geo';
import { addPassportStamp, usePassportStamps } from './passport-store';
import type { Coords, PassportRegion } from './passport-types';
import { loadPassportRegions } from './regions';
import styles from './verify-screen.module.css';

type Status =
  | { kind: 'idle' | 'confirm' | 'checking' | 'declined' | LocateFailure }
  | LocationVerdict<PassportRegion>;

function message(status: Status): [string, string?] {
  switch (status.kind) {
    case 'idle': case 'confirm': return ['현재 위치를 인증하고 스탬프를 받아요'];
    case 'checking': return ['현재 위치를 확인하고 있어요…'];
    case 'declined': return ['위치 접근을 허용해야 도장을 받을 수 있어요'];
    case 'success': return [`${status.region.name} 도장을 받았어요!`, `${formatPassportDate(new Date().toISOString())} · 여권에 도장이 찍혔어요`];
    case 'already': return [`${status.region.name} 도장은 이미 받았어요`, '다른 지역에서 새 도장을 모아 보세요'];
    case 'outside': return ['아직 도장을 받을 수 있는 곳이 아니에요', `가장 가까운 ${status.nearest.name}까지 약 ${formatDistance(status.distanceM)}`];
    case 'inaccurate': return ['위치가 정확하지 않아요', status.accuracy >= 1500
      ? `지금 오차가 약 ${Math.round(status.accuracy).toLocaleString()}m예요. 휴대폰 설정에서 Chrome의 '정확한 위치 사용'을 켜 주세요`
      : `지금 오차가 약 ${Math.round(status.accuracy).toLocaleString()}m예요. 하늘이 잘 보이는 실외에서 다시 시도해 주세요`];
    case 'denied': return ['위치 권한이 꺼져 있어요', '브라우저나 기기 설정에서 이 사이트의 위치 접근을 허용한 뒤 다시 시도해 주세요'];
    case 'timeout': return ['위치 확인 시간이 초과됐어요', '신호가 좋은 곳에서 다시 시도해 주세요'];
    case 'unavailable': return ['현재 위치를 찾지 못했어요', '잠시 후 다시 시도해 주세요'];
    case 'insecure': return ['보안 연결에서만 위치를 확인할 수 있어요', 'https 주소로 접속해 주세요'];
  }
}

export function VerifyScreen({ mock }: { mock: Coords | null }) {
  const router = useRouter();
  const stamps = usePassportStamps();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function judge(coords: Coords) {
    setStatus({ kind: 'checking' });
    const regions = await loadPassportRegions().catch(() => null);
    if (!regions) return setStatus({ kind: 'unavailable' });
    const verdict = judgeLocation(coords, regions, stamps.map((stamp) => stamp.regionId));
    if (verdict.kind === 'success' && !await addPassportStamp({ regionId: verdict.region.id, regionName: verdict.region.name, collectedAt: new Date().toISOString() })) {
      return setStatus({ kind: 'unavailable' });
    }
    setStatus(verdict);
  }

  async function locate() {
    setStatus({ kind: 'checking' });
    const result = await getCurrentCoords();
    if (result.ok) judge(result.coords);
    else setStatus({ kind: result.reason });
  }

  async function start() {
    loadPassportRegions().catch(() => {});
    if (mock) return judge(mock);
    if (!window.isSecureContext) return setStatus({ kind: 'insecure' });
    const permission = await locationPermission();
    if (permission === 'granted') return locate();
    if (permission === 'denied') return setStatus({ kind: 'denied' });
    setStatus({ kind: 'confirm' });
  }

  const [title, detail] = message(status);
  const done = status.kind === 'success' || status.kind === 'already';
  const result = !['idle', 'confirm', 'checking'].includes(status.kind);

  return <div className={`mobile-shell ${styles.screen}`}>
    <header className={styles.header}>
      <Link className={styles.back} href="/collection/passport" aria-label="디지털 여권으로 돌아가기">
        <Image src="/figma/passport/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
    </header>

    <main className={styles.content}>
      <div className={styles.stage} aria-hidden>
        <div className={styles.art}>
          <Image className={styles.glow} src="/figma/passport/verify/glow.svg" alt="" width={444} height={444} unoptimized />
          <div className={`${styles.visual} ${status.kind === 'checking' ? styles.checking : ''}`}>
            <Image className={styles.rings} src="/figma/passport/verify/rings.svg" alt="" width={331} height={331} unoptimized priority />
            <Image className={styles.pin} src="/figma/passport/verify/pin.svg" alt="" width={115.368} height={143.758} unoptimized priority />
          </div>
        </div>
      </div>

      <div className={styles.message} role="status">
        <p className={result ? styles.resultTitle : styles.caption}>{title}</p>
        {detail && <p className={styles.detail}>{detail}</p>}
      </div>

      <CtaButton
        className={styles.cta}
        disabled={status.kind === 'checking' || status.kind === 'insecure'}
        aria-busy={status.kind === 'checking'}
        onClick={done
          ? () => router.push(`/collection/passport/pages${status.kind === 'success' ? `?new=${status.region.id}` : ''}`)
          : start}
      >
        {done ? '여권에서 확인하기' : status.kind === 'checking' ? '위치 확인 중…' : result ? '다시 시도하기' : '위치 인증하기'}
      </CtaButton>
    </main>

    <BottomNav />

    {status.kind === 'confirm' && <div className={styles.backdrop} onKeyDown={(event) => event.key === 'Escape' && setStatus({ kind: 'declined' })}>
      <div className={styles.alert} role="alertdialog" aria-modal="true" aria-labelledby="location-alert-title" aria-describedby="location-alert-body">
        <div className={styles.alertContent}>
          <p id="location-alert-title" className={styles.alertTitle}>위치 접근 허용</p>
          <p id="location-alert-body" className={styles.alertBody}>위치 접근을 허용하시겠습니까?</p>
        </div>
        <div className={styles.alertActions}>
          <button type="button" autoFocus onClick={locate}>예</button>
          <button type="button" className={styles.alertNo} onClick={() => setStatus({ kind: 'declined' })}>아니요</button>
        </div>
      </div>
    </div>}
  </div>;
}
