import { DECLINE_REGIONS } from './decline-regions';
import { DEV_TEST_REGIONS } from './dev-test-region';
import type { PassportRegion, RegionGeometry } from './passport-types';

let loading: Promise<PassportRegion[]> | null = null;

export function loadPassportRegions() {
  loading ??= fetch('/passport/decline-boundaries.json')
    .then((res) => {
      if (!res.ok) throw new Error(`경계 파일 ${res.status}`);
      return res.json() as Promise<Record<string, RegionGeometry>>;
    })
    .then((boundaries) => [...DECLINE_REGIONS.map((region) => ({ ...region, geometry: boundaries[region.id] })), ...DEV_TEST_REGIONS])
    .catch((error) => {
      loading = null;
      throw error;
    });
  return loading;
}
