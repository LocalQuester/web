import { GuestbookScreen } from '../../../features/ar/guestbook/guestbook-screen';

export default async function GuestbookPage({ searchParams }: { searchParams: Promise<{ spot?: string }> }) {
  const { spot } = await searchParams;
  return <GuestbookScreen spotId={spot ?? null} />;
}
