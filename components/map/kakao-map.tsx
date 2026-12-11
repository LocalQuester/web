'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';

type KakaoMaps = {
  load: (callback: () => void) => void;
  LatLng: new (latitude: number, longitude: number) => object;
  Map: new (container: HTMLElement, options: { center: object; level: number }) => object;
};

declare global {
  interface Window { kakao?: { maps: KakaoMaps } }
}

export function KakaoMap({ appKey }: { appKey: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    if (status !== 'loading') return;
    const timeout = window.setTimeout(() => setStatus('error'), 10000);
    return () => window.clearTimeout(timeout);
  }, [status]);

  function initialize() {
    if (!window.kakao?.maps || !container.current) { setStatus('error'); return; }
    window.kakao.maps.load(() => {
      if (!container.current) return;
      try {
        const maps = window.kakao!.maps;
        new maps.Map(container.current, {
          center: new maps.LatLng(37.5665, 126.9780),
          level: 5,
        });
        setStatus('ready');
      } catch { setStatus('error'); }
    });
  }

  return <div className="map-panel">
    <div ref={container} className="map-canvas" role="application" aria-label="카카오 지도" />
    {status === 'loading' && <p className="map-message" role="status">지도를 불러오는 중입니다.</p>}
    {status === 'error' && <p className="map-message" role="alert">지도를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>}
    <Script src={`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false`} strategy="afterInteractive" onReady={initialize} onError={() => setStatus('error')} />
  </div>;
}
