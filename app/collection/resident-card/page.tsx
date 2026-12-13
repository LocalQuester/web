import { ResidentCardScreen } from '../../../features/collection/resident-card/resident-card-screen';

export default async function ResidentCardPage({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  const { region } = await searchParams;
  return <ResidentCardScreen regionId={region ?? null} />;
}
