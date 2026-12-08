import { StampScreen } from '../../../features/collection/stamps/stamp-screen';

export default async function StampsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  // 영수증 스캔에 성공하고 돌아오면 ?new=스탬프ID 로 방금 받은 스탬프를 강조한다
  const { new: newStampId } = await searchParams;
  return <StampScreen newStampId={newStampId ?? null} />;
}
