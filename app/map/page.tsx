import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { BottomNav } from '../../components/ui/bottom-nav';
import { KakaoMap } from '../../components/map/kakao-map';
import { getApiUrl } from '../../lib/api-url';

export default async function MapPage() {
  const token = (await cookies()).get('lq_session')?.value;
  const apiUrl = getApiUrl();
  if (!token || !apiUrl) redirect('/login');
  const result = await fetch(new URL('/auth/me', apiUrl), {
    signal: AbortSignal.timeout(5000),
    headers: { authorization: `Bearer ${token}` }, cache: 'no-store',
  }).catch(() => null);
  if (!result?.ok) redirect('/login');

  const appKey = process.env.KAKAO_MAPS_JS_KEY;
  return <main className="mobile-shell app-screen">
    <header className="map-header"><h1>지도</h1><p>지역의 혜택을 찾아보세요</p></header>
    {appKey ? <KakaoMap appKey={appKey} /> : <div className="map-panel"><p className="map-message" role="alert">지도 설정이 필요합니다.</p></div>}
    <BottomNav />
  </main>;
}
