import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { parseMockLocation } from '../../../../features/collection/passport/passport-data';
import { VerifyScreen } from '../../../../features/collection/passport/verify-screen';
import { getApiUrl } from '../../../../lib/api-url';

export default async function PassportVerifyPage({ searchParams }: { searchParams: Promise<{ mockLocation?: string }> }) {
  const token = (await cookies()).get('lq_session')?.value;
  const apiUrl = getApiUrl();
  if (!token || !apiUrl) redirect('/login');
  const result = await fetch(new URL('/auth/me', apiUrl), {
    signal: AbortSignal.timeout(5000),
    headers: { authorization: `Bearer ${token}` }, cache: 'no-store',
  }).catch(() => null);
  if (!result?.ok) redirect('/login');
  const mock = process.env.NODE_ENV !== 'production' ? parseMockLocation((await searchParams).mockLocation) : null;
  return <VerifyScreen mock={mock} />;
}
