import { ResidentCardScreen } from '../../../features/collection/resident-card/resident-card-screen';

export default async function ResidentCardPage({ searchParams }: { searchParams: Promise<{ region?: string }> }) {
  // 스탬프 화면에서 주민증을 받고 오면 ?region=지역ID 로 그 주민증을 가운데에 둔다
  const { region } = await searchParams;
  return <ResidentCardScreen regionId={region ?? null} />;
}
