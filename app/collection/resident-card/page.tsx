import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ResidentCardScreen } from '../../../features/collection/resident-card/resident-card-screen';
import { getApiUrl } from '../../../lib/api-url';

export default async function ResidentCardPage({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  const token = (await cookies()).get('lq_session')?.value;
  const apiUrl = getApiUrl();
  if (!token || !apiUrl) redirect('/login');
  const result = await fetch(new URL('/auth/me', apiUrl), {
    signal: AbortSignal.timeout(5000),
    headers: { authorization: `Bearer ${token}` }, cache: 'no-store',
  }).catch(() => null);
  if (!result?.ok) redirect('/login');
  const { region } = await searchParams;
  return <ResidentCardScreen regionId={region ?? null} />;
}
