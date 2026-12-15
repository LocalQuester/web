import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CollectionScreen } from '../../features/collection/hub/collection-screen';
import { getApiUrl } from '../../lib/api-url';

export default async function CollectionPage() {
  const token = (await cookies()).get('lq_session')?.value;
  const apiUrl = getApiUrl();
  if (!token || !apiUrl) redirect('/login');
  const result = await fetch(new URL('/auth/me', apiUrl), {
    signal: AbortSignal.timeout(5000),
    headers: { authorization: `Bearer ${token}` }, cache: 'no-store',
  }).catch(() => null);
  if (!result?.ok) redirect('/login');
  return <CollectionScreen />;
}
