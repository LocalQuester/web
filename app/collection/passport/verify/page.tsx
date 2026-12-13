import { parseMockLocation } from '../../../../features/collection/passport/passport-data';
import { VerifyScreen } from '../../../../features/collection/passport/verify-screen';

export default async function PassportVerifyPage({ searchParams }: { searchParams: Promise<{ mockLocation?: string }> }) {
  const mock = process.env.NODE_ENV !== 'production' ? parseMockLocation((await searchParams).mockLocation) : null;
  return <VerifyScreen mock={mock} />;
}
