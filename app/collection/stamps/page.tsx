import { StampScreen } from '../../../features/collection/stamps/stamp-screen';

export default async function StampsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const { new: newStampId } = await searchParams;
  return <StampScreen newStampId={newStampId ?? null} />;
}
