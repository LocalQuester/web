import { notFound } from 'next/navigation';
import { HomeScreen } from '../../components/home/home-screen';

export default async function HomePreviewPage({ searchParams }: { searchParams: Promise<{ records?: string }> }) {
  // 로그인 없이 UI를 살펴보는 개발 전용 경로입니다.
  if (process.env.NODE_ENV === 'production') notFound();
  return <HomeScreen preview previewRecords={(await searchParams).records === 'sample'} />;
}
