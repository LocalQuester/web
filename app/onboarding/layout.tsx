import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { ProfileDraftProvider } from '../../features/onboarding/profile-draft-provider';
import { ConsentProvider } from '../../features/onboarding/consent-provider';
import { getApiUrl } from '../../lib/api-url';
import 'pretendard/dist/web/static/pretendard.css';

export default async function OnboardingLayout({ children }: { children: ReactNode }) {
  const token = (await cookies()).get('lq_session')?.value;
  const apiUrl = getApiUrl();
  if (!token || !apiUrl) redirect('/login');
  const result = await fetch(new URL('/auth/me', apiUrl), {
    signal: AbortSignal.timeout(5000),
    headers: { authorization: `Bearer ${token}` }, cache: 'no-store',
  }).catch(() => null);
  if (!result?.ok) redirect('/login');
  return <ConsentProvider><ProfileDraftProvider>{children}</ProfileDraftProvider></ConsentProvider>;
}
