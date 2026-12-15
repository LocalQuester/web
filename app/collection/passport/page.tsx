import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { PassportScreen } from '../../../features/collection/passport/passport-screen';
import { getApiUrl } from '../../../lib/api-url';

async function displayName() {
  const token = (await cookies()).get('lq_session')?.value;
  const apiUrl = getApiUrl();
  if (!token || !apiUrl) redirect('/login');
  const result = await fetch(new URL('/auth/me', apiUrl), {
    signal: AbortSignal.timeout(5000),
    headers: { authorization: `Bearer ${token}` }, cache: 'no-store',
  }).catch(() => null);
  if (!result?.ok) redirect('/login');
  const { user } = await result.json() as { user: { displayName: string | null } };
  return user.displayName;
}

export default async function PassportPage() {
  return <PassportScreen displayName={await displayName()} />;
}
