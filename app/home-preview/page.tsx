import { notFound } from 'next/navigation';
import { HomeScreen } from '../../components/home/home-screen';

export default async function HomePreviewPage({ searchParams }: { searchParams: Promise<{ records?: string }> }) {
  // 개발 서버와 Vercel 미리보기 배포에서만 샘플 UI를 보여줍니다.
  if (process.env.NODE_ENV === 'production' && process.env.VERCEL_ENV !== 'preview') notFound();
  return <HomeScreen preview previewRecommendationAvailable={process.env.NODE_ENV !== 'production'} previewRecords={(await searchParams).records === 'sample'} />;
}
