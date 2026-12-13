// 디지털 주민증 원판에 놓을 인구감소지역 92곳 (행정안전부 고시, 2026.10.20. 시행, 5년 지정)
//   https://www.mois.go.kr/frt/sub/a06/b06/populationDecline/screen.do
//   인구감소지역 89곳 + 인구활력지역 3곳(영광군, 부산 동구, 대구 서구, 지정은 유지).
// id: 통계청 시군구 코드(2018), 디지털 여권과 같다. 군위군은 2023년 대구로 옮겼지만 2018 코드(37310)를 쓴다.
// 이름이 다른 시·도와 겹치는 곳은 앞에 시·도를 붙인다 (예: 강원 고성군).


export type CourseRegion = {
  id: string;
  province: string;
  /** 화면에 보이는 이름 */
  name: string;
};

const ASSETS = '/figma/collection/resident-card';

/** 기본 캐릭터 그림 (Figma 802:2099 위치 핀). card: 주민증 안 큰 그림 / disc: 원판 가운데 동그란 그림 */
export const REGION_CHARACTER = { card: `${ASSETS}/character-default.png`, disc: `${ASSETS}/disc-default.png` };

const COURSE_REGIONS: readonly CourseRegion[] = [
  { id: '36390', province: '전남', name: '강진군' },
  { id: '36350', province: '전남', name: '고흥군' },
  { id: '36320', province: '전남', name: '곡성군' },
  { id: '36330', province: '전남', name: '구례군' },
  { id: '36310', province: '전남', name: '담양군' },
  { id: '36360', province: '전남', name: '보성군' },
  { id: '36480', province: '전남', name: '신안군' },
  { id: '36410', province: '전남', name: '영암군' },
  { id: '36460', province: '전남', name: '완도군' },
  { id: '36450', province: '전남', name: '장성군' },
  { id: '36380', province: '전남', name: '장흥군' },
  { id: '36470', province: '전남', name: '진도군' },
  { id: '36430', province: '전남', name: '함평군' },
  { id: '36400', province: '전남', name: '해남군' },
  { id: '36370', province: '전남', name: '화순군' },
  { id: '36440', province: '전남', name: '영광군' },
  { id: '21110', province: '부산', name: '금정구' },
  { id: '21020', province: '부산', name: '부산 서구' },
  { id: '21040', province: '부산', name: '영도구' },
  { id: '21030', province: '부산', name: '부산 동구' },
  { id: '37310', province: '대구', name: '군위군' },
  { id: '22040', province: '대구', name: '대구 남구' },
  { id: '22030', province: '대구', name: '대구 서구' },
  { id: '23310', province: '인천', name: '강화군' },
  { id: '23320', province: '인천', name: '옹진군' },
  { id: '31370', province: '경기', name: '가평군' },
  { id: '31080', province: '경기', name: '동두천시' },
  { id: '31350', province: '경기', name: '연천군' },
  { id: '32400', province: '강원', name: '강원 고성군' },
  { id: '32070', province: '강원', name: '삼척시' },
  { id: '32380', province: '강원', name: '양구군' },
  { id: '32410', province: '강원', name: '양양군' },
  { id: '32330', province: '강원', name: '영월군' },
  { id: '32350', province: '강원', name: '정선군' },
  { id: '32360', province: '강원', name: '철원군' },
  { id: '32050', province: '강원', name: '태백시' },
  { id: '32340', province: '강원', name: '평창군' },
  { id: '32310', province: '강원', name: '홍천군' },
  { id: '32370', province: '강원', name: '화천군' },
  { id: '32320', province: '강원', name: '횡성군' },
  { id: '33360', province: '충북', name: '괴산군' },
  { id: '33380', province: '충북', name: '단양군' },
  { id: '33320', province: '충북', name: '보은군' },
  { id: '33340', province: '충북', name: '영동군' },
  { id: '33330', province: '충북', name: '옥천군' },
  { id: '33030', province: '충북', name: '제천시' },
  { id: '34020', province: '충남', name: '공주시' },
  { id: '34310', province: '충남', name: '금산군' },
  { id: '34060', province: '충남', name: '논산시' },
  { id: '34030', province: '충남', name: '보령시' },
  { id: '34330', province: '충남', name: '부여군' },
  { id: '34340', province: '충남', name: '서천군' },
  { id: '34370', province: '충남', name: '예산군' },
  { id: '34350', province: '충남', name: '청양군' },
  { id: '34380', province: '충남', name: '태안군' },
  { id: '35370', province: '전북', name: '고창군' },
  { id: '35060', province: '전북', name: '김제시' },
  { id: '35050', province: '전북', name: '남원시' },
  { id: '35330', province: '전북', name: '무주군' },
  { id: '35380', province: '전북', name: '부안군' },
  { id: '35360', province: '전북', name: '순창군' },
  { id: '35350', province: '전북', name: '임실군' },
  { id: '35340', province: '전북', name: '장수군' },
  { id: '35040', province: '전북', name: '정읍시' },
  { id: '35320', province: '전북', name: '진안군' },
  { id: '37370', province: '경북', name: '고령군' },
  { id: '37090', province: '경북', name: '문경시' },
  { id: '37410', province: '경북', name: '봉화군' },
  { id: '37080', province: '경북', name: '상주시' },
  { id: '37380', province: '경북', name: '성주군' },
  { id: '37040', province: '경북', name: '안동시' },
  { id: '37350', province: '경북', name: '영덕군' },
  { id: '37340', province: '경북', name: '영양군' },
  { id: '37060', province: '경북', name: '영주시' },
  { id: '37070', province: '경북', name: '영천시' },
  { id: '37430', province: '경북', name: '울릉군' },
  { id: '37420', province: '경북', name: '울진군' },
  { id: '37320', province: '경북', name: '의성군' },
  { id: '37360', province: '경북', name: '청도군' },
  { id: '37330', province: '경북', name: '청송군' },
  { id: '38390', province: '경남', name: '거창군' },
  { id: '38340', province: '경남', name: '경남 고성군' },
  { id: '38350', province: '경남', name: '남해군' },
  { id: '38080', province: '경남', name: '밀양시' },
  { id: '38370', province: '경남', name: '산청군' },
  { id: '38310', province: '경남', name: '의령군' },
  { id: '38330', province: '경남', name: '창녕군' },
  { id: '38050', province: '경남', name: '통영시' },
  { id: '38360', province: '경남', name: '하동군' },
  { id: '38320', province: '경남', name: '함안군' },
  { id: '38380', province: '경남', name: '함양군' },
  { id: '38400', province: '경남', name: '합천군' },
];

