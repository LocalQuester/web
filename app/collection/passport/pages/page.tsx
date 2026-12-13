import { PagesScreen } from '../../../../features/collection/passport/pages-screen';

export default async function PassportPagesPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const { new: newRegionId } = await searchParams;
  return <PagesScreen newRegionId={newRegionId ?? null} />;
}