// TODO(배포 전 삭제): 개발용 테스트 지역. 개발 중에만 서울 성북구·노원구를 쓴다 (id는 디지털 여권과 같다).
// 지금 코스 지역은 성북구이고, 노원구로 시험하려면 콘솔에서 localStorage.setItem('lq:dev-region', 'dev-11110')
const DEV_REGIONS: CourseRegion[] = process.env.NODE_ENV !== 'production' ? [
  { id: 'dev-11080', province: '서울', name: '성북구 (테스트)' },
  { id: 'dev-11110', province: '서울', name: '노원구 (테스트)' },
] : [];

// TODO: AI 여행 코스 기능이 지금 코스 지역을 정한다. 그 전까지는 양구군으로 둔다
const CURRENT_REGION_ID = '32380';
export const DEFAULT_REGION_ID = DEV_REGIONS[0]?.id ?? CURRENT_REGION_ID;

/** 원판 순서대로 놓인 코스 지역 목록 */
export function getCourseRegions(): readonly CourseRegion[] {
  return DEV_REGIONS.length ? [...DEV_REGIONS, ...COURSE_REGIONS] : COURSE_REGIONS;
}

/** 지금 진행 중인 여행 코스의 지역. 스탬프를 다 모으면 이 지역 주민증을 받는다 */
export function getCurrentCourseRegionId(): string {
  if (!DEV_REGIONS.length) return CURRENT_REGION_ID;
  const picked = typeof window === 'undefined' ? null : window.localStorage.getItem('lq:dev-region');
  return DEV_REGIONS.find(r => r.id === picked)?.id ?? DEFAULT_REGION_ID;
}


const baseName = (region: CourseRegion) => region.name.replace(' (테스트)', '').split(' ').pop();

/** 스탬프·서버에서 쓰는 지역 이름. 이름이 겹치는 곳만 시·도를 남긴다 (예: '성북구 (테스트)' → '성북구', '강원 고성군' → '강원 고성군') */
export function stampRegionName(id: string) {
  const region = getCourseRegions().find(r => r.id === id);
  if (!region) return undefined;
  const base = baseName(region);
  return getCourseRegions().filter(r => baseName(r) === base).length > 1 ? region.name.replace(' (테스트)', '') : base;
}

/** 영수증 스캔 때 서버에 보내는 지역: 지금 여행 지역 하나 (여러 곳을 동시에 여행하지 않는다) */
export function receiptRegionParam() {
  return stampRegionName(getCurrentCourseRegionId());
}
