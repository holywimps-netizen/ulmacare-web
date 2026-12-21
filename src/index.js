/**
 * 얼마케어 (ulmacare.com) v4.2 — 애드센스·검색 유입 완성판: 실전 진료비 절약 가이드 6편(/guides + /guides/{slug}) + Article JSON-LD + 홈 가이드 카드 + 사이트맵 자동 반영
 * - ①~④ 번호 제거: 상단 통합 검색창 + 지역(시·도/구) + 인기 6개 원터치 칩 + '진료과 전체(753)' 접기/펼치기
 * - 인기 6대 항목별 '쉬운 대표 옵션 칩' 3~6개 즉시 노출 (지르코니아/PFM, 허리/목/무릎 MRI, 싱그릭스/스카이조스터 등)
 * - 총치료비 계산기 기본 1줄 요약 바(횟수 조절 ▾) + AI 쉽게 풀이 기본 1줄(자세히 ▾) -> 모바일에서 첫 병원 카드 즉시 도달
 * - 특정 구 조회 시 0건이면 자동으로 시·도 전체 시세 폴백 안내 (빈 화면 이탈 방지)
 * - 선택 항목·시·도·구 상태를 URL(/sido/item?sggu=...)에 자동 반영 (공유·SEO 최적화, 첫 홈 진입은 ulmacare.com 유지)
 * - Cloudflare Cron(10분)에서 17개 시·도 + 대도시 의원(clCd=31)·치과의원(clCd=51) + 주요 구(sgguCd)까지 안전하게 순환 수집
 */

const HIRA_HOSTS = [
  'http://apis.data.go.kr/B551182/nonPaymentDamtInfoService',
  'https://apis.data.go.kr/B551182/nonPaymentDamtInfoService',
];

const SIDO_LIST = [
  { cd: '110000', nm: '서울', slug: 'seoul' },
  { cd: '310000', nm: '경기도', slug: 'gyeonggi' },
  { cd: '210000', nm: '부산', slug: 'busan' },
  { cd: '220000', nm: '인천', slug: 'incheon' },
  { cd: '230000', nm: '대구', slug: 'daegu' },
  { cd: '250000', nm: '대전', slug: 'daejeon' },
  { cd: '240000', nm: '광주', slug: 'gwangju' },
  { cd: '260000', nm: '울산', slug: 'ulsan' },
  { cd: '410000', nm: '세종', slug: 'sejong' },
  { cd: '320000', nm: '강원도', slug: 'gangwon' },
  { cd: '330000', nm: '충북', slug: 'chungbuk' },
  { cd: '340000', nm: '충남', slug: 'chungnam' },
  { cd: '350000', nm: '전북', slug: 'jeonbuk' },
  { cd: '360000', nm: '전남', slug: 'jeonnam' },
  { cd: '370000', nm: '경북', slug: 'gyeongbuk' },
  { cd: '380000', nm: '경남', slug: 'gyeongnam' },
  { cd: '390000', nm: '제주도', slug: 'jeju' },
];

const DEPT_LIST = [
  { id: 'ortho', label: '🦴 뼈·관절·통증 (정형외과)', defaultCode: 'MX1220000' },
  { id: 'dental', label: '🦷 치과 (임플란트·크라운)', defaultCode: 'UB0010051' },
  { id: 'mri', label: '🧲 MRI · 영상검사', defaultCode: 'HE1110000' },
  { id: 'checkup', label: '🩺 초음파 · 내시경 · 검사', defaultCode: 'EB4410000' },
  { id: 'vaccine', label: '💉 예방접종 (독감·대상포진)', defaultCode: '3Z5201118' },
  { id: 'eye', label: '👁️ 안과 (백내장·시력교정)', defaultCode: '2Z9610001' },
  { id: 'room_doc', label: '🏥 입원(1인실) · 진단서', defaultCode: 'ABZ010001' },
  { id: 'oriental', label: '🌿 한의원 (추나·약침)', defaultCode: '407100000' },
  { id: 'obgyn', label: '🤰 산부인과 · 여성 · 난임', defaultCode: 'RZ5650000' },
  { id: 'surgery_etc', label: '📋 기타 수술 · 치료재료', defaultCode: '1Z9230003' },
];

// 인기 6대 카테고리별 일반인 쉬운 대표 옵션 칩 (실제 심평원 말단 코드 검증 완료)
const POPULAR_TABS = [
  {
    slug: 'dosu',
    dept: 'ortho',
    label: '도수치료',
    defaultCode: 'MX1220000',
    kw: ['도수치료'],
    unit: '회',
    defaultQty: 10,
    maxQty: 20,
    presets: [1, 5, 10, 15],
    summary: '치료사가 손으로 굳은 관절·근육과 체형을 교정해 통증을 줄이는 대표적인 비급여 재활 치료예요.',
    tip: '병원마다 1회 기준 시간(30분~60분)과 실손보험 적용 기준이 다르니 방문 전 확인하세요.',
    quickOptions: [
      { code: 'MX1220000', label: '도수치료' },
      { code: 'SZ0840000', label: '체외충격파' },
      { code: 'MY1420000', label: '관절 증식치료' },
      { code: 'MY1430000', label: '척추 증식치료' },
    ],
  },
  {
    slug: 'mri',
    dept: 'mri',
    label: 'MRI 검사',
    defaultCode: 'HE1130000',
    kw: ['자기공명영상', 'MRI'],
    unit: '회',
    defaultQty: 1,
    maxQty: 4,
    presets: [1, 2, 3],
    summary: '방사선 노출 없이 자기장으로 뇌·척추·관절 내부를 정밀하게 촬영하는 비급여 영상 검사예요.',
    tip: '조영제 포함 여부와 3.0T 고해상도 장비 여부에 따라 비용이 크게 달라져요.',
    quickOptions: [
      { code: 'HE1110000', label: '허리(요천추)' },
      { code: 'HE1090000', label: '목(경추)' },
      { code: 'HE1200000', label: '무릎' },
      { code: 'HE1150000', label: '어깨' },
      { code: 'HE1010001', label: '뇌' },
      { code: 'HE1130000', label: '전척추' },
    ],
  },
  {
    slug: 'implant',
    dept: 'dental',
    label: '임플란트',
    defaultCode: 'UB0010051',
    kw: ['임플란트'],
    unit: '개',
    defaultQty: 2,
    maxQty: 8,
    presets: [1, 2, 4, 6],
    summary: '상실된 치아 자리에 인공 치근을 심고 보철물을 올려 치아 기능을 회복하는 치과 비급여 시술이에요.',
    tip: '보철물 재질(지르코니아·PFM 등)과 뼈이식(골이식) 포함 여부를 반드시 함께 비교하세요.',
    quickOptions: [
      { code: 'UB0010051', label: '지르코니아(인기)' },
      { code: 'UB0010012', label: 'PFM' },
      { code: 'UB0010041', label: '올세라믹' },
      { code: 'UB0010011', label: '메탈' },
      { code: 'UB0010021', label: '골드' },
    ],
  },
  {
    slug: 'shingles',
    dept: 'vaccine',
    label: '대상포진',
    defaultCode: '3Z5200303',
    kw: ['대상포진'],
    unit: '회',
    defaultQty: 2,
    maxQty: 4,
    presets: [1, 2],
    summary: '면역력이 떨어질 때 발병하는 대상포진과 신경통을 예방하기 위한 비급여 예방접종이에요.',
    tip: '생백신(1회)과 사백신/싱그릭스(2회)에 따라 총 접종 비용이 다르니 백신 종류를 확인하세요.',
    quickOptions: [
      { code: '3Z5200303', label: '싱그릭스 (2회)' },
      { code: '3Z5200301', label: '스카이조스터 (1회)' },
      { code: '3Z5200302', label: '조스타박스 (1회)' },
    ],
  },
  {
    slug: 'flu',
    dept: 'vaccine',
    label: '독감(백신)',
    defaultCode: '3Z5201118',
    kw: ['인플루엔자(독감)'],
    unit: '명',
    defaultQty: 3,
    maxQty: 6,
    presets: [1, 2, 3, 4],
    summary: '계절성 A형·B형 독감 바이러스를 예방하기 위해 매년 접종하는 비급여 예방백신이에요.',
    tip: '국산·수입 백신 종류와 소아·어르신 국가 무료접종 대상 여부를 먼저 확인해 보세요.',
    quickOptions: [
      { code: '3Z5201118', label: '스카이셀플루' },
      { code: '3Z5201115', label: '지씨플루' },
      { code: '3Z5201124', label: '박씨그리프' },
      { code: '3Z5201119', label: '일양플루' },
    ],
  },
  {
    slug: 'ultrasound',
    dept: 'checkup',
    label: '초음파',
    defaultCode: 'EB4410000',
    kw: ['초음파검사료'],
    unit: '회',
    defaultQty: 1,
    maxQty: 4,
    presets: [1, 2],
    summary: '인체에 무해한 초음파로 복부·갑상선·관절 등 내부 장기와 조직을 실시간으로 확인하는 검사예요.',
    tip: '질환 의심 소견이 있으면 건강보험(급여) 적용이 가능할 수 있으니 진료 시 문의하세요.',
    quickOptions: [
      { code: 'EB4410000', label: '복부 초음파' },
      { code: 'EB4140000', label: '갑상선' },
      { code: 'EB4320000', label: '심장 초음파' },
      { code: 'EB4210000', label: '유방 초음파' },
    ],
  },
];

// 백그라운드 자동 선제 수집(Cron) 우선순위
const PREWARM_ITEMS = [
  'MX1220000', 'HE1130000', 'HE1110000', 'UB0010051', '3Z5200303', '3Z5201118', 'EB4410000',
  'ABZ010001', 'ABZ020001', '2Z9610001', '407100000', '490100000', 'SZ0840000', 'MY1420000',
  'RZ5650000', '1Z9230003', 'PDZ010000',
];
const PREWARM_SIDOS = [
  '110000', '310000', '210000', '220000', '230000', '250000', '240000',
  '260000', '380000', '340000', '370000', '350000', '320000', '330000', '360000', '390000', '410000',
];
// 심평원 오픈API는 병원급 이상(상급종합·종합·병원·치과·한방·요양병원) 공개 대상

function isParentHeaderCode(npayCd = '') {
  return /^1\d{3}/.test(String(npayCd).trim());
}

function classifyDept(nm = '') {
  if (['굴절교정', '렌즈', '시기능', '인공수정체', '백내장', '각막', '안구', '라식', '라섹', '시력', '안과', '녹내장', '망막', '사시', '눈물'].some((k) => nm.includes(k))) return 'eye';
  if (['치과', '임플란트', '크라운', '보철', '교정', '인레이', '온레이', '레진', '틀니', '치아'].some((k) => nm.includes(k))) return 'dental';
  if (['자기공명영상', 'MRI', '영상진단'].some((k) => nm.includes(k))) return 'mri';
  if (['예방접종', '인플루엔자', '독감', '대상포진', '백신', '폐렴구균', '파필로마', '간염', '수막구균', '로타', '일본뇌염', '유행성이하선염', '파상풍'].some((k) => nm.includes(k))) return 'vaccine';
  if (['상급병실', '1인실', '2인실', '3인실', '특실', '제증명', '진단서', '소견서', '확인서', '사본', '증명서'].some((k) => nm.includes(k))) return 'room_doc';
  if (['한방', '추나', '약침', '한약', '첩약', '경락', '맥진', '양도락', '어혈'].some((k) => nm.includes(k))) return 'oriental';
  if (['보조생식', '여성생식', '임신', '분만', '자궁', '난소', '산과', '부인과', '태아', '양수', '유방'].some((k) => nm.includes(k))) return 'obgyn';
  if (['초음파', '내시경', '검체검사', '병리검사', '기능 검사', '기능검사', '교육상담', '수면', '진정', '생검', '천자'].some((k) => nm.includes(k))) return 'checkup';
  if (['도수치료', '이학요법', '체외충격파', '증식치료', '보장구', '근골', '관절', '척추', '인대', '연골', '뼈', '골이식', '신경차단', '통증', '재활', '물리치료', '견인', '보조기', '슬관절', '고관절'].some((k) => nm.includes(k))) return 'ortho';
  return 'surgery_etc';
}

function classifySubGroupServer(dept, nm = '') {
  if (dept === 'mri') {
    if (['뇌', '두경부', '안면', '부비동', '안와', '측두'].some((k) => nm.includes(k))) return '뇌 · 머리 · 얼굴 MRI';
    if (['척추', '경추', '흉추', '요천추', '전척추'].some((k) => nm.includes(k))) return '척추 (목 · 허리 · 전척추) MRI';
    if (['관절', '근골격', '슬관절', '견관절', '고관절', '수부', '족부', '팔', '다리'].some((k) => nm.includes(k))) return '관절 (무릎 · 어깨 · 손 · 발) MRI';
    if (['흉부', '복부', '골반', '심장', '유방', '전립선'].some((k) => nm.includes(k))) return '흉부 · 복부 · 골반 MRI';
    return '기타 MRI · 영상검사';
  }
  if (dept === 'dental') {
    if (nm.includes('임플란트')) return '치과 임플란트';
    if (['크라운', '보철', '틀니', '의치'].some((k) => nm.includes(k))) return '크라운 · 보철 · 틀니';
    if (['교정', '보장구'].some((k) => nm.includes(k))) return '치아교정 · 장치';
    if (['레진', '인레이', '온레이', '충치', '광중합'].some((k) => nm.includes(k))) return '충치 · 레진 · 인레이';
    return '기타 치과 진료 · 검사';
  }
  if (dept === 'vaccine') {
    if (['인플루엔자', '독감'].some((k) => nm.includes(k))) return '독감 (인플루엔자) 백신';
    if (nm.includes('대상포진')) return '대상포진 백신';
    if (['파필로마', '가다실', '서바릭스', '자궁경부'].some((k) => nm.includes(k))) return '자궁경부암 (HPV) 백신';
    if (['폐렴', '간염', '수막구균', '파상풍', '로타'].some((k) => nm.includes(k))) return '폐렴 · 간염 · 수막구균 등';
    return '기타 예방접종 · 검사';
  }
  if (dept === 'ortho') {
    if (['도수치료', '체외충격파', '증식치료', '이학요법'].some((k) => nm.includes(k))) return '도수 · 체외충격파 · 증식치료';
    if (nm.includes('치료재료')) return '관절 · 척추 치료재료';
    return '기타 정형외과 · 통증 시술';
  }
  if (dept === 'checkup') {
    if (nm.includes('진단초음파')) return '진단 초음파 (복부·갑상선·심장 등)';
    if (nm.includes('초음파')) return '특수 · 유도 초음파';
    if (nm.includes('기능 검사') || nm.includes('기능검사')) return '신경 · 근골 · 기능 검사';
    if (['검체검사', '병리검사'].some((k) => nm.includes(k))) return '혈액 · 검체 · 유전자 검사';
    if (nm.includes('교육상담')) return '질병 교육 · 상담료';
    return '내시경 · 수면 · 기타 검사';
  }
  if (dept === 'eye') {
    if (['인공수정체', '백내장', '다초점'].some((k) => nm.includes(k))) return '백내장 · 다초점 인공수정체';
    if (['굴절교정', '렌즈', '라식', '라섹', '시력교정', '각막'].some((k) => nm.includes(k))) return '시력교정 · 드림렌즈 (라식·라섹)';
    if (nm.includes('시기능') || nm.includes('검사')) return '안과 정밀 검사';
    return '기타 안과 치료재료 · 시술';
  }
  if (dept === 'room_doc') {
    if (['상급병실', '1인실', '2인실', '3인실', '특실'].some((k) => nm.includes(k))) return '상급병실료 (1인실 · 특실)';
    return '진단서 · 소견서 · 제증명 서류';
  }
  if (dept === 'oriental') {
    if (nm.includes('검사')) return '한방 검사료';
    return '추나 · 약침 · 한방 시술';
  }
  if (dept === 'obgyn') {
    if (nm.includes('보조생식')) return '난임 · 보조생식술';
    if (nm.includes('초음파')) return '산부인과 · 유방 초음파';
    if (nm.includes('인체조직')) return '인체조직 · 이식재';
    return '여성 · 산과 시술 및 치료재료';
  }
  if (nm.includes('모발이식')) return '모발이식 (탈모)';
  if (nm.includes('순환기') || nm.includes('신경') || nm.includes('피부')) return '혈관 · 신경 · 피부 시술';
  if (nm.includes('치료재료')) return '수술용 치료재료';
  return '기타 수술 · 주사 · 정신요법';
}

function classifyItem(npayKorNm = '') {
  const dept = classifyDept(npayKorNm);
  for (const t of POPULAR_TABS) {
    if (t.kw.some((k) => npayKorNm.includes(k))) {
      return {
        slug: t.slug,
        dept,
        displayNm: `${t.label} · ${npayKorNm}`,
        summary: t.summary,
        tip: t.tip,
        unit: t.unit,
        defaultQty: t.defaultQty,
        isPopular: 1,
      };
    }
  }
  return {
    slug: 'etc',
    dept,
    displayNm: npayKorNm,
    summary: '건강보험심사평가원에 공개된 병원별 공식 비급여 진료비 항목이에요.',
    tip: '추가 재료대·검사 여부나 진료 부위에 따라 최종 비용이 달라질 수 있으니 방문 전 병원에 확인하세요.',
    unit: '회',
    defaultQty: 1,
    isPopular: 0,
  };
}

const EXTRA_GUIDES = [
  { kw: ['라식', '라섹', '시력교정', '각막절삭'], unit: '회', defaultQty: 1, maxQty: 2, presets: [1, 2],
    summary: '레이저로 각막을 정밀하게 교정해 안경·렌즈 없이 시력을 회복하는 비급여 안과 시술이에요.',
    tip: '양안(두 눈) 기준인지 단안(한 눈) 기준인지와 수술 전 정밀검사·사후관리 비용 포함 여부를 꼭 확인하세요.' },
  { kw: ['백내장', '인공수정체'], unit: '안', defaultQty: 2, maxQty: 2, presets: [1, 2],
    summary: '혼탁해진 수정체를 제거하고 다초점 등 특수 인공수정체를 삽입하는 비급여 안과 수술이에요.',
    tip: '단초점 렌즈는 건강보험이 적용되며, 다초점·난시교정 렌즈 종류에 따라 비용 차이가 큽니다.' },
  { kw: ['체외충격파'], unit: '회', defaultQty: 5, maxQty: 15, presets: [1, 3, 5, 10],
    summary: '통증 부위에 충격파 에너지를 전달해 염증을 줄이고 조직 재생을 돕는 비급여 물리치료예요.',
    tip: '방사형·집중형 장비 종류와 1회 타수(쇼크 수)에 따라 가격 차이가 크니 미리 확인하세요.' },
  { kw: ['증식치료'], unit: '회', defaultQty: 5, maxQty: 15, presets: [1, 3, 5, 10],
    summary: '약해진 인대·힘줄 부위에 약물을 주사해 조직 재생과 통증 완화를 돕는 비급여 프롤로 치료예요.',
    tip: '주사 부위 수와 초음파 유도 여부에 따라 비용이 달라질 수 있으니 방문 전 확인하세요.' },
  { kw: ['수면', '진정'], unit: '회', defaultQty: 1, maxQty: 4, presets: [1, 2],
    summary: '내시경이나 시술 시 불편함을 줄이기 위해 진정제를 투여하는 비급여 수면(진정) 관리료예요.',
    tip: '검사비 본체는 별도이며, 위·대장 동시 진행 시 진정료가 달라질 수 있어요.' },
  { kw: ['상급병실', '1인실', '2인실', '3인실', '특실'], unit: '일', defaultQty: 3, maxQty: 14, presets: [1, 3, 5, 7],
    summary: '기준 병실 외에 1인실·특실 등 상급 병실을 이용할 때 발생하는 1일 기준 비급여 입원료예요.',
    tip: '상급병실 차액은 실손보험 약관(세대별)에 따라 1일 보상 한도가 다르니 가입 조건을 확인하세요.' },
  { kw: ['크라운', '보철', '치아교정', '교정', '인레이', '온레이'], unit: '개', defaultQty: 1, maxQty: 6, presets: [1, 2, 4],
    summary: '손상된 치아를 씌우거나 배열을 바로잡는 치과 비급여 보철·교정 진료 항목이에요.',
    tip: '지르코니아·골드 등 보철 재료와 신경치료·유지장치 등 추가 비용 포함 여부를 함께 비교하세요.' },
  { kw: ['진단서', '소견서', '제증명', '증명서', '사본'], unit: '통', defaultQty: 1, maxQty: 5, presets: [1, 2, 3],
    summary: '보험 청구·관공서·직장 제출용으로 병원에서 발급받는 비급여 의료 제증명 수수료예요.',
    tip: '제증명 수수료는 보건복지부 상한 금액이 정해져 있으며, 동일 서류 추가 발급은 더 저렴한 경우가 많아요.' },
  { kw: ['로봇', '다빈치'], unit: '회', defaultQty: 1, maxQty: 2, presets: [1, 2],
    summary: '정밀 로봇 팔을 이용해 최소 절개로 진행하는 고난도 비급여 수술 항목이에요.',
    tip: '입원비·마취료·검사비는 별도로 청구될 수 있으므로 총 예상 진료비를 상담 시 확인하세요.' },
  { kw: ['추나', '약침', '한약', '첩약'], unit: '회', defaultQty: 5, maxQty: 15, presets: [1, 3, 5, 10],
    summary: '근골격계 통증 완화나 체질 개선을 위해 한의원·한방병원에서 시행하는 비급여 한방 치료예요.',
    tip: '추나요법은 연간 20회까지 건강보험 적용이 가능하니 급여 대상 여부를 먼저 확인해 보세요.' },
  { kw: ['하이푸', '고주파', '레이저'], unit: '회', defaultQty: 1, maxQty: 5, presets: [1, 2, 3],
    summary: '비절개 열·레이저 에너지를 활용해 병변을 치료하거나 시술하는 비급여 항목이에요.',
    tip: '병변 크기와 시술 횟수, 마취·입원 포함 여부에 따라 최종 비용이 달라질 수 있어요.' },
  { kw: ['예방접종', '백신', '주사'], unit: '회', defaultQty: 1, maxQty: 4, presets: [1, 2, 3],
    summary: '감염병 예방이나 건강 관리를 위해 병원에서 접종하는 비급여 예방백신·주사 항목이에요.',
    tip: '제조사(국산·수입)와 권장 접종 횟수(1~3회)를 확인해 총 접종 비용을 비교해 보세요.' },
  { kw: ['수술', '시술', '절제술', '성형술'], unit: '회', defaultQty: 1, maxQty: 2, presets: [1, 2],
    summary: '건강보험심사평가원에 공개된 병원별 비급여 수술·시술 진료비 항목이에요.',
    tip: '마취료·입원료·치료재료대가 별도일 수 있으니 방문 전 총 예상 비용을 문의하세요.' },
];

function getGuideForItem(itemRow) {
  const nm = itemRow?.npay_kor_nm || '';
  const tab = POPULAR_TABS.find((t) => itemRow?.item_slug === t.slug || t.kw.some((k) => nm.includes(k)));
  if (tab) {
    return {
      summary: itemRow?.ai_summary || tab.summary,
      tip: itemRow?.ai_tip || tab.tip,
      unit: itemRow?.unit || tab.unit,
      defaultQty: Number(itemRow?.default_qty) || tab.defaultQty,
      maxQty: tab.maxQty,
      presets: tab.presets,
    };
  }
  const extra = EXTRA_GUIDES.find((g) => g.kw.some((k) => nm.includes(k)));
  const isGenericSummary = !itemRow?.ai_summary || itemRow.ai_summary.includes('건강보험심사평가원에 공개된 병원별');
  return {
    summary: (!isGenericSummary ? itemRow.ai_summary : extra?.summary) || '건강보험심사평가원에 공개된 병원별 공식 비급여 진료비 항목이에요.',
    tip: extra?.tip || itemRow?.ai_tip || '추가 재료대나 검사 여부에 따라 최종 비용이 달라질 수 있으니 방문 전 병원에 확인하세요.',
    unit: extra?.unit || itemRow?.unit || '회',
    defaultQty: extra?.defaultQty || Number(itemRow?.default_qty) || 1,
    maxQty: extra?.maxQty || 5,
    presets: extra?.presets || [1, 2, 3, 5],
  };
}

function jsonRes(data, status = 200, maxAge = 120, sMaxAge = 0, noEdgeCache = false) {
  const cc = maxAge <= 0
    ? 'no-store'
    : (sMaxAge > 0 ? `public, max-age=${maxAge}, s-maxage=${sMaxAge}` : `public, max-age=${maxAge}`);
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': cc,
  };
  if (noEdgeCache || status !== 200 || maxAge <= 0) {
    headers['x-ulma-nocache'] = '1';
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function escapeHtml(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function decodeXmlEntities(s = '') {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function getXmlTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i'));
  return m ? decodeXmlEntities(m[1]) : '';
}

function parseXmlItems(xmlText) {
  const resultCode = getXmlTag(xmlText, 'resultCode');
  const resultMsg = getXmlTag(xmlText, 'resultMsg') || getXmlTag(xmlText, 'returnAuthMsg');
  const items = [];
  const regex = /<item>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = regex.exec(xmlText)) !== null) {
    items.push(match[1]);
  }
  return { resultCode, resultMsg, items };
}

function parseIntSafe(raw) {
  if (!raw) return 0;
  const digits = String(raw).replace(/[^0-9]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

function buildServiceKeyParam(rawKey) {
  const k = String(rawKey || '').trim();
  if (!k) return '';
  return k.includes('%') ? k : encodeURIComponent(k);
}

async function callHiraApi(operation, params, apiKey, timeoutMs = 13000, maxHosts = HIRA_HOSTS.length) {
  const encodedKey = buildServiceKeyParam(apiKey);
  if (!encodedKey) {
    return { ok: false, error: 'HIRA_API_KEY가 설정되지 않았습니다.' };
  }
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');

  let lastError = '알 수 없는 오류';
  const hostLimit = Math.min(maxHosts, HIRA_HOSTS.length);
  for (let i = 0; i < hostLimit; i++) {
    const url = `${HIRA_HOSTS[i]}/${operation}?serviceKey=${encodedKey}${qs ? '&' + qs : ''}`;
    const controller = new AbortController();
    const waitMs = i === 0 ? timeoutMs : 10000;
    const timer = setTimeout(() => controller.abort(), waitMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'UlmaCare/4.2 (Cloudflare Workers)' },
      });
      clearTimeout(timer);
      if (!res.ok) {
        lastError = `HTTP ${res.status}`;
        continue;
      }
      const xml = await res.text();
      const parsed = parseXmlItems(xml);
      if (parsed.resultCode === '00') {
        return { ok: true, items: parsed.items };
      }
      lastError = `심평원 응답 [${parsed.resultCode || 'ERR'}] ${parsed.resultMsg || ''}`.trim();
    } catch (err) {
      clearTimeout(timer);
      lastError = err?.name === 'AbortError' ? '심평원 서버 응답 지연 (시간 초과)' : String(err?.message || err);
    }
  }
  return { ok: false, error: lastError };
}

let _schemaReady = false;
let _itemsLoaded = false;

async function ensureCacheTable(db) {
  if (_schemaReady) return;
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS cache_log (
        cache_key TEXT PRIMARY KEY,
        row_count INTEGER DEFAULT 0,
        fetched_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_prices_npay_amt ON prices(npay_cd, cur_amt)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_prices_ykiho_amt ON prices(ykiho, cur_amt)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_hospitals_sido_sggu ON hospitals(sido_cd, sggu_cd, sggu_nm)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_hospitals_sido_sggunm ON hospitals(sido_cd, sggu_nm)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_hospitals_yadm_nm ON hospitals(yadm_nm)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_items_popular ON items(is_popular DESC, npay_cd ASC)'),
  ]);
  _schemaReady = true;
}

async function ensureAllItemsLoaded(env) {
  if (_itemsLoaded) return { synced: false, count: 753 };
  const cntRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM items').first();
  if ((cntRow?.cnt || 0) >= 200 || !env.HIRA_API_KEY) {
    if ((cntRow?.cnt || 0) >= 200) _itemsLoaded = true;
    return { synced: false, count: cntRow?.cnt || 0 };
  }

  const res = await callHiraApi('getNonPaymentItemCodeList2', { pageNo: 1, numOfRows: 1200 }, env.HIRA_API_KEY, 15000);
  if (!res.ok || !res.items.length) {
    return { synced: false, count: cntRow?.cnt || 0, error: res.error };
  }

  const stmts = [];
  for (const block of res.items) {
    const npayCd = getXmlTag(block, 'npayCd');
    const npayKorNm = getXmlTag(block, 'npayKorNm');
    if (!npayCd || !npayKorNm || isParentHeaderCode(npayCd)) continue;
    const c = classifyItem(npayKorNm);
    stmts.push(
      env.DB.prepare(
        `INSERT INTO items (npay_cd, item_slug, npay_kor_nm, display_nm, ai_summary, ai_tip, unit, default_qty, is_popular, domain_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'human')
         ON CONFLICT(npay_cd) DO UPDATE SET
           item_slug = excluded.item_slug,
           npay_kor_nm = excluded.npay_kor_nm,
           display_nm = excluded.display_nm,
           ai_summary = CASE WHEN items.ai_summary = '' THEN excluded.ai_summary ELSE items.ai_summary END,
           ai_tip = CASE WHEN items.ai_tip = '' THEN excluded.ai_tip ELSE items.ai_tip END,
           is_popular = excluded.is_popular,
           updated_at = CURRENT_TIMESTAMP`
      ).bind(npayCd, c.slug, npayKorNm, c.displayNm, c.summary, c.tip, c.unit, c.defaultQty, c.isPopular)
    );
  }

  const CHUNK = 50;
  for (let i = 0; i < stmts.length; i += CHUNK) {
    await env.DB.batch(stmts.slice(i, i + CHUNK));
  }
  return { synced: true, count: stmts.length };
}

function getPrimaryClinicClCd(itemCd = '', deptId = '') {
  const cd = String(itemCd || '').toUpperCase();
  const d = String(deptId || '').toLowerCase();
  if (d === 'dental' || cd === 'ALL:IMPLANT' || cd.startsWith('U')) return '51';
  if (d === 'oriental' || cd.startsWith('9')) return '93';
  return '31';
}

async function fetchAndCachePricesOnDemand(env, sidoCd, itemCd, sgguCd = '', clCd = '', fastMode = false) {
  await ensureCacheTable(env.DB);
  const cleanSggu = sgguCd && sgguCd !== 'ALL' ? String(sgguCd).trim() : '';
  const cleanCl = clCd ? String(clCd).trim() : '';
  const baseKey = cleanSggu ? `${sidoCd}:${cleanSggu}:${itemCd}` : `${sidoCd}:${itemCd}`;
  const cacheKey = cleanCl ? `${baseKey}:cl${cleanCl}` : baseKey;

  const cached = await env.DB.prepare(
    `SELECT cache_key, row_count, fetched_at FROM cache_log
     WHERE cache_key = ? AND datetime(fetched_at) >= datetime('now', '-30 days')`
  )
    .bind(cacheKey)
    .first();

  if (cached) {
    return { source: 'cache', fetched: 0 };
  }

  if (!env.HIRA_API_KEY) {
    return { source: 'db_only', fetched: 0 };
  }

  const reqParams = {
    itemCd,
    sidoCd,
    pageNo: 1,
    numOfRows: 50,
  };
  if (cleanSggu) reqParams.sgguCd = cleanSggu;
  if (cleanCl) reqParams.clCd = cleanCl;

  let apiRes = await callHiraApi(
    'getNonPaymentItemHospList2',
    reqParams,
    env.HIRA_API_KEY,
    fastMode ? 7500 : 12000,
    fastMode ? 1 : HIRA_HOSTS.length
  );
  if (!apiRes.ok && !fastMode) {
    apiRes = await callHiraApi(
      'getNonPaymentItemHospList2',
      { ...reqParams, numOfRows: 30 },
      env.HIRA_API_KEY,
      10000
    );
  }

  if (!apiRes.ok) {
    return { source: 'error', error: apiRes.error, fetched: 0 };
  }

  const hospStmts = [];
  const priceStmts = [];
  let validCount = 0;

  const existingItem = await env.DB.prepare('SELECT npay_cd FROM items WHERE npay_cd = ?').bind(itemCd).first();
  if (!existingItem && apiRes.items.length) {
    const firstNm = getXmlTag(apiRes.items[0], 'npayKorNm') || itemCd;
    const c = classifyItem(firstNm);
    await env.DB.prepare(
      `INSERT OR IGNORE INTO items (npay_cd, item_slug, npay_kor_nm, display_nm, ai_summary, ai_tip, unit, default_qty, is_popular, domain_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'human')`
    )
      .bind(itemCd, c.slug, firstNm, c.displayNm, c.summary, c.tip, c.unit, c.defaultQty, c.isPopular)
      .run();
  }

  for (const block of apiRes.items) {
    const ykiho = getXmlTag(block, 'ykiho');
    const yadmNm = getXmlTag(block, 'yadmNm');
    const minPrc = parseIntSafe(getXmlTag(block, 'minPrc'));
    const maxPrc = parseIntSafe(getXmlTag(block, 'maxPrc'));
    const curAmt = minPrc > 0 ? minPrc : maxPrc;
    if (!ykiho || !yadmNm || curAmt <= 0) continue;

    const rClCd = getXmlTag(block, 'clCd') || cleanCl;
    const clCdNm = getXmlTag(block, 'clCdNm') || '병원';
    const rSidoCd = getXmlTag(block, 'sidoCd') || sidoCd;
    const rSidoNm = getXmlTag(block, 'sidoCdNm') || (SIDO_LIST.find((s) => s.cd === sidoCd)?.nm || '');
    const rSgguCd = getXmlTag(block, 'sgguCd') || cleanSggu || '000000';
    const sgguNm = getXmlTag(block, 'sgguCdNm') || '전체';
    const regionSlug = `r-${rSidoCd}-${rSgguCd}`;
    const adtFrDd = getXmlTag(block, 'adtFrDd');
    const adtEndDd = getXmlTag(block, 'adtEndDd');
    const rangeNote =
      minPrc > 0 && maxPrc > 0 && minPrc !== maxPrc
        ? `최저 ${minPrc.toLocaleString('ko-KR')}원 ~ 최고 ${maxPrc.toLocaleString('ko-KR')}원`
        : '';

    hospStmts.push(
      env.DB.prepare(
        `INSERT INTO hospitals (ykiho, yadm_nm, cl_cd, cl_cd_nm, sido_cd, sido_nm, sggu_cd, sggu_nm, region_slug, domain_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'human')
         ON CONFLICT(ykiho) DO UPDATE SET
           yadm_nm = excluded.yadm_nm,
           cl_cd_nm = excluded.cl_cd_nm,
           sido_cd = excluded.sido_cd,
           sido_nm = excluded.sido_nm,
           sggu_cd = excluded.sggu_cd,
           sggu_nm = excluded.sggu_nm,
           region_slug = excluded.region_slug,
           updated_at = CURRENT_TIMESTAMP`
      ).bind(ykiho, yadmNm, rClCd, clCdNm, rSidoCd, rSidoNm, rSgguCd, sgguNm, regionSlug)
    );

    priceStmts.push(
      env.DB.prepare(
        `INSERT INTO prices (ykiho, npay_cd, yadm_npay_nm, cur_amt, adt_fr_dd, adt_end_dd)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(ykiho, npay_cd) DO UPDATE SET
           yadm_npay_nm = excluded.yadm_npay_nm,
           cur_amt = excluded.cur_amt,
           adt_fr_dd = excluded.adt_fr_dd,
           adt_end_dd = excluded.adt_end_dd,
           updated_at = CURRENT_TIMESTAMP`
      ).bind(ykiho, itemCd, rangeNote, curAmt, adtFrDd, adtEndDd)
    );
    validCount++;
  }

  const CHUNK = 40;
  for (let i = 0; i < hospStmts.length; i += CHUNK) {
    await env.DB.batch(hospStmts.slice(i, i + CHUNK));
  }
  for (let i = 0; i < priceStmts.length; i += CHUNK) {
    await env.DB.batch(priceStmts.slice(i, i + CHUNK));
  }

  await env.DB.prepare(
    `INSERT INTO cache_log (cache_key, row_count, fetched_at)
     VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(cache_key) DO UPDATE SET row_count = excluded.row_count, fetched_at = CURRENT_TIMESTAMP`
  )
    .bind(cacheKey, validCount)
    .run();

  return { source: 'live', fetched: validCount };
}

const MANIFEST_JSON = JSON.stringify({
  name: '얼마케어 - 비급여 진료비 동네 최저가 & 총치료비 판독기',
  short_name: '얼마케어',
  start_url: '/',
  display: 'standalone',
  background_color: '#0F172A',
  theme_color: '#1D4ED8',
  description: '심평원 공식 데이터 기반 전국 병원급 이상 753개 비급여 진료비 최저가 및 총치료비 비교 앱',
  icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
});

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563EB"/><stop offset="100%" stop-color="#06B6D4"/></linearGradient></defs>
  <rect width="192" height="192" rx="44" fill="url(#g)"/>
  <path d="M36 102h28l18-42 26 72 18-30h30" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const SW_JS = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});`;


const CONTACT_EMAIL = 'contact@ulmacare.com';

async function fetchHospitalPricesByName(env, yadmNm, sidoCd = '', targetYkiho = '') {
  await ensureCacheTable(env.DB);
  const cleanName = String(yadmNm || '').trim();
  if (!cleanName || !env.HIRA_API_KEY) return { source: 'db_only', fetched: 0 };

  const cacheKey = targetYkiho
    ? `hosp:${targetYkiho}`
    : `hospnm:${sidoCd || 'ALL'}:${cleanName}`;

  const cached = await env.DB.prepare(
    `SELECT cache_key, row_count, fetched_at FROM cache_log
     WHERE cache_key = ? AND datetime(fetched_at) >= datetime('now', '-30 days')`
  ).bind(cacheKey).first();
  if (cached) return { source: 'cache', fetched: 0 };

  const reqParams = { yadmNm: cleanName, pageNo: 1, numOfRows: targetYkiho ? 100 : 50 };
  if (sidoCd && sidoCd !== 'ALL') reqParams.sidoCd = sidoCd;

  let apiRes = await callHiraApi('getNonPaymentItemHospList2', reqParams, env.HIRA_API_KEY, 12000);
  if (!apiRes.ok) {
    apiRes = await callHiraApi('getNonPaymentItemHospList2', { ...reqParams, numOfRows: 30 }, env.HIRA_API_KEY, 10000);
  }
  if (!apiRes.ok) return { source: 'error', error: apiRes.error, fetched: 0 };

  const hospStmts = [];
  const priceStmts = [];
  const itemStmts = [];
  const seenItems = new Set();
  let validCount = 0;

  for (const block of apiRes.items) {
    const ykiho = getXmlTag(block, 'ykiho');
    const rYadmNm = getXmlTag(block, 'yadmNm');
    const npayCd = getXmlTag(block, 'npayCd');
    const npayKorNm = getXmlTag(block, 'npayKorNm') || npayCd;
    const minPrc = parseIntSafe(getXmlTag(block, 'minPrc'));
    const maxPrc = parseIntSafe(getXmlTag(block, 'maxPrc'));
    const curAmt = minPrc > 0 ? minPrc : maxPrc;
    if (!ykiho || !rYadmNm || !npayCd || curAmt <= 0 || isParentHeaderCode(npayCd)) continue;

    if (!seenItems.has(npayCd)) {
      seenItems.add(npayCd);
      const c = classifyItem(npayKorNm);
      itemStmts.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO items (npay_cd, item_slug, npay_kor_nm, display_nm, ai_summary, ai_tip, unit, default_qty, is_popular, domain_type)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'human')`
        ).bind(npayCd, c.slug, npayKorNm, c.displayNm, c.summary, c.tip, c.unit, c.defaultQty, c.isPopular)
      );
    }

    const rClCd = getXmlTag(block, 'clCd') || '';
    const clCdNm = getXmlTag(block, 'clCdNm') || '병원';
    const rSidoCd = getXmlTag(block, 'sidoCd') || sidoCd || '110000';
    const rSidoNm = getXmlTag(block, 'sidoCdNm') || (SIDO_LIST.find((s) => s.cd === rSidoCd)?.nm || '');
    const rSgguCd = getXmlTag(block, 'sgguCd') || '000000';
    const sgguNm = getXmlTag(block, 'sgguCdNm') || '전체';
    const regionSlug = `r-${rSidoCd}-${rSgguCd}`;
    const adtFrDd = getXmlTag(block, 'adtFrDd');
    const adtEndDd = getXmlTag(block, 'adtEndDd');
    const rangeNote =
      minPrc > 0 && maxPrc > 0 && minPrc !== maxPrc
        ? `최저 ${minPrc.toLocaleString('ko-KR')}원 ~ 최고 ${maxPrc.toLocaleString('ko-KR')}원`
        : '';

    hospStmts.push(
      env.DB.prepare(
        `INSERT INTO hospitals (ykiho, yadm_nm, cl_cd, cl_cd_nm, sido_cd, sido_nm, sggu_cd, sggu_nm, region_slug, domain_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'human')
         ON CONFLICT(ykiho) DO UPDATE SET
           yadm_nm = excluded.yadm_nm,
           cl_cd_nm = excluded.cl_cd_nm,
           sido_cd = excluded.sido_cd,
           sido_nm = excluded.sido_nm,
           sggu_cd = excluded.sggu_cd,
           sggu_nm = excluded.sggu_nm,
           region_slug = excluded.region_slug,
           updated_at = CURRENT_TIMESTAMP`
      ).bind(ykiho, rYadmNm, rClCd, clCdNm, rSidoCd, rSidoNm, rSgguCd, sgguNm, regionSlug)
    );

    priceStmts.push(
      env.DB.prepare(
        `INSERT INTO prices (ykiho, npay_cd, yadm_npay_nm, cur_amt, adt_fr_dd, adt_end_dd)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(ykiho, npay_cd) DO UPDATE SET
           yadm_npay_nm = excluded.yadm_npay_nm,
           cur_amt = excluded.cur_amt,
           adt_fr_dd = excluded.adt_fr_dd,
           adt_end_dd = excluded.adt_end_dd,
           updated_at = CURRENT_TIMESTAMP`
      ).bind(ykiho, npayCd, rangeNote, curAmt, adtFrDd, adtEndDd)
    );
    validCount++;
  }

  const CHUNK = 40;
  for (let i = 0; i < itemStmts.length; i += CHUNK) await env.DB.batch(itemStmts.slice(i, i + CHUNK));
  for (let i = 0; i < hospStmts.length; i += CHUNK) await env.DB.batch(hospStmts.slice(i, i + CHUNK));
  for (let i = 0; i < priceStmts.length; i += CHUNK) await env.DB.batch(priceStmts.slice(i, i + CHUNK));

  await env.DB.prepare(
    `INSERT INTO cache_log (cache_key, row_count, fetched_at)
     VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(cache_key) DO UPDATE SET row_count = excluded.row_count, fetched_at = CURRENT_TIMESTAMP`
  ).bind(cacheKey, validCount).run();

  return { source: 'live', fetched: validCount };
}


const GUIDE_ARTICLES = [
  {
    slug: 'dosu-cost-guide',
    tag: '도수치료',
    title: '도수치료 가격 차이 나는 이유와 10회 총치료비 아끼는 체크리스트 (2026)',
    summary: '같은 동네에서도 1회 5만 원부터 25만 원까지 벌어지는 도수치료, 시간·치료 구성·실손보험 기준을 미리 확인하면 수십만 원을 아낄 수 있습니다.',
    readMin: '3분 읽기',
    ctaLabel: '전국 병원 도수치료 비급여 최저가 비교하기',
    ctaHref: '/price/dosu',
    body: `
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">1. 왜 병원마다 도수치료 가격이 3~4배씩 다를까요?</h2>
        <p>도수치료는 건강보험이 적용되지 않는 대표적인 <strong>비급여 항목</strong>으로, 각 병원이 자체적으로 가격을 정해 건강보험심사평가원에 신고합니다. 실제 현장에서는 아래 세 가지 요소가 가격을 크게 좌우합니다.</p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li><strong>1회 기준 시간 차이</strong>: 어떤 병원은 20~30분 기준 7만 원이고, 다른 병원은 50~60분 기준 15만 원입니다. 단순 1회 단가보다 <strong>분당 비용</strong>으로 따져봐야 정확합니다.</li>
          <li><strong>체외충격파·운동치료 병행 여부</strong>: 도수치료 단독 금액인지, 체외충격파나 신장분사치료가 세트로 묶인 금액인지에 따라 청구액이 달라집니다.</li>
          <li><strong>의료기관 종별 및 위치</strong>: 상급종합병원·전문병원·역세권 대형 통증의학과일수록 단가가 높고, 동네 정형외과·재활의학과 의원이 상대적으로 합리적인 경우가 많습니다.</li>
        </ul>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">2. 1회 단가가 아니라 '10회 총치료비'로 비교해야 하는 이유</h2>
        <p>거북목·허리디스크·어깨 통증으로 도수치료를 시작하면 보통 주 1~2회씩 <strong>최소 5회~10회 이상</strong> 받는 경우가 많습니다. 1회 단가가 4만 원만 차이 나도 10회면 <strong>40만 원</strong>의 격차가 발생합니다. 얼마케어 상단의 총치료비 계산기를 10회로 맞춰두고 동네 의원들을 비교해 보세요.</p>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">3. 방문 전 전화로 꼭 물어볼 3가지 질문</h2>
        <div class="p-4 rounded-xl bg-blue-50 border border-blue-100 space-y-2 text-blue-950">
          <div><strong>① 시간 확인:</strong> "도수치료 1회 기준 몇 분 진행되나요?"</div>
          <div><strong>② 추가 비용 확인:</strong> "표시된 금액 외에 체외충격파나 주사 등 별도 비급여가 필수로 붙나요?"</div>
          <div><strong>③ 실손보험 서류 확인:</strong> "실손 청구에 필요한 의사 소견서와 진료비 세부내역서 발급이 가능한가요?"</div>
        </div>
        <p>특히 3·4세대 실손보험 가입자는 연간 도수치료 횟수(최대 50회, 10회마다 병적 완화 소견 필요)와 자기부담금 비율(20~30%)이 있으므로 가입 약관을 함께 확인하는 것이 안전합니다.</p>
      </section>
    `,
  },
  {
    slug: 'implant-price-guide',
    tag: '치과·임플란트',
    title: '임플란트 지르코니아·PFM 가격 비교와 추가 비용(뼈이식) 체크법',
    summary: '임플란트는 보철물 재질과 뼈이식·맞춤 지대주 포함 여부에 따라 최종 견적이 크게 달라집니다. 만 65세 건강보험 혜택까지 한눈에 정리했습니다.',
    readMin: '4분 읽기',
    ctaLabel: '전국 치과·종합병원 임플란트 비급여 비교하기',
    ctaHref: '/price/implant',
    body: `
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">1. 임플란트 보철물 재질별 특징과 가격대</h2>
        <p>심평원 비급여 가격표에서 임플란트는 치아 머리 부분(크라운) 재질에 따라 항목이 나뉩니다. 최근에는 심미성과 강도가 모두 뛰어난 <strong>지르코니아(Zirconia)</strong>가 가장 대중적입니다.</p>
        <div class="overflow-x-auto">
          <table class="w-full text-xs sm:text-sm border border-slate-200 rounded-xl overflow-hidden">
            <thead class="bg-slate-100 text-slate-700">
              <tr><th class="p-2.5 text-left">보철 재질</th><th class="p-2.5 text-left">장점</th><th class="p-2.5 text-left">참고 사항</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <tr><td class="p-2.5 font-bold">지르코니아</td><td class="p-2.5">자연 치아와 비슷한 색상, 높은 강도</td><td class="p-2.5">가장 많이 선택하는 표준 옵션</td></tr>
              <tr><td class="p-2.5 font-bold">PFM</td><td class="p-2.5">금속 위에 도자기 코팅, 합리적 가격</td><td class="p-2.5">강한 충격 시 겉면 도자기 파절 가능</td></tr>
              <tr><td class="p-2.5 font-bold">메탈 / 골드</td><td class="p-2.5">내구성·생체친화성 우수(골드)</td><td class="p-2.5">심미성 낮아 주로 안쪽 어금니에 사용</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">2. 저가 이벤트 치과 상담 시 꼭 확인할 추가 비용 4가지</h2>
        <p>심평원 공개가나 홍보 문구는 보통 <strong>'1치당 기본 식립'</strong> 기준입니다. 실제 상담에서는 아래 항목이 별도로 추가되는지 반드시 총액 견적서로 확인하세요.</p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li><strong>뼈이식(골이식) 비용</strong>: 잇몸뼈가 부족한 경우 20만~60만 원 이상 추가될 수 있습니다.</li>
          <li><strong>상악동 거상술</strong>: 위쪽 어금니 부위 뼈 높이가 부족할 때 추가되는 시술입니다.</li>
          <li><strong>맞춤형 지대주(커스텀 어버트먼트)</strong>: 기성품 대신 개인 잇몸에 맞춘 지대주 선택 시 추가 비용이 발생합니다.</li>
          <li><strong>수입 픽스처(오스템·덴티움 vs 스트라우만 등)</strong>: 국산과 스위스·스웨덴 수입 브랜드에 따라 단가 차이가 큽니다.</li>
        </ul>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">3. 만 65세 이상이라면 건강보험 임플란트부터 확인하세요</h2>
        <p>만 65세 이상 건강보험 가입자(치아가 일부 남아있는 부분 무치악)는 <strong>평생 2개까지 본인부담률 30%</strong>로 건강보험 적용 임플란트를 받을 수 있습니다. 부모님 임플란트를 알아보신다면 비급여 비교 전에 급여 대상 해당 여부부터 치과에 확인해 보세요.</p>
      </section>
    `,
  },
  {
    slug: 'mri-cost-guide',
    tag: 'MRI·영상검사',
    title: 'MRI 검사비 병원마다 2배 차이 나는 이유와 건강보험 적용 조건',
    summary: '허리·목·무릎·뇌 MRI 검사비가 30만 원대부터 90만 원대까지 차이 나는 이유와, 급여(건강보험) 혜택을 받을 수 있는 조건을 정리했습니다.',
    readMin: '3분 읽기',
    ctaLabel: '전국 병원 MRI 비급여 최저가 비교하기',
    ctaHref: '/price/mri',
    body: `
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">1. MRI 비용을 결정하는 핵심 3가지</h2>
        <ul class="list-disc pl-5 space-y-1.5">
          <li><strong>장비 해상도 (1.5T vs 3.0T)</strong>: 3.0T(테슬라) 장비는 촬영 시간이 짧고 영상이 더 선명해 미세 병변 판독에 유리하지만 검사비가 10만~20만 원 더 비싼 편입니다.</li>
          <li><strong>조영제 사용 여부</strong>: 혈관이나 종양·염증을 정밀하게 봐야 하는 경우 조영제를 투여하며, 조영제 포함 시 비급여 단가가 올라갑니다.</li>
          <li><strong>병원 규모(종별)</strong>: 대학병원(상급종합병원)은 촬영료와 판독료가 가장 높고, 동네 영상의학과 의원이나 척추·관절 병원은 상대적으로 저렴합니다.</li>
        </ul>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">2. MRI도 건강보험(급여) 적용이 가능한 경우</h2>
        <p>단순 건강검진이나 경미한 통증 확인 목적의 MRI는 비급여지만, 아래와 같이 <strong>의학적 필요성이 인정되는 질환 의심·추적 검사</strong>는 건강보험이 적용되어 본인부담금이 크게 줄어듭니다.</p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li>뇌혈관 질환(뇌졸중·뇌동맥류 등), 뇌종양, 신경학적 이상 증상이 동반된 두통·어지럼증</li>
          <li>암 진단·병기 결정·치료 후 추적 관찰</li>
          <li>척추·관절 질환 중 급여 고시 기준에 해당하는 퇴행성·염증성·외상성 병변</li>
        </ul>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">3. 타 병원 진료 예정이라면 영상 CD·판독지 비용도 체크</h2>
        <p>비교적 저렴한 영상의학과 의원에서 MRI를 찍고 대학병원으로 가져가는 분들도 많습니다. 이 경우 예약 시 <strong>"조영제·판독료 포함 금액인지, 타 병원 제출용 CD 발급비가 별도인지"</strong> 함께 확인하시면 헛걸음을 줄일 수 있습니다.</p>
      </section>
    `,
  },
  {
    slug: 'shingles-vaccine-guide',
    tag: '예방접종',
    title: '대상포진 백신 싱그릭스 vs 스카이조스터 가격·효과·횟수 완벽 비교',
    summary: '1회 접종 생백신과 2회 접종 사백신(싱그릭스)의 실제 총비용 차이와 보건소·지자체 무료 지원 확인 방법까지 알기 쉽게 정리했습니다.',
    readMin: '3분 읽기',
    ctaLabel: '전국 병원 대상포진 비급여 가격 비교하기',
    ctaHref: '/price/shingles',
    body: `
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">1. 싱그릭스 vs 스카이조스터 핵심 비교</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-xs sm:text-sm border border-slate-200 rounded-xl overflow-hidden">
            <thead class="bg-slate-100 text-slate-700">
              <tr><th class="p-2.5 text-left">구분</th><th class="p-2.5 text-left">싱그릭스 (사백신)</th><th class="p-2.5 text-left">스카이조스터·조스타박스 (생백신)</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <tr><td class="p-2.5 font-bold">접종 횟수</td><td class="p-2.5">총 2회 (2개월 간격)</td><td class="p-2.5">총 1회 완료</td></tr>
              <tr><td class="p-2.5 font-bold">예방 효과</td><td class="p-2.5">매우 높음 (장기 지속)</td><td class="p-2.5">중등도 (시간 경과 시 감소)</td></tr>
              <tr><td class="p-2.5 font-bold">총 비용대</td><td class="p-2.5">2회 합산 약 45만~60만 원</td><td class="p-2.5">1회 약 13만~20만 원</td></tr>
              <tr><td class="p-2.5 font-bold">면역저하자</td><td class="p-2.5">접종 가능</td><td class="p-2.5">생백신이라 접종 제한</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">2. 싱그릭스 비교 시 반드시 '2회 총액'으로 확인하세요</h2>
        <p>심평원 비급여 가격은 <strong>1회 접종 단가</strong> 기준입니다. 싱그릭스는 2회 맞아야 접종이 완료되므로, 얼마케어 총치료비 계산기를 <strong>2회 기준</strong>으로 놓고 비교하면 병원별 실제 지출 차이를 한눈에 볼 수 있습니다.</p>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">3. 만 65세 이상 지자체 지원 사업 먼저 확인하기</h2>
        <p>현재 전국 다수의 시·군·구 보건소에서 만 65세 이상 어르신이나 취약계층을 대상으로 대상포진 예방접종 비용을 무료 또는 일부 지원하고 있습니다. 병원에 예약하기 전 거주지 보건소에 올해 예산과 지원 대상 여부를 먼저 확인해 보세요.</p>
      </section>
    `,
  },
  {
    slug: 'ultrasound-insurance-guide',
    tag: '초음파·검진',
    title: '복부·갑상선·심장 초음파, 건강보험(급여) vs 비급여 기준과 절약 팁',
    summary: '똑같은 초음파 검사도 증상과 의사 소견에 따라 건강보험이 적용되거나 비급여로 청구됩니다. 불필요한 비용을 줄이는 핵심 기준을 정리했습니다.',
    readMin: '3분 읽기',
    ctaLabel: '전국 병원 초음파 비급여 가격 비교하기',
    ctaHref: '/price/ultrasound',
    body: `
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">1. 급여(건강보험)와 비급여를 가르는 가장 큰 기준</h2>
        <p>초음파 검사는 <strong>'질환 의심 소견 유무'</strong>에 따라 급여 여부가 갈립니다. 복통·혈액검사 간수치 이상·갑상선 결절 추적·흉통 등 명확한 의학적 소견이 있어 의사가 진단을 위해 처방하는 초음파는 건강보험이 적용되어 부담이 크게 줄어듭니다. 반면 특별한 증상 없이 본인이 원해서 받는 <strong>단순 건강검진 목적</strong>은 비급여로 청구됩니다.</p>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">2. 일반 초음파 vs 정밀(도플러) 초음파 차이</h2>
        <p>같은 복부·심장 초음파라도 혈류를 함께 보는 도플러 검사나 정밀 초음파는 일반 초음파보다 비급여 단가가 1.5~2배가량 높습니다. 비급여로 검진 초음파를 예약할 때는 <strong>일반인지 정밀인지</strong>와 <strong>금식 필요 여부(복부 초음파는 보통 6~8시간 금식)</strong>를 미리 확인하세요.</p>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">3. 동네 내과·영상의학과 의원 활용하기</h2>
        <p>단순 건강검진이나 지방간·결절 여부 확인 목적의 비급여 초음파라면 상급종합병원보다 동네 내과·가정의학과·영상의학과 의원이 대기 시간도 짧고 비용도 훨씬 합리적인 경우가 많습니다.</p>
      </section>
    `,
  },
  {
    slug: 'hospital-nonpayment-checklist',
    tag: '진료비 절약',
    title: '병원 가기 전 비급여 진료비 바가지 막는 5가지 실전 원칙',
    summary: '심평원 공식 공개제도를 활용해 진료비를 수십만 원까지 아끼고, 방문 전후에 꼭 챙겨야 할 5가지 실전 원칙을 정리했습니다.',
    readMin: '3분 읽기',
    ctaLabel: '전국 753개 비급여 항목 바로 비교하기',
    ctaHref: '/',
    body: `
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">원칙 1. 모든 병원은 비급여 가격을 의무 공개합니다</h2>
        <p>의료법에 따라 전국의 의원·치과의원·한의원·병원·종합병원은 주요 비급여 항목 가격을 건강보험심사평가원에 보고하고 원내 및 홈페이지에 고지해야 합니다. 방문 전에 얼마케어에서 지역 평균과 최저가를 10초만 확인해도 터무니없는 고가 청구를 피할 수 있습니다.</p>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">원칙 2. 1회 단가가 아니라 '총치료비'로 계산하세요</h2>
        <p>도수치료·체외충격파·임플란트·1인실 입원처럼 횟수나 개수가 누적되는 진료는 1회 단가 차이가 작아 보여도 총액에서는 수십만 원 차이가 납니다.</p>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">원칙 3. 진단서·소견서 등 제증명 수수료는 상한액이 있습니다</h2>
        <p>일반 진단서(상한 2만 원), 상해진단서, 입퇴원 확인서(상한 3천 원) 등 의료 제증명 수수료는 보건복지부가 상한 금액을 정해 두고 있습니다. 같은 서류를 여러 통 뗄 때는 사본 추가 발급이 더 저렴합니다.</p>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">원칙 4. 1인실 상급병실료는 실손보험 1일 한도를 먼저 확인하세요</h2>
        <p>입원 시 1인실·특실 차액은 실손보험 세대별로 1일 최대 10만 원(차액의 50%) 등 보상 한도가 정해져 있어, 병실료가 높은 병원일수록 본인 부담이 커집니다.</p>
      </section>
      <section class="space-y-2.5">
        <h2 class="text-lg font-extrabold text-slate-900">원칙 5. 수납 후 '진료비 세부내역서'를 꼭 챙기세요</h2>
        <p>일반 영수증에는 급여·비급여 총액만 적혀 있지만, <strong>진료비 세부내역서</strong>를 요청하면 어떤 항목에 얼마가 청구되었는지 항목별로 확인할 수 있어 실손보험 청구와 과다 청구 확인에 큰 도움이 됩니다.</p>
      </section>
    `,
  },
];

function renderGuidesIndexPage() {
  const title = '진료비 절약 실전 가이드 · 얼마케어';
  const desc = '도수치료, 임플란트, MRI, 대상포진 백신, 초음파 등 비급여 진료비를 아끼는 실전 체크리스트와 건강보험 적용 기준을 알기 쉽게 정리했습니다.';
  const cardsHtml = GUIDE_ARTICLES.map((g) => `
    <a href="/guides/${g.slug}" class="block bg-white hover:border-blue-400 hover:shadow-md rounded-2xl p-5 border border-slate-200 shadow-sm transition space-y-2">
      <div class="flex items-center justify-between gap-2 text-xs">
        <span class="font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">${escapeHtml(g.tag)}</span>
        <span class="text-slate-400 font-semibold">${escapeHtml(g.readMin)}</span>
      </div>
      <h2 class="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">${escapeHtml(g.title)}</h2>
      <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">${escapeHtml(g.summary)}</p>
      <div class="text-xs font-bold text-blue-600 pt-1">자세히 읽기 ›</div>
    </a>
  `).join('');

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  <meta property="og:url" content="https://ulmacare.com/guides" />
  <link rel="canonical" href="https://ulmacare.com/guides" />
  <meta name="robots" content="index, follow" />
  <meta name="theme-color" content="#1D4ED8" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script src="https://cdn.tailwindcss.com/3.4.17"></script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap');
    body { font-family: 'Noto Sans KR', -apple-system, BlinkMacSystemFont, sans-serif; background: #E9EEF3; color: #1E293B; }
    /* v6.1 Eye-Comfort Soft Paper Tone (reduces OLED/LCD glare while preserving clarity) */
    body .bg-white { background-color: #F7F9FB !important; }
    body .bg-slate-50 { background-color: #EFF3F7 !important; }
    body .border-slate-200, body .border-slate-200\\/90 { border-color: #D8E0EA !important; }
    body .text-slate-900 { color: #1E293B !important; }
    body .bg-blue-600 { background-color: #2558B8 !important; }
    body .hover\\:bg-blue-700:hover { background-color: #1E499C !important; }
    body .bg-blue-50, body .bg-blue-50\\/90, body .bg-blue-50\\/80 { background-color: #EAF0F8 !important; }
    body .bg-emerald-50 { background-color: #EBF6F1 !important; }
    body .bg-amber-50 { background-color: #FAF4E6 !important; }
    body .bg-orange-100 { background-color: #FCEAD8 !important; }
  </style>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6008701476772396" crossorigin="anonymous"></script>
</head>
<body class="min-h-screen flex flex-col">
  <header class="sticky top-0 z-30 bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-800 border-b border-sky-300/30 shadow-md">
    <div class="max-w-4xl mx-auto px-4 h-[64px] flex items-center justify-between gap-2">
      <a href="/" class="flex items-center gap-2.5 text-white">
        <span class="font-extrabold text-xl tracking-tight">얼마케어</span>
        <span class="text-xs font-bold px-2 py-0.5 rounded-md bg-white/15 text-sky-100 border border-white/25">절약 가이드</span>
      </a>
      <a href="/" class="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-bold transition">← 진료비 비교로</a>
    </div>
  </header>
  <main class="max-w-4xl w-full mx-auto px-4 py-7 flex-1 space-y-5">
    <div class="space-y-1.5">
      <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900">진료비 아끼는 실전 가이드</h1>
      <p class="text-sm sm:text-base text-slate-600">병원 가기 전 3분만 읽어두면 수십만 원의 비급여 지출을 줄일 수 있는 핵심 체크리스트입니다.</p>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">${cardsHtml}</div>
  </main>
  <footer class="max-w-4xl w-full mx-auto px-4 pb-10">
    <div class="bg-slate-100 rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
      <div class="flex flex-wrap gap-3 font-semibold">
        <a href="/about" class="hover:text-blue-700">서비스 소개</a>
        <a href="/privacy" class="hover:text-blue-700">개인정보처리방침</a>
        <a href="/terms" class="hover:text-blue-700">이용약관·면책</a>
        <a href="/contact" class="hover:text-blue-700">문의·제휴</a>
      </div>
      <div>© 얼마케어 (ulmacare.com) · ${CONTACT_EMAIL}</div>
    </div>
  </footer>
</body>
</html>`;
}

function renderGuideArticlePage(slug) {
  const g = GUIDE_ARTICLES.find((a) => a.slug === slug);
  if (!g) return null;
  const canonicalUrl = `https://ulmacare.com/guides/${g.slug}`;
  const fullTitle = `${g.title} · 얼마케어`;
  const jsonLd = JSON.stringify([
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: g.title,
      description: g.summary,
      author: { '@type': 'Organization', name: '얼마케어 (ulmacare.com)' },
      publisher: { '@type': 'Organization', name: '얼마케어' },
      datePublished: '2026-12-11',
      dateModified: '2026-12-11',
      mainEntityOfPage: canonicalUrl,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '얼마케어 홈', item: 'https://ulmacare.com/' },
        { '@type': 'ListItem', position: 2, name: '진료비 절약 가이드', item: 'https://ulmacare.com/guides' },
        { '@type': 'ListItem', position: 3, name: g.title, item: canonicalUrl },
      ],
    },
  ]).replace(/</g, '\\u003c');

  const relatedHtml = GUIDE_ARTICLES.filter((x) => x.slug !== g.slug).slice(0, 3).map((r) => `
    <a href="/guides/${r.slug}" class="block p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200 transition">
      <div class="text-xs font-bold text-blue-700">${escapeHtml(r.tag)}</div>
      <div class="text-sm font-extrabold text-slate-900 mt-0.5 leading-snug">${escapeHtml(r.title)}</div>
    </a>
  `).join('');

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(g.summary)}" />
  <meta property="og:title" content="${escapeHtml(fullTitle)}" />
  <meta property="og:description" content="${escapeHtml(g.summary)}" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:type" content="article" />
  <link rel="canonical" href="${canonicalUrl}" />
  <meta name="robots" content="index, follow" />
  <meta name="theme-color" content="#1D4ED8" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script type="application/ld+json">${jsonLd}</script>
  <script src="https://cdn.tailwindcss.com/3.4.17"></script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap');
    body { font-family: 'Noto Sans KR', -apple-system, BlinkMacSystemFont, sans-serif; background: #E9EEF3; color: #1E293B; }
    /* v6.1 Eye-Comfort Soft Paper Tone (reduces OLED/LCD glare while preserving clarity) */
    body .bg-white { background-color: #F7F9FB !important; }
    body .bg-slate-50 { background-color: #EFF3F7 !important; }
    body .border-slate-200, body .border-slate-200\\/90 { border-color: #D8E0EA !important; }
    body .text-slate-900 { color: #1E293B !important; }
    body .bg-blue-600 { background-color: #2558B8 !important; }
    body .hover\\:bg-blue-700:hover { background-color: #1E499C !important; }
    body .bg-blue-50, body .bg-blue-50\\/90, body .bg-blue-50\\/80 { background-color: #EAF0F8 !important; }
    body .bg-emerald-50 { background-color: #EBF6F1 !important; }
    body .bg-amber-50 { background-color: #FAF4E6 !important; }
    body .bg-orange-100 { background-color: #FCEAD8 !important; }
  </style>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6008701476772396" crossorigin="anonymous"></script>
</head>
<body class="min-h-screen flex flex-col">
  <header class="sticky top-0 z-30 bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-800 border-b border-sky-300/30 shadow-md">
    <div class="max-w-3xl mx-auto px-4 h-[64px] flex items-center justify-between gap-2">
      <a href="/" class="flex items-center gap-2.5 text-white">
        <span class="font-extrabold text-xl tracking-tight">얼마케어</span>
        <span class="text-xs font-bold px-2 py-0.5 rounded-md bg-white/15 text-sky-100 border border-white/25">절약 가이드</span>
      </a>
      <a href="/guides" class="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-bold transition">전체 가이드</a>
    </div>
  </header>
  <main class="max-w-3xl w-full mx-auto px-4 py-7 flex-1 space-y-5">
    <article class="bg-white rounded-2xl p-5 sm:p-8 shadow-sm border border-slate-200 space-y-6 text-sm sm:text-base text-slate-700 leading-relaxed">
      <div class="border-b border-slate-200 pb-4 space-y-2">
        <div class="flex items-center gap-2 text-xs">
          <a href="/guides" class="font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">${escapeHtml(g.tag)}</a>
          <span class="text-slate-400 font-semibold">${escapeHtml(g.readMin)} · 2026년 12월 기준</span>
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">${escapeHtml(g.title)}</h1>
        <p class="text-sm sm:text-base text-slate-600">${escapeHtml(g.summary)}</p>
      </div>
      ${g.body}
      <div class="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-2xl border border-blue-100">
        <div>
          <div class="text-sm font-extrabold text-blue-950">지금 바로 전국 병원 <strong class="text-orange-700 font-extrabold">비급여</strong> 시세를 확인해 보세요</div>
          <div class="text-xs text-slate-600 mt-0.5">심평원 공식 데이터 · 로그인 없이 10초 비교</div>
        </div>
        <a href="${g.ctaHref}" class="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold shrink-0 transition">${escapeHtml(g.ctaLabel)} →</a>
      </div>
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
        <div class="text-xs sm:text-sm font-bold text-slate-700">가족·지인에게 이 진료비 가이드 알려주기</div>
        <button id="guideCopyLinkBtn" type="button"
          class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-300 hover:border-blue-300 text-slate-800 hover:text-blue-700 text-xs sm:text-sm font-extrabold shrink-0 transition">
          🔗 링크 복사
        </button>
      </div>
      <script>
        (function(){
          var btn = document.getElementById('guideCopyLinkBtn');
          if (!btn) return;
          btn.addEventListener('click', function(){
            var txt = '[얼마케어 가이드] ' + ${JSON.stringify(g.title)} + '\\n👉 https://ulmacare.com/guides/${g.slug}';
            function done(){
              btn.textContent = '복사됨 ✓';
              btn.classList.add('bg-blue-600','text-white','border-blue-600');
              btn.classList.remove('bg-white','text-slate-800');
              setTimeout(function(){
                btn.textContent = '🔗 링크 복사';
                btn.classList.remove('bg-blue-600','text-white','border-blue-600');
                btn.classList.add('bg-white','text-slate-800');
              }, 2000);
            }
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(txt).then(done).catch(fallback);
            } else { fallback(); }
            function fallback(){
              var ta = document.createElement('textarea');
              ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
              document.body.appendChild(ta); ta.select();
              try { document.execCommand('copy'); done(); } catch(e){}
              document.body.removeChild(ta);
            }
          });
        })();
      </script>
    </article>

    <section class="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
      <h2 class="text-base font-extrabold text-slate-900">함께 읽으면 좋은 진료비 가이드</h2>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">${relatedHtml}</div>
    </section>
  </main>
  <footer class="max-w-3xl w-full mx-auto px-4 pb-10">
    <div class="bg-slate-100 rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
      <div class="flex flex-wrap gap-3 font-semibold">
        <a href="/about" class="hover:text-blue-700">서비스 소개</a>
        <a href="/privacy" class="hover:text-blue-700">개인정보처리방침</a>
        <a href="/terms" class="hover:text-blue-700">이용약관·면책</a>
        <a href="/contact" class="hover:text-blue-700">문의·제휴</a>
      </div>
      <div>© 얼마케어 (ulmacare.com) · ${CONTACT_EMAIL}</div>
    </div>
  </footer>
</body>
</html>`;
}

function renderStaticPage(pageKey) {
  const pages = {
    about: {
      title: '서비스 소개 및 데이터 출처 · 얼마케어',
      desc: '얼마케어는 건강보험심사평가원 공식 비급여 진료비 공개 데이터를 기반으로 전국 17개 시·도 753개 항목의 병원별 가격을 병원 광고·순위 협찬 없이 중립적으로 비교합니다.',
      h1: '서비스 소개 및 데이터 출처',
      updated: '2026년 12월 기준',
      body: `
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">1. 얼마케어는 어떤 서비스인가요?</h2>
          <p><strong>얼마케어(ulmacare.com)</strong>는 같은 치료·검사인데도 병원마다 수십만 원까지 차이가 나는 <strong class="text-orange-700 font-extrabold">비급여</strong> 진료비를 누구나 10초 만에 비교할 수 있도록 만든 <strong>무료·비로그인 병원 <strong class="text-orange-700 font-extrabold">비급여</strong> 진료비 판독기</strong>입니다.</p>
          <p>도수치료, MRI, 임플란트, 대상포진·독감 예방접종, 초음파 등 자주 찾는 6대 항목부터 전국 753개 <strong class="text-orange-700 font-extrabold">비급여</strong> 항목 전체와 병원별 가격표까지 의학 용어를 몰라도 쉽게 찾을 수 있습니다.</p>
        </section>
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">2. 병원 광고·순위 협찬 없는 중립 가격 비교 및 제공 범위</h2>
          <p>얼마케어는 특정 병원으로부터 광고비·협찬·순위 노출 비용을 일절 받지 않습니다. (단, 무료 서비스 유지 및 운영비 충당을 위해 사이트 일부 영역에 일반 배너·제휴 광고가 게재될 수 있으며, 이는 병원 가격 순위에 어떠한 영향도 미치지 않습니다.) 모든 가격 정보는 <strong>건강보험심사평가원(심평원) <strong class="text-orange-700 font-extrabold">비급여</strong> 진료비 공개 공공데이터(공공저작물 제1유형)</strong>를 기반으로 하며, <strong>전국 상급종합병원·종합병원·병원·치과병원·한방병원·요양병원(병원급 이상)</strong>의 공식 신고 가격을 제공합니다.</p>
          <p class="text-xs sm:text-sm text-slate-600">※ 동네 1차 의원(의원·치과의원·한의원)은 현재 심평원 공공 API 개방 범위에서 제외되어 있으며(건강보험심사평가원 공식 누리집에서 별도 조회 가능), 향후 정부 API가 의원급까지 확대되면 즉시 반영할 예정입니다.</p>
        </section>
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">3. 주요 기능</h2>
          <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>전국 17개 시·도 및 시·군·구별 병원급 최저가 비교</strong>: 상급종합·종합·전문·치과·한방병원 <strong class="text-orange-700 font-extrabold">비급여</strong> 가격을 한눈에 비교</li>
            <li><strong>횟수·개수별 총치료비 자동 계산기</strong>: 도수치료 10회, 임플란트 2개 등 실제 총 지출액과 절약액 계산</li>
            <li><strong>병원명 직접 가격표 조회</strong>: 방문 예정인 특정 병원의 비급여 전체 가격표를 즉시 확인</li>
            <li><strong>로그인 없는 PWA 홈 화면 앱</strong>: 앱스토어 설치나 회원가입 없이 스마트폰 홈 화면에 추가해 바로 실행</li>
          </ul>
        </section>
        <section class="p-4 rounded-xl bg-blue-50 border border-blue-100 text-blue-950">
          <strong>데이터 출처:</strong> 건강보험심사평가원(HIRA) 비급여진료비정보서비스 OpenAPI · 공공데이터포털(data.go.kr)
        </section>
      `,
    },
    privacy: {
      title: '개인정보처리방침 · 얼마케어',
      desc: '얼마케어(ulmacare.com)의 개인정보처리방침입니다. 회원가입 없이 이용 가능하며 이용자의 개인 식별 정보를 수집하지 않습니다.',
      h1: '개인정보처리방침',
      updated: '시행일: 2026년 12월 11일',
      body: `
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">1. 개인정보 수집 및 이용 안내</h2>
          <p><strong>얼마케어(ulmacare.com)</strong>는 별도의 회원가입, 로그인, 본인인증 절차를 요구하지 않으며, 이름·전화번호·주민등록번호·의료기록 등 이용자를 직접 식별할 수 있는 개인정보를 수집하거나 저장하지 않습니다.</p>
          <p>다만 이메일(<strong>${CONTACT_EMAIL}</strong>)을 통해 문의·가격 정정 요청·제휴 제안을 보내주시는 경우, 해당 문의 회신 목적에 한하여 발신 이메일 주소와 문의 내용을 확인하며 목적 달성 후 지체 없이 파기합니다.</p>
        </section>
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">2. 자동 수집 항목 및 브라우저 저장소</h2>
          <p>서비스 안정성 확보와 사용자 편의(예: 홈 화면 앱 설치 배너 닫기 상태 기억)를 위해 브라우저의 <code>localStorage</code> 및 최소한의 접속 로그(방문 시각, 브라우저 종류 등 비식별 기술 정보)가 처리될 수 있습니다.</p>
        </section>
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">3. 제3자 광고(Google AdSense) 및 쿠키 안내</h2>
          <p>얼마케어는 무료 서비스 운영을 위해 Google AdSense 등 제3자 광고 및 제휴 서비스를 게재할 수 있습니다. Google을 포함한 제3자 광고 사업자는 이용자의 이전 웹사이트 방문 기록을 기반으로 맞춤형 광고를 제공하기 위해 쿠키(Cookie)를 사용할 수 있습니다.</p>
          <p>이용자는 <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline font-semibold">Google 광고 설정</a> 또는 브라우저 쿠키 설정을 통해 언제든지 맞춤형 광고 사용을 거부하거나 쿠키 저장을 차단할 수 있습니다.</p>
        </section>
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">4. 개인정보 보호 문의처</h2>
          <p>개인정보 처리와 관련한 문의나 요청 사항은 아래 공식 이메일로 연락해 주시면 신속히 답변드리겠습니다.</p>
          <p class="font-bold text-slate-900">이메일: <a href="mailto:${CONTACT_EMAIL}" class="text-blue-600 underline">${CONTACT_EMAIL}</a></p>
        </section>
      `,
    },
    terms: {
      title: '이용약관 및 면책조항 · 얼마케어',
      desc: '얼마케어(ulmacare.com) 이용약관 및 비급여 진료비 정보 면책조항 안내입니다.',
      h1: '이용약관 및 면책조항',
      updated: '시행일: 2026년 12월 11일',
      body: `
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">1. 서비스의 목적</h2>
          <p>얼마케어(ulmacare.com)는 건강보험심사평가원이 공개한 비급여 진료비 공공데이터를 이용자가 알기 쉽게 조회·비교할 수 있도록 돕는 정보 제공 서비스입니다.</p>
        </section>
        <section class="space-y-2.5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
          <h2 class="text-lg font-extrabold text-amber-950">2. 진료비 정보 및 의료 행위 면책조항 (필독)</h2>
          <ul class="list-disc pl-5 space-y-1.5">
            <li>본 사이트에 표시되는 모든 금액은 <strong>건강보험심사평가원 비급여 진료비 공개 자료</strong>를 기준으로 합니다.</li>
            <li><strong>심평원 신고 시점과 실제 병원의 현재 청구액은 다를 수 있으며</strong>, 환자의 상태·진료 부위·사용 장비·추가 재료대·검사 및 마취 여부에 따라 최종 비용이 크게 달라질 수 있습니다.</li>
            <li>정확한 최종 진료비와 건강보험(급여) 적용 가능 여부는 <strong>반드시 방문 전 해당 의료기관에 직접 확인</strong>하시기 바랍니다.</li>
            <li>얼마케어가 제공하는 설명과 팁은 일반적인 참고 정보이며, 의학적 진단·처방·진료 권유 또는 특정 병원에 대한 보증을 의미하지 않습니다.</li>
          </ul>
        </section>
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">3. 정보 정정 및 삭제 요청</h2>
          <p>의료기관 관계자는 심평원 최신 신고 내역과 사이트 표시 내용이 다를 경우 <strong>${CONTACT_EMAIL}</strong>으로 병원명과 해당 항목을 알려주시면 확인 후 신속히 최신 공공데이터로 재반영하겠습니다.</p>
        </section>
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">4. 저작권 및 서비스 변경</h2>
          <p>공공데이터의 저작권은 건강보험심사평가원(공공저작물 제1유형)에 있으며, 얼마케어의 UI·계산기·편집 구성에 대한 권리는 얼마케어에 있습니다. 본 서비스는 사전 공지 없이 기능을 개선하거나 변경할 수 있습니다.</p>
        </section>
      `,
    },
    contact: {
      title: '문의 및 제휴 안내 · 얼마케어',
      desc: '얼마케어(ulmacare.com) 서비스 문의, 병원 비급여 가격 정보 정정 요청, 제휴 문의 안내 페이지입니다.',
      h1: '문의 및 제휴 안내',
      updated: '공식 운영 채널',
      body: `
        <section class="p-5 rounded-2xl bg-blue-50 border border-blue-200 space-y-3">
          <div class="text-sm font-bold text-blue-700">공식 이메일 문의</div>
          <div class="text-xl sm:text-2xl font-extrabold text-slate-900 break-all">${CONTACT_EMAIL}</div>
          <p class="text-sm text-slate-700">평일 기준 보통 1~2영업일 이내에 답변드립니다.</p>
          <div class="flex flex-wrap gap-2 pt-1">
            <a href="mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('[얼마케어 문의] ')}"
              class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition">
              이메일 보내기
            </a>
            <button type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText('${CONTACT_EMAIL}').then(()=>alert('이메일 주소가 복사되었어요: ${CONTACT_EMAIL}'))"
              class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-bold transition">
              이메일 주소 복사
            </button>
          </div>
        </section>
        <section class="space-y-2.5">
          <h2 class="text-lg font-extrabold text-slate-900">이런 내용을 편하게 보내주세요</h2>
          <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>이용자 의견·오류 제보</strong>: 검색이 잘 안 되는 증상·진료명, 화면 오류, 추가되었으면 하는 기능</li>
            <li><strong>의료기관 가격 정보 최신화 요청</strong>: 심평원에 최근 변경 신고한 비급여 가격이 아직 반영되지 않은 경우 (병원명·지역·항목명 기재)</li>
            <li><strong>비즈니스·콘텐츠 제휴</strong>: 건강검진, 실손·치아보험 비교, 의료·건강 정보 콘텐츠 협업 문의</li>
          </ul>
        </section>
      `,
    },
  };
  const p = pages[pageKey];
  if (!p) return null;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(p.title)}</title>
  <meta name="description" content="${escapeHtml(p.desc)}" />
  <link rel="canonical" href="https://ulmacare.com/${escapeHtml(pageKey)}" />
  <meta property="og:url" content="https://ulmacare.com/${escapeHtml(pageKey)}" />
  <meta property="og:title" content="${escapeHtml(p.title)}" />
  <meta property="og:description" content="${escapeHtml(p.desc)}" />
  <meta name="theme-color" content="#1D4ED8" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script src="https://cdn.tailwindcss.com/3.4.17"></script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap');
    body { font-family: 'Noto Sans KR', -apple-system, BlinkMacSystemFont, sans-serif; background: #E9EEF3; color: #1E293B; }
    /* v6.1 Eye-Comfort Soft Paper Tone (reduces OLED/LCD glare while preserving clarity) */
    body .bg-white { background-color: #F7F9FB !important; }
    body .bg-slate-50 { background-color: #EFF3F7 !important; }
    body .border-slate-200, body .border-slate-200\\/90 { border-color: #D8E0EA !important; }
    body .text-slate-900 { color: #1E293B !important; }
    body .bg-blue-600 { background-color: #2558B8 !important; }
    body .hover\\:bg-blue-700:hover { background-color: #1E499C !important; }
    body .bg-blue-50, body .bg-blue-50\\/90, body .bg-blue-50\\/80 { background-color: #EAF0F8 !important; }
    body .bg-emerald-50 { background-color: #EBF6F1 !important; }
    body .bg-amber-50 { background-color: #FAF4E6 !important; }
    body .bg-orange-100 { background-color: #FCEAD8 !important; }
  </style>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6008701476772396" crossorigin="anonymous"></script>
</head>
<body class="min-h-screen flex flex-col">
  <header class="sticky top-0 z-30 bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-800 border-b border-sky-300/30 shadow-md">
    <div class="max-w-3xl mx-auto px-4 h-[64px] flex items-center justify-between gap-2">
      <a href="/" class="flex items-center gap-2.5 text-white">
        <span class="font-extrabold text-xl tracking-tight">얼마케어</span>
        <span class="text-xs font-bold px-2 py-0.5 rounded-md bg-white/15 text-sky-100 border border-white/25">ulmacare.com</span>
      </a>
      <a href="/" class="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-bold transition">
        ← 진료비 비교로
      </a>
    </div>
  </header>
  <main class="max-w-3xl w-full mx-auto px-4 py-7 flex-1">
    <article class="bg-white rounded-2xl p-5 sm:p-8 shadow-sm border border-slate-200 space-y-6 text-sm sm:text-base text-slate-700 leading-relaxed">
      <div class="border-b border-slate-200 pb-4">
        <span class="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full">${escapeHtml(p.updated)}</span>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2.5">${escapeHtml(p.h1)}</h1>
      </div>
      ${p.body}
    </article>
  </main>
  <footer class="max-w-3xl w-full mx-auto px-4 pb-10">
    <div class="bg-slate-100 rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
      <div class="flex flex-wrap gap-3 font-semibold">
        <a href="/about" class="hover:text-blue-700">서비스 소개</a>
        <a href="/privacy" class="hover:text-blue-700">개인정보처리방침</a>
        <a href="/terms" class="hover:text-blue-700">이용약관 및 면책</a>
        <a href="/contact" class="hover:text-blue-700">문의·제휴</a>
      </div>
      <div>© 얼마케어 (ulmacare.com) · ${CONTACT_EMAIL}</div>
    </div>
  </footer>
</body>
</html>`;
}


const SEO_FAQS = {
  dosu: [
    { q: '도수치료 1회 비용이 병원마다 왜 이렇게 많이 다른가요?', a: '도수치료는 비급여 항목으로 병원마다 1회 치료 시간(30분~60분), 치료사 경력, 체외충격파·운동치료 병행 여부에 따라 가격이 크게 달라집니다.' },
    { q: '도수치료는 실손보험(실비) 청구가 가능한가요?', a: '가입하신 실손보험 세대(1~4세대)와 연간 횟수·금액 한도, 그리고 의사의 치료 목적 소견서 여부에 따라 보상 범위가 다르니 약관을 먼저 확인하세요.' },
    { q: '도수치료 총치료비를 아끼는 가장 좋은 방법은?', a: '보통 5~10회 이상 반복 치료를 받으므로 1회 단가만 보지 말고 총치료비 계산기로 10회 총액을 비교한 뒤, 방문 전 1회 기준 시간과 추가 비용 여부를 확인하는 것이 좋습니다.' },
  ],
  mri: [
    { q: 'MRI 검사 비용이 병원마다 2배 이상 차이 나는 이유는?', a: '장비 해상도(1.5T vs 3.0T), 조영제 투여 여부, 대학병원·종합병원·의원 등 의료기관 종별 기준에 따라 비급여 MRI 가격 차이가 큽니다.' },
    { q: 'MRI도 건강보험(급여)이 적용되는 경우가 있나요?', a: '뇌혈관 질환, 척추 질환, 암 등 보건복지부 급여 인정 기준에 해당하는 의심 소견이나 추적 검사인 경우 건강보험이 적용될 수 있으니 담당 의사와 상담하세요.' },
    { q: '검사 전 병원에 꼭 물어봐야 할 사항은 무엇인가요?', a: '표시된 금액에 조영제 비용과 판독료·CD 발급비가 포함되는지, 3.0T 장비인지 미리 확인하시면 예상치 못한 추가 비용을 줄일 수 있습니다.' },
  ],
  implant: [
    { q: '임플란트 보철물(지르코니아·PFM·골드) 중 무엇이 가장 많이 쓰이나요?', a: '최근에는 자연 치아와 색상이 비슷하고 강도가 높은 지르코니아 보철물이 가장 대중적이며, 어금니 부위나 예산에 따라 PFM·메탈·골드를 선택하기도 합니다.' },
    { q: '만 65세 이상 임플란트 건강보험 혜택은 어떻게 되나요?', a: '만 65세 이상 건강보험 가입자는 평생 2개까지(부분 무치악 기준) 본인부담률 30% 수준으로 건강보험 적용 임플란트 시술을 받을 수 있습니다.' },
    { q: '임플란트 견적 비교 시 추가 비용은 어떤 것이 있나요?', a: '심평원 공개 가격은 1치당 기본 시술 기준이며, 뼈이식(골이식), 상악동 거상술, 맞춤 지대주, 수면 마취 비용은 별도인 경우가 많아 상담 시 총액을 확인해야 합니다.' },
  ],
  shingles: [
    { q: '대상포진 백신 싱그릭스와 스카이조스터의 차이는 무엇인가요?', a: '스카이조스터·조스타박스는 1회 접종하는 생백신이고, 싱그릭스는 2개월 간격으로 총 2회 접종하는 유전자재조합 사백신으로 예방 효과와 지속 기간이 높지만 총 비용도 더 높습니다.' },
    { q: '대상포진 예방접종은 무료나 지자체 지원을 받을 수 있나요?', a: '일부 지자체에서는 만 65세 이상 어르신이나 기초생활수급자 등을 대상으로 대상포진 예방접종 비용을 지원하므로 거주지 보건소에 먼저 문의해 보세요.' },
    { q: '싱그릭스 2회 접종 총비용은 어떻게 비교하나요?', a: '얼마케어 총치료비 계산기를 2회 기준으로 맞추면 1회 단가가 아니라 2회 총 접종 비용과 병원별 절약액을 바로 비교할 수 있습니다.' },
  ],
  flu: [
    { q: '독감 예방접종 3가·4가 백신과 국산·수입산 차이는?', a: '예방 범위와 제조사(SK바이오사이언스 스카이셀플루, GC녹십자 지씨플루, 사노피 박씨그리프 등)에 따라 병원별 접종가가 1만~2만 원가량 차이 날 수 있습니다.' },
    { q: '독감 무료접종 대상자는 누구인가요?', a: '생후 6개월~13세 어린이, 임신부, 만 65세 이상 어르신은 매년 가을 국가예방접종 지정 의료기관에서 무료로 독감 백신을 맞을 수 있습니다.' },
    { q: '가족이 함께 맞을 때 비용을 아끼는 팁은?', a: '총치료비 계산기에서 가족 인원수(예: 3~4명)로 조절하면 지역 내 가장 합리적인 병원급 의료기관을 쉽게 비교할 수 있습니다.' },
  ],
  ultrasound: [
    { q: '초음파 검사는 언제 건강보험(급여)이 적용되나요?', a: '복부·갑상선·심장·유방 등에 질환이 의심되어 의사의 의학적 판단하에 시행하는 초음파는 건강보험이 적용될 수 있으며, 단순 건강검진 목적은 비급여로 청구됩니다.' },
    { q: '병원마다 초음파 검사비가 다른 이유는 무엇인가요?', a: '의료기관 종별(의원·병원·종합병원·상급종합병원), 정밀·일반 검사 구분, 도플러 추가 여부에 따라 비급여 가격이 달라집니다.' },
    { q: '비급여 초음파 검사 전 확인하면 좋은 점은?', a: '금식 등 사전 준비 사항과 함께 일반 초음파인지 정밀(도플러 포함) 초음파인지 확인하시면 정확한 비용을 미리 알 수 있습니다.' },
  ],
};

function fmtManWon(n) {
  const val = Math.round(Number(n) || 0);
  if (val <= 0) return '-';
  if (val >= 10000) {
    const man = Math.round(val / 1000) / 10;
    return (Number.isInteger(man) ? man.toLocaleString('ko-KR') : man.toLocaleString('ko-KR', { maximumFractionDigits: 1 })) + '만원';
  }
  return val.toLocaleString('ko-KR') + '원';
}

function buildSeoLandingBundle({ tab, sidoObj, sgguNm, hospitals, sidoAvg, siblingDistricts, canonicalUrl }) {
  const year = 2026;
  const amts = (hospitals || []).map((h) => Number(h.cur_amt)).filter((n) => n > 0).sort((a, b) => a - b);
  const count = amts.length;
  const minP = count ? amts[0] : 0;
  const maxP = count ? amts[count - 1] : 0;
  const avgP = count ? Math.round(amts.reduce((a, b) => a + b, 0) / count) : 0;

  const regionLabel = sgguNm ? `${sidoObj.nm} ${sgguNm}` : (sidoObj ? sidoObj.nm : '전국');
  const itemLabel = tab.label;
  const shouldIndex = count >= 3;
  const robotsMeta = shouldIndex ? 'index, follow' : 'noindex, follow';

  const seoTitle = count > 0
    ? `${regionLabel} ${itemLabel} 가격 비교 (${year}) | 최저 ${fmtManWon(minP)} · 평균 ${fmtManWon(avgP)} - 얼마케어`
    : `${regionLabel} ${itemLabel} 비급여 가격 비교 (${year}) - 얼마케어`;

  const saveTot = count > 0 ? Math.max(0, (avgP - minP) * (tab.defaultQty || 1)) : 0;
  const seoDesc = count > 0
    ? `심평원 공식 데이터로 ${regionLabel} ${itemLabel} 병원 ${count}곳의 가격을 비교하세요. 최저 ${fmtManWon(minP)}, 평균 ${fmtManWon(avgP)}, ${tab.defaultQty}${tab.unit} 기준 최대 ${fmtManWon(saveTot)} 절약액까지 로그인 없이 10초 확인.`
    : `심평원 공식 데이터로 ${regionLabel} ${itemLabel} 병원별 비급여 진료비와 총치료비를 로그인 없이 10초 만에 비교하세요.`;

  // BreadcrumbList JSON-LD
  const crumbs = [
    { '@type': 'ListItem', position: 1, name: '얼마케어 홈', item: 'https://ulmacare.com/' },
    { '@type': 'ListItem', position: 2, name: `${itemLabel} 전국 시세`, item: `https://ulmacare.com/price/${tab.slug}` },
  ];
  if (sidoObj) {
    crumbs.push({ '@type': 'ListItem', position: 3, name: `${sidoObj.nm} ${itemLabel}`, item: `https://ulmacare.com/price/${tab.slug}/${sidoObj.slug}` });
  }
  if (sidoObj && sgguNm) {
    crumbs.push({ '@type': 'ListItem', position: 4, name: `${sidoObj.nm} ${sgguNm} ${itemLabel}`, item: canonicalUrl });
  }

  const faqs = SEO_FAQS[tab.slug] || [];
  const jsonLdList = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs },
  ];
  if (faqs.length) {
    jsonLdList.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }
  const seoJsonLd = `<script type="application/ld+json">${JSON.stringify(jsonLdList).replace(/</g, '\\u003c')}</script>`;

  // Unique regional summary paragraph + bot-visible top hospital summary + internal district links + FAQ HTML
  let compareClause = '';
  if (sgguNm && sidoAvg > 0 && avgP > 0) {
    const diff = Math.round(((avgP - sidoAvg) / sidoAvg) * 100);
    if (diff < 0) compareClause = ` ${sidoObj.nm} 전체 평균(${sidoAvg.toLocaleString('ko-KR')}원)보다 약 <strong>${Math.abs(diff)}% 저렴</strong>한 편입니다.`;
    else if (diff > 0) compareClause = ` ${sidoObj.nm} 전체 평균(${sidoAvg.toLocaleString('ko-KR')}원)보다 약 <strong>${diff}% 높은</strong> 편입니다.`;
    else compareClause = ` ${sidoObj.nm} 전체 평균(${sidoAvg.toLocaleString('ko-KR')}원)과 비슷한 수준입니다.`;
  }

  const summaryPara = count > 0
    ? `건강보험심사평가원 공식 비급여 공개 자료 기준, <strong>${escapeHtml(regionLabel)} ${escapeHtml(itemLabel)}</strong> 등록 병원은 총 <strong>${count}곳</strong>이며 1${tab.unit} 평균 가격은 <strong>${avgP.toLocaleString('ko-KR')}원</strong>(최저 ${minP.toLocaleString('ko-KR')}원 ~ 최고 ${maxP.toLocaleString('ko-KR')}원)입니다.${compareClause} ${tab.defaultQty}${tab.unit} 기준 최저가 병원을 선택하면 지역 평균 대비 최대 <strong>${saveTot.toLocaleString('ko-KR')}원</strong>을 아낄 수 있습니다.`
    : `건강보험심사평가원 공식 데이터를 기반으로 ${escapeHtml(regionLabel)} 지역의 ${escapeHtml(itemLabel)} 비급여 진료비를 안내합니다. 상단에서 다른 세부 항목이나 인근 지역을 선택해 병원별 가격을 비교해 보세요.`;

  const topRowsHtml = (hospitals || []).slice(0, 8).map((h, idx) => `
    <tr class="border-t border-slate-100">
      <td class="py-2 pr-2 font-bold text-slate-500">${idx + 1}</td>
      <td class="py-2 pr-2 font-bold text-slate-900"><a href="/hospital/${encodeURIComponent(h.ykiho)}" class="hover:text-blue-700 hover:underline">${escapeHtml(h.yadm_nm)}</a></td>
      <td class="py-2 pr-2 text-slate-600 whitespace-nowrap">${escapeHtml(h.sggu_nm || h.sido_nm || '')}</td>
      <td class="py-2 text-right font-extrabold text-blue-700 tabular-nums whitespace-nowrap">${Number(h.cur_amt).toLocaleString('ko-KR')}원</td>
    </tr>`).join('');

  const tableBlock = topRowsHtml
    ? `<div class="overflow-x-auto pt-1"><table class="w-full text-xs sm:text-sm text-left"><thead><tr class="text-slate-500 text-xs"><th class="pb-1.5 pr-2">#</th><th class="pb-1.5 pr-2">병원명 (가격표 보기)</th><th class="pb-1.5 pr-2">지역</th><th class="pb-1.5 text-right">1${tab.unit} 공개가</th></tr></thead><tbody>${topRowsHtml}</tbody></table></div>`
    : '';

  const districtLinksHtml = (siblingDistricts || []).length
    ? `<div class="pt-2 border-t border-slate-100 space-y-2"><div class="text-xs font-extrabold text-slate-700">${escapeHtml(sidoObj ? sidoObj.nm : '전국')} 주요 지역 ${escapeHtml(itemLabel)} 시세 바로보기</div><div class="flex flex-wrap gap-1.5">${siblingDistricts.map((d) => `<a href="${escapeHtml(d.href)}" class="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-semibold text-slate-700 transition">${escapeHtml(d.label)}</a>`).join('')}</div></div>`
    : '';

  const faqHtml = faqs.length
    ? `<div class="pt-2 border-t border-slate-100 space-y-2"><h3 class="text-sm sm:text-base font-extrabold text-slate-900">${escapeHtml(itemLabel)} 자주 묻는 질문 (FAQ)</h3><div class="space-y-1.5">${faqs.map((f) => `<details class="group rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5"><summary class="cursor-pointer list-none font-bold text-xs sm:text-sm text-slate-900 flex items-center justify-between gap-2"><span>Q. ${escapeHtml(f.q)}</span><span class="text-slate-400 group-open:rotate-180 transition-transform">▾</span></summary><p class="text-xs sm:text-sm text-slate-700 mt-2 leading-relaxed">${escapeHtml(f.a)}</p></details>`).join('')}</div></div>`
    : '';

  const seoSectionHtml = `
    <section id="seoLandingSummary" class="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200/80 space-y-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
      <nav aria-label="현재 위치" class="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <a href="/" class="hover:text-blue-700">홈</a><span>›</span>
        <a href="/price/${tab.slug}" class="hover:text-blue-700">${escapeHtml(itemLabel)}</a>
        ${sidoObj ? `<span>›</span><a href="/price/${tab.slug}/${sidoObj.slug}" class="hover:text-blue-700">${escapeHtml(sidoObj.nm)}</a>` : ''}
        ${sgguNm ? `<span>›</span><span class="font-bold text-slate-800">${escapeHtml(sgguNm)}</span>` : ''}
      </nav>
      <div class="space-y-1.5">
        <h2 class="text-base sm:text-lg font-extrabold text-slate-900">${escapeHtml(regionLabel)} ${escapeHtml(itemLabel)} 비급여 시세 요약 (${year})</h2>
        <p>${summaryPara}</p>
      </div>
      ${tableBlock}
      ${districtLinksHtml}
      ${faqHtml}
    </section>`;

  return { seoTitle, seoDesc, robotsMeta, seoJsonLd, seoSectionHtml };
}

function renderAppHtml({ seoTitle, seoDesc, seoUrl, canonicalUrl, robotsMeta, seoJsonLd, seoSectionHtml, initialSido, initialItem, initialSggu, initialHospitalYkiho }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(seoTitle)}</title>
  <meta name="description" content="${escapeHtml(seoDesc)}" />
  <meta property="og:title" content="${escapeHtml(seoTitle)}" />
  <meta property="og:description" content="${escapeHtml(seoDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl || seoUrl)}" />
  <meta property="og:type" content="website" />
  <meta name="robots" content="${escapeHtml(robotsMeta || 'index, follow')}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl || seoUrl)}" />
  <meta name="theme-color" content="#1D4ED8" />
  ${seoJsonLd || ''}
  <meta name="naver-site-verification" content="89f7667967da1fbd030d22b6a02093a24ed970bb" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script src="https://cdn.tailwindcss.com/3.4.17"></script>
  <script src="https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js"></script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap');
    body { font-family: 'Noto Sans KR', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; background: #E9EEF3; color: #1E293B; }
    .tabular-nums { font-variant-numeric: tabular-nums; }
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
    input[type="range"] { -webkit-appearance: none; appearance: none; background: transparent; cursor: pointer; }
    input[type="range"]::-webkit-slider-runnable-track { height: 10px; border-radius: 999px; background: #334155; }
    input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; border-radius: 999px; background: #3B82F6; border: 3px solid #fff; margin-top: -7px; }
    @keyframes ulmaFlash {
      0% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.45); border-color: #3B82F6; }
      50% { box-shadow: 0 0 0 6px rgba(37, 99, 235, 0.16); border-color: #2563EB; }
      100% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0); }
    }
    @keyframes ulmaFade {
      from { opacity: 0.35; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .result-flash { animation: ulmaFlash 0.85s ease-out; }
    .result-fade { animation: ulmaFade 0.28s ease-out; }
    @keyframes ulmaPartPop {
      0% { transform: scale(0.9); filter: brightness(1.15); }
      55% { transform: scale(1.09); }
      100% { transform: scale(1); filter: brightness(1); }
    }
    .cta-part-hl { animation: ulmaPartPop 0.34s ease-out; }
    @keyframes ulmaDirtyPulse {
      0% { box-shadow: 0 0 0 0 rgba(234, 88, 12, 0.55), 0 10px 20px -5px rgba(225, 29, 72, 0.35); }
      70% { box-shadow: 0 0 0 10px rgba(234, 88, 12, 0), 0 12px 24px -5px rgba(225, 29, 72, 0.45); }
      100% { box-shadow: 0 0 0 0 rgba(234, 88, 12, 0), 0 10px 20px -5px rgba(225, 29, 72, 0.35); }
    }
    @keyframes ulmaStickySlideUp {
      from { opacity: 0; transform: translateY(18px); }
      to { opacity: 1; transform: translateY(0); }
    }
    body .cta-dirty-btn {
      background: linear-gradient(90deg, #ea580c 0%, #e11d48 100%) !important;
      color: #ffffff !important;
      animation: ulmaDirtyPulse 1.8s infinite;
    }
    body .cta-dirty-btn:hover {
      background: linear-gradient(90deg, #c2410c 0%, #be123c 100%) !important;
    }
    .sticky-cta-enter { animation: ulmaStickySlideUp 0.22s ease-out; }
    body .search-panel-frame {
      border: 2.5px solid #2563eb !important;
      box-shadow: 0 8px 24px -6px rgba(37, 99, 235, 0.22), 0 0 0 4px rgba(59, 130, 246, 0.10) !important;
    }
    body .step2-nudge-ring {
      padding: 0.65rem;
      border: 2px solid #f97316 !important;
      background-color: #fff7ed !important;
      box-shadow: 0 0 0 4px rgba(249, 115, 22, 0.16);
    }
    /* v6.1 Eye-Comfort Soft Paper Tone (reduces OLED/LCD glare while preserving clarity) */
    body .bg-white { background-color: #F7F9FB !important; }
    body .bg-slate-50 { background-color: #EFF3F7 !important; }
    body .border-slate-200, body .border-slate-200\\/90 { border-color: #D8E0EA !important; }
    body .text-slate-900 { color: #1E293B !important; }
    body .bg-blue-600 { background-color: #2558B8 !important; }
    body .hover\\:bg-blue-700:hover { background-color: #1E499C !important; }
    body .bg-blue-50, body .bg-blue-50\\/90, body .bg-blue-50\\/80 { background-color: #EAF0F8 !important; }
    body .bg-emerald-50 { background-color: #EBF6F1 !important; }
    body .bg-amber-50 { background-color: #FAF4E6 !important; }
    body .bg-orange-100 { background-color: #FCEAD8 !important; }
  </style>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6008701476772396" crossorigin="anonymous"></script>
</head>
<body class="min-h-screen pb-32">

  <!-- Sticky Top Bar (Brighter royal-blue header clearly separated from deep navy hero below) -->
  <header class="sticky top-0 z-30 bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-800 backdrop-blur border-b border-sky-300/30 shadow-md">
    <div class="max-w-4xl mx-auto px-3 sm:px-4 h-[62px] sm:h-[68px] flex items-center justify-between gap-1.5 sm:gap-2">
      <a href="/" class="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-sky-400 to-cyan-300 text-blue-950 flex items-center justify-center shrink-0 shadow-md">
          <i data-lucide="activity" class="w-4 h-4 sm:w-5 sm:h-5"></i>
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="font-extrabold text-[17px] sm:text-xl tracking-tight text-white whitespace-nowrap">얼마케어</span>
            <span class="hidden sm:inline-block text-xs font-bold px-2 py-0.5 rounded-md bg-white/15 text-sky-100 border border-white/25 shrink-0">ulmacare.com</span>
          </div>
          <p class="text-[11px] sm:text-sm text-blue-100 leading-tight mt-0.5 whitespace-nowrap">병원 <strong class="text-amber-300 font-extrabold">비급여</strong> 진료비 판독기</p>
        </div>
      </a>
      <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button id="openGuideModalBtn" type="button"
          class="px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11px] sm:text-sm font-bold flex items-center gap-1 sm:gap-1.5 shrink-0 whitespace-nowrap transition">
          <i data-lucide="lightbulb" class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300"></i>
          <span><span class="hidden sm:inline">이용 </span>팁</span>
        </button>
        <button id="headerShareSiteBtn" type="button" title="얼마케어 사이트 링크 복사"
          class="px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-sky-400/30 hover:bg-sky-400/45 border border-sky-200/60 text-white text-[11px] sm:text-sm font-extrabold flex items-center gap-1 sm:gap-1.5 shrink-0 whitespace-nowrap transition">
          <i data-lucide="link-2" class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-200"></i>
          <span class="sm:hidden">공유</span>
          <span class="hidden sm:inline">링크 복사</span>
        </button>
        <button id="openInstallModalBtn" type="button"
          class="px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-emerald-400/25 hover:bg-emerald-400/35 border border-emerald-200/50 text-emerald-50 text-[11px] sm:text-sm font-bold flex items-center gap-1 sm:gap-1.5 shrink-0 whitespace-nowrap transition">
          <i data-lucide="smartphone" class="w-3.5 h-3.5 sm:w-4 sm:h-4"></i>
          <span>앱 설치</span>
        </button>
      </div>
    </div>
  </header>

  <!-- Hero Banner (Balanced, compact mobile proportion so search box & chips sit higher) -->
  <section class="relative overflow-hidden bg-gradient-to-b from-slate-950 via-blue-950 to-blue-900 text-white pt-3 pb-7 sm:pt-6 sm:pb-10 px-4">
    <div class="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-blue-500/20 blur-3xl"></div>
    <div class="relative max-w-4xl mx-auto space-y-2 sm:space-y-3 sm:text-center">
      <div class="flex flex-wrap items-center sm:justify-center gap-2">
        <span class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs sm:text-sm font-semibold text-sky-200">
          <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>심평원 공식 · 전국 병원급 이상 100% 중립 비교</span>
        </span>
        <span id="liveProofBadge" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[11px] sm:text-sm font-bold text-emerald-300">
          전국 병원급 이상 · 비급여 항목 불러오는 중...
        </span>
      </div>

      <div class="space-y-1.5 sm:space-y-2.5">
        <h1 class="text-[18px] sm:text-[26px] font-extrabold tracking-tight leading-[1.35] sm:leading-[1.4] text-white break-keep">
          <span class="block">같은 치료, 병원마다 왜 <span class="text-sky-300">수십만 원</span> 차이일까?</span>
          <span class="block mt-0.5 sm:mt-1">
            <span class="text-amber-300 font-black underline decoration-amber-400/80 decoration-2 underline-offset-4">비급여</span> <span class="text-transparent bg-clip-text bg-gradient-to-r from-sky-300 to-emerald-300">진료비</span>, 10초 만에 비교하세요
          </span>
        </h1>
        <p class="text-[13px] sm:text-[15px] text-slate-200/90 leading-[1.7] max-w-2xl sm:mx-auto break-keep">
          전국 병원급 이상(종합·전문·치과·한방병원) <strong class="text-amber-300 font-extrabold">753개 비급여</strong> 공식 가격 비교
        </p>
      </div>
    </div>
  </section>

  <main class="max-w-4xl mx-auto px-3 sm:px-4 -mt-5 relative z-10 space-y-2">

    <!-- 1. One-Bar Streamlined Search Box (No confusing ①②③④ numbers!) -->
    <section class="search-panel-frame bg-white rounded-2xl p-2.5 sm:p-4 space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="grid grid-cols-2 w-full sm:w-auto sm:inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-300/80 gap-1" role="tablist" aria-label="검색 방식 선택">
          <button id="modeItemBtn" type="button" role="tab" aria-selected="true"
            class="px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-extrabold bg-slate-900 text-white shadow-sm whitespace-nowrap transition">
            💊 진료 항목 검색
          </button>
          <button id="modeHospBtn" type="button" role="tab" aria-selected="false"
            class="px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold text-slate-600 hover:text-slate-900 whitespace-nowrap transition">
            🏥 병원 이름 검색
          </button>
        </div>
        <span id="cacheStatusBadge" class="hidden sm:inline-flex text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
          심평원 공식 자료 · 실시간 조회
        </span>
      </div>

      <!-- Mode B: Direct Hospital Name Price Table Search -->
      <div id="hospitalModeBox" class="hidden space-y-2.5">
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <div class="relative sm:col-span-8">
            <input id="hospDirectInput" type="text" autocomplete="off"
              placeholder="병원명 입력 (예: 세브란스, 강동성심, 서울대병원, 우리들)"
              class="w-full h-11 pl-4 pr-20 rounded-xl bg-slate-50 border border-slate-300 text-sm sm:text-base font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500" />
            <button id="hospDirectSubmitBtn" type="button"
              class="absolute right-1.5 top-1/2 -translate-y-1/2 px-3.5 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition">
              검색
            </button>
          </div>
          <div class="sm:col-span-4">
            <select id="hospSidoSelect" aria-label="병원 지역 선택"
              class="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-sm sm:text-base font-bold text-slate-900 focus:outline-none focus:border-blue-500">
              <option value="ALL">전국 전체</option>
            </select>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <span>예시:</span>
          <button type="button" data-hosp-ex="세브란스" class="hosp-ex-btn px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-semibold text-slate-700">세브란스</button>
          <button type="button" data-hosp-ex="서울아산" class="hosp-ex-btn px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-semibold text-slate-700">서울아산</button>
          <button type="button" data-hosp-ex="강동성심" class="hosp-ex-btn px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-semibold text-slate-700">강동성심</button>
          <button type="button" data-hosp-ex="삼성서울" class="hosp-ex-btn px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-semibold text-slate-700">삼성서울</button>
        </div>
      </div>

      <!-- Mode A: Top-Down 4-Step Search Funnel (Region -> Category/Sub -> Optional Keyword -> Final Search Button) -->
      <div id="itemModeBox" class="space-y-2">
        <!-- Step 1: Region First (Highest Priority) -->
        <div class="space-y-1.5">
          <div class="text-xs font-extrabold text-slate-500 flex items-center gap-1.5">
            <span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-900 text-white text-[10px]">1</span>
            <span>지역 선택 (시·도 · 시·군·구)</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <select id="sidoSelect" aria-label="시·도 선택"
              class="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-500"></select>
            <select id="sgguSelect" aria-label="시·군·구 선택"
              class="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:border-blue-500">
              <option value="ALL">시·군·구 전체</option>
            </select>
          </div>
        </div>

        <!-- Step 2: Category & Sub-Option Selection -->
        <div id="step2ItemSection" class="space-y-1.5 rounded-2xl transition-all">
          <div class="text-xs font-extrabold text-slate-500 flex flex-wrap items-center gap-1.5">
            <span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-900 text-white text-[10px]">2</span>
            <span>진료 항목 선택</span>
            <span id="step2NudgeBadge" class="hidden px-2 py-0.5 rounded-full bg-orange-500 text-white text-[11px] font-extrabold">다음 단계 · 항목 선택</span>
          </div>
          <div id="popularChips" class="flex flex-wrap gap-1 sm:gap-1.5"></div>
          <div id="quickOptionsWrap" class="hidden rounded-xl bg-slate-50 border border-slate-200/90 px-2.5 py-1.5 space-y-1">
            <div class="flex items-center gap-1.5 text-xs font-extrabold text-blue-700">
              <span class="inline-flex items-center justify-center w-4 h-4 rounded bg-blue-100 text-blue-700 text-[11px]">↳</span>
              <span id="quickOptionsTitle">세부 종류 선택</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5" id="quickOptionsList"></div>
          </div>
        </div>

        <!-- Step 4: Final Confirm & Search CTA Button -->
        <div class="pt-1">
          <button id="runFinalSearchBtn" type="button"
            class="w-full min-h-[42px] sm:min-h-[46px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-90 disabled:cursor-wait text-white shadow-md flex items-center justify-center gap-2 transition-all">
            <span id="runFinalSearchIdle" class="flex items-center justify-center gap-2 min-w-0 w-full">
              <span class="inline-flex items-center gap-1.5 text-[15px] sm:text-base font-extrabold shrink-0 whitespace-nowrap">
                <i data-lucide="search" class="w-4 h-4 sm:w-5 sm:h-5 shrink-0"></i>
                <span id="runFinalSearchActionText">조회하기</span>
              </span>
              <span class="text-white/60 shrink-0">|</span>
              <span id="runFinalSearchLabel" class="text-xs sm:text-sm font-semibold text-white/95 flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 leading-snug min-w-0">서울 전체 · 병원 비교</span>
            </span>
            <span id="runFinalSearchLoading" class="hidden inline-flex items-center justify-center gap-2 text-[15px] sm:text-base font-extrabold whitespace-nowrap">
              <span class="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              <span>병원 데이터 조회 중...</span>
            </span>
          </button>
          <p id="searchDirtyHint" class="hidden text-center text-xs sm:text-sm font-extrabold text-rose-600 mt-2">
            👆 조건이 바뀌었습니다! 위 주황색 버튼을 눌러 병원 가격을 확인하세요.
          </p>
        </div>
      </div>
    </section>

    <!-- Hospital Direct Price Table Results Container (Visible in Hospital Mode) -->
    <section id="hospitalResultsContainer" class="hidden space-y-3">
      <div id="hospitalSearchResults" class="space-y-2.5"></div>
      <div id="hospitalDetailCard" class="hidden bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 space-y-3.5">
        <div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <span id="hospDetailType" class="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">병원</span>
              <span id="hospDetailRegion" class="text-xs font-semibold text-slate-500"></span>
            </div>
            <h2 id="hospDetailName" class="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 break-words"></h2>
            <p id="hospDetailCount" class="text-xs sm:text-sm text-slate-500 mt-0.5"></p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <a id="hospDetailNaverLink" href="#" target="_blank" rel="noopener noreferrer"
              class="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold whitespace-nowrap">N 지도후기</a>
            <button id="hospDetailShareBtn" type="button"
              class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-sm text-xs sm:text-sm font-extrabold whitespace-nowrap transition">링크 복사</button>
            <button id="closeHospDetailBtn" type="button" title="가격표 닫고 이전 목록으로 돌아가기"
              class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-700 text-white text-xs sm:text-sm font-extrabold whitespace-nowrap transition">✕ 닫기</button>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <input id="hospPriceFilterInput" type="text" placeholder="이 병원의 비급여 항목 검색 (예: MRI, 도수, 1인실, 진단서)"
            class="h-10 px-3 text-sm rounded-xl bg-slate-50 border border-slate-300 focus:outline-none focus:border-blue-500 flex-1 min-w-[200px]" />
          <button id="backToHospListBtn" type="button" class="hidden h-10 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-bold text-slate-700">← 검색 목록</button>
        </div>
        <div id="hospDetailTable" class="divide-y divide-slate-100"></div>
        <div class="pt-2 border-t border-slate-100 flex justify-center">
          <button id="closeHospDetailBottomBtn" type="button"
            class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs sm:text-sm font-extrabold transition">← 가격표 닫고 목록으로 돌아가기</button>
        </div>
      </div>
    </section>

    <!-- Item Comparison Results Container (Visible in Item Mode) -->
    <div id="itemResultsContainer" class="space-y-2">
    <!-- 2. Collapsible AI Plain Explanation + Compact Price Distribution -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-2">
      <section class="lg:col-span-5 bg-gradient-to-br from-blue-50 via-indigo-50/60 to-white rounded-2xl px-3 py-2 sm:p-3.5 border border-blue-100 shadow-sm flex flex-col justify-center">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <i data-lucide="bot" class="w-4 h-4"></i>
            </div>
            <div class="min-w-0">
              <span id="aiBadgeLabel" class="text-xs sm:text-sm font-extrabold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md inline-block">AI 쉽게 풀이</span>
              <span id="aiCodeTag" class="hidden sm:inline-block text-xs font-semibold text-slate-400 ml-1 whitespace-nowrap"></span>
            </div>
          </div>
          <button id="toggleAiDetailBtn" type="button" aria-expanded="false"
            class="px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-blue-200 text-blue-700 text-xs sm:text-sm font-bold flex items-center gap-1 shrink-0 transition">
            <span id="toggleAiDetailText">자세히</span>
            <i id="toggleAiDetailIcon" data-lucide="chevron-down" class="w-4 h-4 transition-transform"></i>
          </button>
        </div>
        <div id="aiDetailBody" class="hidden mt-2.5 pt-2.5 border-t border-blue-100 space-y-1.5">
          <h3 id="aiOfficialName" class="text-xs sm:text-sm font-extrabold text-blue-900 leading-snug break-words"></h3>
          <p id="aiSummary" class="text-sm sm:text-base font-bold text-slate-900 leading-relaxed"></p>
          <p id="aiTip" class="text-xs sm:text-sm text-slate-700 leading-relaxed"></p>
        </div>
      </section>

      <section id="statsCard" class="lg:col-span-7 bg-white rounded-2xl px-3 py-2 sm:p-3.5 shadow-sm border border-slate-200/80 space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <h2 id="statsTitle" class="text-sm sm:text-base font-extrabold text-slate-900 truncate">시세 분포</h2>
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
              <span id="statsSubtitle"></span>
              <span id="priceSpread" class="font-extrabold text-rose-600 tabular-nums whitespace-nowrap">-</span>
            </div>
          </div>
          <button id="shareResultBtn" type="button" title="핵심 시세 요약과 링크 복사"
            class="h-8 sm:h-9 px-3 sm:px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-sm text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shrink-0 whitespace-nowrap transition">
            <i data-lucide="link-2" class="w-3.5 h-3.5"></i>
            <span>링크 복사</span>
          </button>
        </div>
        <div class="pt-4">
          <div class="relative h-2 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500">
            <div id="avgMarker" class="absolute -top-6 -translate-x-1/2 flex flex-col items-center transition-all" style="left:50%">
              <span id="avgMarkerLabel" class="text-[11px] font-bold bg-slate-900 text-white px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums">평균 -</span>
              <div class="w-0.5 h-2.5 bg-slate-900"></div>
            </div>
          </div>
          <div class="grid grid-cols-3 text-xs sm:text-sm mt-1">
            <div><span class="text-slate-500">최저 </span><span id="minPriceVal" class="font-extrabold text-emerald-700 tabular-nums whitespace-nowrap">-</span></div>
            <div class="text-center"><span class="text-slate-500">중간 </span><span id="medianPriceVal" class="font-bold text-slate-800 tabular-nums whitespace-nowrap">-</span></div>
            <div class="text-right"><span class="text-slate-500">최고 </span><span id="maxPriceVal" class="font-extrabold text-rose-600 tabular-nums whitespace-nowrap">-</span></div>
          </div>
        </div>
      </section>
    </div>

    <!-- 3. Collapsible 1-Line Total Treatment Cost Calculator (Opens on tap so hospital list appears fast!) -->
    <section class="bg-slate-900 text-white rounded-2xl px-3 py-2 sm:p-3 shadow-md">
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <span class="text-xs sm:text-sm font-extrabold text-slate-200">총치료비 계산기</span>
          <span id="calcSummaryInline" class="text-xs sm:text-sm font-bold text-emerald-300 tabular-nums">1회 기준 · 최저 -</span>
        </div>
        <button id="toggleCalcBtn" type="button" aria-expanded="false"
          class="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-xs sm:text-sm font-bold flex items-center gap-1 shrink-0 transition">
          <span id="toggleCalcText">횟수 조절</span>
          <i id="toggleCalcIcon" data-lucide="chevron-down" class="w-4 h-4 transition-transform"></i>
        </button>
      </div>
      <div id="calcBody" class="hidden mt-3 pt-3 border-t border-slate-800 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs sm:text-sm text-slate-300">횟수·개수를 바꾸면 아래 병원 총액이 바로 바뀌어요</span>
          <div class="flex items-center gap-1.5 bg-slate-800 rounded-xl p-1 border border-slate-700 shrink-0">
            <button id="qtyMinusBtn" type="button" class="w-7 h-7 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm font-bold">-</button>
            <span id="qtyDisplay" class="min-w-[46px] text-center text-sm sm:text-base font-extrabold tabular-nums">1회</span>
            <button id="qtyPlusBtn" type="button" class="w-7 h-7 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-bold">+</button>
          </div>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center gap-2">
          <input id="qtySlider" type="range" min="1" max="10" value="1" class="w-full sm:flex-1" />
          <div id="qtyPresets" class="flex flex-wrap gap-1.5 shrink-0"></div>
        </div>
        <div class="grid grid-cols-3 gap-1.5 sm:gap-2">
          <div class="bg-slate-800 rounded-xl py-2 px-2 sm:p-2.5 min-w-0">
            <div class="text-[11px] sm:text-xs text-slate-300">평균 총액</div>
            <div id="calcAvgTotal" class="text-xs sm:text-base font-extrabold tabular-nums whitespace-nowrap tracking-tight mt-0.5">-</div>
          </div>
          <div class="bg-slate-800 rounded-xl py-2 px-2 sm:p-2.5 border border-emerald-500/40 min-w-0">
            <div class="text-[11px] sm:text-xs text-emerald-300">최저 총액</div>
            <div id="calcMinTotal" class="text-xs sm:text-base font-extrabold text-emerald-400 tabular-nums whitespace-nowrap tracking-tight mt-0.5">-</div>
          </div>
          <div class="bg-blue-600/20 rounded-xl py-2 px-2 sm:p-2.5 border border-blue-400/40 min-w-0">
            <div class="text-[11px] sm:text-xs text-blue-200">최대 절약액</div>
            <div id="calcSaveTotal" class="text-xs sm:text-base font-extrabold text-white tabular-nums whitespace-nowrap tracking-tight mt-0.5">-</div>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. Traffic Light Filters, Sort Toggle & Compact 3-Row Hospital Cards -->
    <section class="space-y-3">
      <div class="flex flex-col gap-2">
        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5" id="signalFilters">
          <button type="button" data-signal="all" class="signal-btn px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold bg-slate-900 text-white shrink-0">전체</button>
          <button type="button" data-signal="green" class="signal-btn px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-white border border-slate-300 text-slate-800 shrink-0">🟢 저렴 (-10%↓)</button>
          <button type="button" data-signal="yellow" class="signal-btn px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-white border border-slate-300 text-slate-800 shrink-0">🟡 평균 수준</button>
          <button type="button" data-signal="red" class="signal-btn px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-white border border-slate-300 text-slate-800 shrink-0">🔴 평균 초과</button>
        </div>
        <div class="flex items-center justify-between gap-2">
          <input id="hospitalSearch" type="text" placeholder="결과 내 병원명 검색"
            class="h-10 px-3 text-sm rounded-xl bg-white border border-slate-300 focus:outline-none focus:border-blue-500 flex-1 min-w-0" />
          <div class="inline-flex items-center bg-white border border-slate-300 rounded-xl p-0.5 shrink-0" role="group" aria-label="가격 정렬">
            <button type="button" data-sort="priceAsc" class="sort-btn px-3 h-8 rounded-lg text-xs sm:text-sm font-bold bg-blue-600 text-white transition">낮은 가격순</button>
            <button type="button" data-sort="priceDesc" class="sort-btn px-3 h-8 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 transition">높은 가격순</button>
          </div>
        </div>
      </div>

      <div id="hospitalList" class="grid grid-cols-1 md:grid-cols-2 gap-2">
        <div class="md:col-span-2 bg-white rounded-2xl p-8 text-center border border-slate-200 text-base text-slate-600">데이터를 불러오는 중...</div>
      </div>

      <div id="loadMoreWrap" class="hidden pt-1 text-center">
        <button id="loadMoreBtn" type="button"
          class="w-full sm:w-auto px-7 py-3 rounded-2xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-sm sm:text-base font-extrabold shadow-sm transition">
          병원 더 보기 (+10곳)
        </button>
      </div>
    </section>
    </div>

    ${seoSectionHtml || ''}

    <!-- 4.5. Practical Non-Payment Fee Saving Guides Strip (SEO & AdSense Editorial Value) -->
    <section class="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200/80 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm sm:text-base font-extrabold text-slate-900">📖 병원 가기 전 꼭 읽는 진료비 절약 가이드</h2>
        <a href="/guides" class="text-xs sm:text-sm font-bold text-blue-600 hover:underline shrink-0">전체 6편 보기 ›</a>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
        ${GUIDE_ARTICLES.map((g) => `<a href="/guides/${g.slug}" class="block p-3 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200/80 transition"><div class="text-[11px] font-bold text-blue-700">${escapeHtml(g.tag)}</div><div class="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5 leading-snug line-clamp-2">${escapeHtml(g.title)}</div></a>`).join('')}
      </div>
    </section>

    <!-- 5. HIRA Official Disclaimer & Trust Footer (Guides + 4 Essential Pages + contact@ulmacare.com) -->
    <footer class="bg-slate-100 rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
      <div class="font-extrabold text-slate-800">데이터 출처 및 면책 안내</div>
      <p>본 정보는 <strong>건강보험심사평가원 비급여 진료비 공개 자료</strong> 기준이며, 심평원 신고 시점과 실제 현장 진료비는 환자의 상태 및 추가 재료·검사·시술 여부에 따라 달라질 수 있으므로 <strong>정확한 최종 비용은 방문 전 병원에 직접 확인해 주세요.</strong></p>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-slate-200/80 text-xs sm:text-sm font-bold text-slate-700">
        <a href="/guides" class="text-blue-700 hover:underline transition">절약 가이드</a>
        <a href="/about" class="hover:text-blue-700 transition">서비스 소개·출처</a>
        <a href="/privacy" class="hover:text-blue-700 transition">개인정보처리방침</a>
        <a href="/terms" class="hover:text-blue-700 transition">이용약관·면책</a>
        <a href="/contact" class="hover:text-blue-700 transition">문의·제휴</a>
        <a href="mailto:${CONTACT_EMAIL}" class="text-blue-700 hover:underline font-semibold">${CONTACT_EMAIL}</a>
      </div>
      <div class="text-xs text-slate-500">© 얼마케어 (ulmacare.com) · 공공저작물 제1유형 출처표시 · 병원 협찬 없는 중립 가격 비교</div>
    </footer>
  </main>

  <!-- Sticky Compare Tray -->
  <div id="compareBar" class="hidden fixed bottom-3 left-0 right-0 z-40 px-4">
    <div class="max-w-4xl mx-auto bg-slate-900 text-white rounded-2xl px-4 py-3.5 shadow-xl border border-slate-700 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="text-sm font-bold flex items-center gap-1.5">
          <span id="compareCount" class="w-6 h-6 rounded-full bg-blue-500 text-white text-xs flex items-center justify-center font-extrabold">0</span>
          <span>비교함에 담긴 병원</span>
        </div>
        <div id="compareNames" class="text-xs sm:text-sm text-slate-300 truncate mt-0.5"></div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button id="clearCompareBtn" type="button" class="text-sm text-slate-300 hover:text-white px-2.5 py-2">초기화</button>
        <button id="openCompareBtn" type="button" class="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-bold text-white">한눈에 비교</button>
      </div>
    </div>
  </div>

  <!-- Mobile Floating Sticky Search CTA (Visible only when filters changed on mobile) -->
  <div id="mobileStickySearchBar" class="hidden sm:hidden fixed bottom-3 left-0 right-0 z-40 px-3 sticky-cta-enter">
    <button id="mobileStickySearchBtn" type="button"
      class="cta-dirty-btn w-full min-h-[52px] px-4 py-2.5 rounded-2xl shadow-2xl border border-orange-300/70 text-white flex items-center justify-center gap-2 active:scale-[0.98] transition-all">
      <span class="text-[15px] font-extrabold shrink-0 whitespace-nowrap">👆 눌러서 가격 보기</span>
      <span class="text-white/60 shrink-0">|</span>
      <span id="mobileStickySearchLabel" class="text-xs font-bold text-white/95 truncate">서울 전체 · 병원 비교</span>
    </button>
  </div>

  <!-- 3-Step Department Explorer Modal (1. 대분류 진료과 -> 2. 중분류 -> 3. 세부 항목) -->
  <div id="deptModal" class="hidden fixed inset-0 z-50 bg-slate-900/65 flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div class="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
      <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/80">
        <div class="min-w-0">
          <h3 class="text-base sm:text-lg font-extrabold text-slate-900">📂 전체 진료과별 찾기</h3>
          <div id="deptModalBreadcrumb" class="flex flex-wrap items-center gap-1 text-xs font-bold text-slate-500 mt-0.5"></div>
        </div>
        <button id="closeDeptModalBtn" type="button" aria-label="창 닫기"
          class="w-9 h-9 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-base font-bold flex items-center justify-center shrink-0">✕</button>
      </div>
      <div class="px-4 py-2.5 border-b border-slate-100 bg-white">
        <form id="deptModalSearchForm" action="javascript:void(0)" class="relative flex items-center gap-1.5">
          <div class="relative flex-1">
            <input id="deptModalSearchInput" type="search" inputmode="search" enterkeyhint="search" autocomplete="off"
              placeholder="직접 검색 (예: 백내장, 1인실, 진단서, 추나)"
              class="w-full h-10 pl-3.5 pr-8 rounded-xl bg-slate-50 border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:border-blue-500" />
            <button id="deptModalSearchClear" type="button" aria-label="검색어 지우기"
              class="hidden absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center">✕</button>
          </div>
          <button id="deptModalSearchSubmitBtn" type="submit" aria-label="검색 실행"
            class="h-10 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1 shrink-0 transition">
            <i data-lucide="search" class="w-4 h-4"></i>
            <span>검색</span>
          </button>
        </form>
      </div>
      <div id="deptModalBody" class="p-4 overflow-y-auto space-y-2.5 flex-1"></div>
    </div>
  </div>

  <!-- Compare Modal -->
  <div id="compareModal" class="hidden fixed inset-0 z-50 bg-slate-900/65 flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div class="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-extrabold text-slate-900">선택 병원 한눈에 비교</h3>
          <p id="compareModalSub" class="text-sm text-slate-600 mt-0.5"></p>
        </div>
        <button id="closeCompareBtn" type="button" class="w-9 h-9 rounded-full bg-slate-100 text-base font-bold flex items-center justify-center">✕</button>
      </div>
      <div id="compareModalBody" class="p-4 overflow-y-auto space-y-3"></div>
    </div>
  </div>

  <!-- Usage Tips & Guide Modal -->
  <div id="guideModal" class="hidden fixed inset-0 z-50 bg-slate-900/65 flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div class="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center text-base font-bold">💡</span>
          <h3 class="text-base sm:text-lg font-extrabold text-slate-900">얼마케어 이용 팁 &amp; 가이드</h3>
        </div>
        <button id="closeGuideModalBtn" type="button" class="w-9 h-9 rounded-full bg-slate-100 text-base font-bold flex items-center justify-center">✕</button>
      </div>
      <div class="p-5 overflow-y-auto space-y-4 text-sm text-slate-700 leading-relaxed">
        <div class="space-y-2">
          <div class="font-extrabold text-slate-900 text-base">🚦 가성비 신호등 보는 법</div>
          <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div><span class="font-bold text-emerald-700">🟢 저렴 (-10%↓)</span> : 같은 지역 평균보다 10% 이상 저렴한 병원</div>
            <div><span class="font-bold text-amber-700">🟡 평균 수준</span> : 지역 평균 가격대(±10% 이내) 병원</div>
            <div><span class="font-bold text-rose-600">🔴 평균 초과</span> : 지역 평균보다 10% 이상 높은 병원 (장비·시간·재료대 차이 확인 권장)</div>
          </div>
        </div>
        <div class="space-y-2">
          <div class="font-extrabold text-slate-900 text-base">💰 진료비 아끼는 실전 체크 3가지</div>
          <ul class="space-y-2 list-disc pl-5">
            <li><strong>총치료비로 비교하세요:</strong> 도수치료 10회, 임플란트 2개처럼 횟수를 늘리면 병원별 격차가 수십만 원까지 벌어집니다.</li>
            <li><strong>방문 전 전화로 1가지만 확인하세요:</strong> "추가 재료대·장비 비용·진료 시간이 포함된 금액인가요?"를 물으면 헛걸음을 막을 수 있어요.</li>
            <li><strong>건강보험(급여) 적용 여부 확인:</strong> 초음파·추나요법 등은 증상이나 횟수 조건에 따라 건강보험이 적용될 수 있습니다.</li>
          </ul>
        </div>
        <div class="p-3.5 rounded-xl bg-blue-50 border border-blue-100 text-sm text-blue-900 space-y-1">
          <div><strong>병원 광고·순위 협찬 없는 중립 비교 (병원급 이상):</strong> 얼마케어는 특정 병원의 광고·순위 협찬을 일절 받지 않으며, 심평원 공공 API로 개방된 전국 병원급 이상(종합·전문·치과·한방병원) 753개 <strong class="text-orange-700 font-extrabold">비급여</strong> 진료비를 실시간으로 보여줍니다. (무료 운영을 위해 일반 배너·제휴 광고가 게재될 수 있습니다.)</div>
          <div class="text-xs text-slate-600">※ 동네 1차 의원(의원·치과의원)은 현재 심평원 API 미개방 대상으로, 향후 정부 확대 시 즉시 반영됩니다.</div>
        </div>
      </div>
    </div>
  </div>

  <!-- PWA Install Modal -->
  <div id="installModal" class="hidden fixed inset-0 z-50 bg-slate-900/65 flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <h3 class="text-base font-extrabold text-slate-900">얼마케어 앱 설치 (PWA)</h3>
        <button id="closeInstallModalBtn" type="button" class="w-9 h-9 rounded-full bg-slate-100 text-base font-bold flex items-center justify-center">✕</button>
      </div>
      <div class="p-5 space-y-3 text-sm text-slate-700 leading-relaxed">
        <div class="p-3.5 rounded-xl bg-blue-50 border border-blue-100"><strong>📱 안드로이드:</strong> 아래 설치 버튼을 누르거나 브라우저 메뉴(⋮) → <strong>앱 설치</strong></div>
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200"><strong>🍎 아이폰(Safari):</strong> 하단 공유(□↑) → <strong>홈 화면에 추가</strong></div>
        <button id="triggerPwaInstallBtn" type="button" class="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-base">지금 바로 앱으로 설치하기</button>
      </div>
    </div>
  </div>

  <!-- 1-Time Post-Search PWA Install Nudge Banner (Shown once after first interactive search if not standalone) -->
  <div id="pwaNudgeBanner" class="hidden fixed bottom-3 left-0 right-0 z-40 px-4">
    <div class="max-w-4xl mx-auto bg-gradient-to-r from-blue-800 to-indigo-800 text-white rounded-2xl px-4 py-3 shadow-2xl border border-sky-300/30 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="text-xs sm:text-sm font-extrabold leading-snug">다음에 병원 갈 때 로그인 없이 1초 만에 다시 보려면?</div>
        <div class="text-[11px] sm:text-xs text-blue-100 mt-0.5">앱스토어 없이 홈 화면에 바로 추가해 둘 수 있어요.</div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button id="pwaNudgeInstallBtn" type="button" class="px-3 py-2 rounded-xl bg-white text-blue-800 hover:bg-blue-50 text-xs sm:text-sm font-extrabold shadow-sm">홈 화면 추가</button>
        <button id="pwaNudgeDismissBtn" type="button" aria-label="배너 닫기" class="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-bold flex items-center justify-center">✕</button>
      </div>
    </div>
  </div>

  <!-- Scroll To Top Floating Button -->
  <button id="scrollTopBtn" type="button" aria-label="맨 위로 이동" title="맨 위로"
    class="hidden fixed bottom-5 right-4 sm:right-6 z-40 w-12 h-12 rounded-full bg-slate-900/90 hover:bg-blue-600 text-white shadow-xl border border-white/20 flex items-center justify-center transition-all">
    <i data-lucide="arrow-up" class="w-5 h-5"></i>
  </button>

  <div id="toast" class="hidden fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-sm font-bold px-5 py-3 rounded-full shadow-lg whitespace-nowrap"></div>

  <script>
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const INIT_SIDO = ${JSON.stringify(initialSido || '110000')};
    const INIT_ITEM = ${JSON.stringify(initialItem || '')};
    const INIT_SGGU = ${JSON.stringify(initialSggu || 'ALL')};
    const INIT_HOSPITAL_YKIHO = ${JSON.stringify(initialHospitalYkiho || '')};
    const SIDO_LIST = ${JSON.stringify(SIDO_LIST)};
    const DEPT_LIST = ${JSON.stringify(DEPT_LIST)};
    const POPULAR_TABS = ${JSON.stringify(POPULAR_TABS.map((t) => ({ slug: t.slug, dept: t.dept, label: t.label, defaultCode: t.defaultCode, quickOptions: t.quickOptions })))};

    const SYNONYM_MAP = [
      { words: ['허리', '목', '디스크', '요통', '척추'], targets: ['척추', '요천추', '경추', '도수치료', '체외충격파', '신경차단', '자기공명영상'] },
      { words: ['무릎', '어깨', '팔꿈치', '발목', '손목', '관절', '통증', '물리치료'], targets: ['관절', '슬관절', '견관절', '도수치료', '체외충격파', '증식치료'] },
      { words: ['이빨', '치아', '충치', '틀니', '치과', '교정'], targets: ['치과', '임플란트', '크라운', '레진', '인레이', '보철', '교정'] },
      { words: ['눈', '시력', '노안', '백내장', '라식', '라섹', '안과'], targets: ['인공수정체', '백내장', '각막', '시기능', '안구', '라식', '라섹'] },
      { words: ['주사', '백신', '예방', '독감', '감기', '대상포진', '폐렴'], targets: ['예방접종', '인플루엔자', '대상포진', '폐렴구균', '백신'] },
      { words: ['입원', '병실', '1인실', '2인실', '특실'], targets: ['상급병실'] },
      { words: ['서류', '진단서', '소견서', '확인서', '증명서', '사본'], targets: ['제증명', '진단서', '소견서', '확인서', '사본'] },
      { words: ['한의원', '한방', '침', '한약', '추나'], targets: ['한방', '추나', '약침', '경락'] },
      { words: ['건강검진', '검진', '내시경', '위내시경', '대장내시경', '수면'], targets: ['내시경', '초음파', '진정', '수면', '검체검사'] },
      { words: ['탈모', '머리', '모발'], targets: ['모발이식'] },
      { words: ['임신', '출산', '난임', '시험관', '산부인과', '자궁', '유방'], targets: ['보조생식', '자궁', '난소', '유방', '산과', '태아'] },
      { words: ['심장', '가슴', '혈압', '갑상선', '간', '배', '복부'], targets: ['심장', '갑상선', '복부', '순환기', '초음파'] },
    ];

    const PAGE_SIZE = 10;
    const state = {
      meta: null,
      activeCatSlug: 'mri',
      activeDept: 'mri',
      sido: INIT_SIDO || '110000',
      sggu: INIT_SGGU || 'ALL',
      sgguName: '',
      item: INIT_ITEM || '',
      qty: 1,
      signalFilter: 'all',
      sortBy: 'priceAsc',
      searchQuery: '',
      compareIds: [],
      visibleCount: PAGE_SIZE,
      userInteracted: Boolean(INIT_ITEM || INIT_HOSPITAL_YKIHO),
      deptPickerOpen: false,
      pendingSubSelect: false,
      searchDirty: false,
      mode: INIT_HOSPITAL_YKIHO ? 'hospital' : 'item',
      hospSearchList: [],
      hospDetail: null,
      hospFilterQuery: '',
      pwaNudgeShown: false,
      data: null,
    };

    const fmtWon = (n) => Math.round(Number(n) || 0).toLocaleString('ko-KR') + '원';
    function cleanHospitalName(raw = '') {
      const s = String(raw || '').trim();
      let cleaned = s
        .replace(/^(학교법인|의료법인|사회복지법인|재단법인|사단법인|주식회사|유한회사)\\s*/g, '')
        .replace(/^[가-힣A-Za-z0-9()·\\-]*?(의료재단|의료원재단|학원|복지재단|재단법인|법인)\\s*/g, '')
        .trim();
      return cleaned.length >= 3 ? cleaned : s;
    }

    function formatReadableItemName(rawNm = '') {
      const parts = String(rawNm || '').split('/').map((p) => p.trim()).filter(Boolean);
      if (parts.length <= 1) return rawNm;
      const head = parts[0];
      const rest = parts.slice(1).join(' · ');
      if (head.includes('예방접종')) return rest;
      if (head.includes('자기공명영상')) return (head.includes('특수') ? '[특수 MRI] ' : 'MRI · ') + rest;
      if (head.includes('초음파')) return '초음파 · ' + rest;
      if (head.includes('치과의 보철료') || head.includes('치과 처치')) return rest;
      if (head.includes('이학요법료')) return rest;
      if (head.includes('제증명수수료')) return '서류 · ' + rest;
      if (head.includes('상급병실료')) return '병실 · ' + rest;
      if (head.includes('치료재료')) return rest;
      return rest || rawNm;
    }

    function showToast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.remove('hidden');
      clearTimeout(window.__t);
      window.__t = setTimeout(() => t.classList.add('hidden'), 2400);
    }

    function buildCleanStatePath() {
      const popTab = POPULAR_TABS.find((t) => t.defaultCode === state.item || ('ALL:' + t.slug) === state.item);
      const sidoObj = SIDO_LIST.find((s) => s.cd === state.sido);
      if (popTab && sidoObj && sidoObj.slug) {
        let p = '/price/' + popTab.slug + '/' + sidoObj.slug;
        if (state.sggu && state.sggu !== 'ALL' && state.sgguName) {
          p += '/' + encodeURIComponent(state.sgguName);
        }
        return p;
      }
      let p = '/' + encodeURIComponent(state.sido) + '/' + encodeURIComponent(state.item || 'HE1130000');
      if (state.sggu && state.sggu !== 'ALL') p += '?sggu=' + encodeURIComponent(state.sggu);
      return p;
    }

    function syncUrlWithState(data) {
      if (!state.userInteracted) return;
      if (window.history && window.history.replaceState && state.sido && state.item) {
        const nextUrl = buildCleanStatePath();
        const curFull = window.location.pathname + window.location.search;
        if (curFull !== nextUrl) window.history.replaceState(null, '', nextUrl);
      }
      if (data?.item?.npay_kor_nm) {
        const regTxt = state.sgguName ? (data.sidoName + ' ' + state.sgguName) : data.sidoName;
        document.title = regTxt + ' ' + data.item.npay_kor_nm + ' 비급여 가격 비교 · 얼마케어';
      }
    }

    (function hideInstallIfStandalone() {
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
      if (isStandalone) {
        const btn = document.getElementById('openInstallModalBtn');
        if (btn) btn.classList.add('hidden');
      }
    })();

    const deptModalState = { step: 1, deptId: '', subGroup: '', query: '' };

    function classifySubGroup(dept, rawNm = '') {
      const nm = String(rawNm || '');
      if (dept === 'mri') {
        if (nm.includes('특수')) return '특수 MRI 검사';
        if (['뇌', '두경부', '안면', '부비동', '안와', '측두'].some((k) => nm.includes(k))) return '뇌 · 머리 · 얼굴 MRI';
        if (['척추', '경추', '흉추', '요천추', '전척추'].some((k) => nm.includes(k))) return '척추 (목 · 허리 · 전척추) MRI';
        if (['관절', '근골격', '슬관절', '견관절', '고관절', '수부', '족부', '팔', '다리'].some((k) => nm.includes(k))) return '관절 (무릎 · 어깨 · 손 · 발) MRI';
        if (['흉부', '복부', '골반', '심장', '유방', '전립선'].some((k) => nm.includes(k))) return '흉부 · 복부 · 골반 MRI';
        return '기타 MRI · 영상검사';
      }
      if (dept === 'dental') {
        if (nm.includes('임플란트')) return '치과 임플란트';
        if (['크라운', '보철', '틀니', '의치'].some((k) => nm.includes(k))) return '크라운 · 보철 · 틀니';
        if (['교정', '보장구'].some((k) => nm.includes(k))) return '치아교정 · 장치';
        if (['레진', '인레이', '온레이', '충치', '광중합'].some((k) => nm.includes(k))) return '충치 · 레진 · 인레이';
        return '기타 치과 진료 · 검사';
      }
      if (dept === 'vaccine') {
        if (['인플루엔자', '독감'].some((k) => nm.includes(k))) return '독감 (인플루엔자) 백신';
        if (nm.includes('대상포진')) return '대상포진 백신';
        if (['파필로마', '가다실', '서바릭스', '자궁경부'].some((k) => nm.includes(k))) return '자궁경부암 (HPV) 백신';
        if (['폐렴', '간염', '수막구균', '파상풍', '로타'].some((k) => nm.includes(k))) return '폐렴 · 간염 · 수막구균 등';
        return '기타 예방접종 · 검사';
      }
      if (dept === 'ortho') {
        if (['도수치료', '체외충격파', '증식치료', '이학요법'].some((k) => nm.includes(k))) return '도수 · 체외충격파 · 증식치료';
        if (nm.includes('치료재료')) return '관절 · 척추 치료재료';
        return '기타 정형외과 · 통증 시술';
      }
      if (dept === 'checkup') {
        if (nm.includes('진단초음파')) return '진단 초음파 (복부·갑상선·심장 등)';
        if (nm.includes('초음파')) return '특수 · 유도 초음파';
        if (nm.includes('기능 검사') || nm.includes('기능검사')) return '신경 · 근골 · 기능 검사';
        if (['검체검사', '병리검사'].some((k) => nm.includes(k))) return '혈액 · 검체 · 유전자 검사';
        if (nm.includes('교육상담')) return '질병 교육 · 상담료';
        return '내시경 · 수면 · 기타 검사';
      }
      if (dept === 'eye') {
        if (['인공수정체', '백내장', '다초점'].some((k) => nm.includes(k))) return '백내장 · 다초점 인공수정체';
        if (['굴절교정', '렌즈', '라식', '라섹', '시력교정', '각막'].some((k) => nm.includes(k))) return '시력교정 · 드림렌즈 (라식·라섹)';
        if (nm.includes('시기능') || nm.includes('검사')) return '안과 정밀 검사';
        return '기타 안과 치료재료 · 시술';
      }
      if (dept === 'room_doc') {
        if (['상급병실', '1인실', '2인실', '3인실', '특실'].some((k) => nm.includes(k))) return '상급병실료 (1인실 · 특실)';
        return '진단서 · 소견서 · 제증명 서류';
      }
      if (dept === 'oriental') {
        if (nm.includes('검사')) return '한방 검사료';
        return '추나 · 약침 · 한방 시술';
      }
      if (dept === 'obgyn') {
        if (nm.includes('보조생식')) return '난임 · 보조생식술';
        if (nm.includes('초음파')) return '산부인과 · 유방 초음파';
        if (nm.includes('인체조직')) return '인체조직 · 이식재';
        return '여성 · 산과 시술 및 치료재료';
      }
      if (nm.includes('모발이식')) return '모발이식 (탈모)';
      if (nm.includes('순환기') || nm.includes('신경') || nm.includes('피부')) return '혈관 · 신경 · 피부 시술';
      if (nm.includes('치료재료')) return '수술용 치료재료';
      return '기타 수술 · 주사 · 정신요법';
    }

    function openDeptModal(initialDeptId = '') {
      deptModalState.query = '';
      const qIn = document.getElementById('deptModalSearchInput');
      const qClr = document.getElementById('deptModalSearchClear');
      if (qIn) qIn.value = '';
      if (qClr) qClr.classList.add('hidden');
      if (initialDeptId) {
        deptModalState.step = 2;
        deptModalState.deptId = initialDeptId;
        deptModalState.subGroup = '';
      } else {
        deptModalState.step = 1;
        deptModalState.deptId = '';
        deptModalState.subGroup = '';
      }
      document.getElementById('deptModal').classList.remove('hidden');
      renderDeptModal();
    }

    function closeDeptModal() {
      document.getElementById('deptModal').classList.add('hidden');
    }

    function renderDeptModal() {
      const items = state.meta?.items || [];
      const bc = document.getElementById('deptModalBreadcrumb');
      const body = document.getElementById('deptModalBody');
      const q = deptModalState.query.trim().toLowerCase();

      // Instant search inside modal overrides steps
      if (q) {
        const matches = getItemMatches(q);
        bc.innerHTML = '<span class="text-blue-700">"' + q.replace(/</g, '&lt;') + '" 검색 결과 (' + matches.length + '건)</span>';
        if (!matches.length) {
          body.innerHTML = '<div class="py-10 text-center text-sm text-slate-500">일치하는 진료 항목이 없어요. 검색어를 지우고 진료과를 눌러 찾아보세요.</div>';
          return;
        }
        body.innerHTML = matches.map((m) =>
          '<button type="button" data-modal-pick="' + m.npay_cd + '" data-modal-nm="' + m.npay_kor_nm.replace(/"/g, '&quot;') + '" ' +
          'class="w-full text-left px-4 py-3 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-400 flex items-center justify-between gap-2 transition">' +
            '<span class="text-sm font-bold text-slate-900 break-words">' + formatReadableItemName(m.npay_kor_nm) + '</span>' +
            '<span class="text-xs font-bold text-blue-600 shrink-0">선택 ›</span>' +
          '</button>'
        ).join('');
        body.querySelectorAll('button[data-modal-pick]').forEach((b) => {
          b.addEventListener('click', () => {
            closeDeptModal();
            applySelectedItem(b.getAttribute('data-modal-pick'), b.getAttribute('data-modal-nm'));
          });
        });
        return;
      }

      const deptDef = DEPT_LIST.find((d) => d.id === deptModalState.deptId);

      // Step 1: 10 Major Departments
      if (deptModalState.step === 1 || !deptDef) {
        bc.innerHTML = '<span class="text-blue-700">1단계: 진료과(대분류) 선택</span> <span>›</span> <span>2단계: 세부 진료 선택</span>';
        body.innerHTML = '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
          DEPT_LIST.map((d) => {
            const cnt = items.filter((it) => it.dept === d.id).length;
            const isCur = state.activeDept === d.id;
            return '<button type="button" data-modal-dept="' + d.id + '" ' +
              'class="text-left p-3.5 rounded-2xl border transition flex items-center justify-between gap-2 ' +
              (isCur ? 'bg-blue-50/70 border-blue-400' : 'bg-white border-slate-200 hover:border-blue-400 hover:bg-blue-50/40') + '">' +
              '<div class="min-w-0">' +
                '<div class="text-sm sm:text-base font-extrabold text-slate-900">' + d.label + '</div>' +
                '<div class="text-xs text-slate-500 mt-0.5">' + cnt + '개 항목 통합 비교</div>' +
              '</div>' +
              '<span class="text-sm font-bold text-blue-600 shrink-0">›</span>' +
            '</button>';
          }).join('') + '</div>';
        body.querySelectorAll('button[data-modal-dept]').forEach((b) => {
          b.addEventListener('click', () => {
            const pickedDeptId = b.getAttribute('data-modal-dept');
            state.userInteracted = true;
            state.pendingSubSelect = false;
            state.activeDept = pickedDeptId;
            state.activeCatSlug = '';
            state.item = 'GRP:' + pickedDeptId + '|ALL';
            state.compareIds = [];
            state.visibleCount = PAGE_SIZE;
            closeDeptModal();
            renderPopularChips();
            renderQuickOptions();
            markSearchDirty('cat');
          });
        });
        return;
      }

      const deptItems = items.filter((it) => it.dept === deptDef.id);

      // Step 2 (Final Step): Sub-groups inside selected department -> picking selects the entire group!
      bc.innerHTML =
        '<button type="button" id="bcToStep1" class="hover:text-blue-700 underline">진료과 전체</button>' +
        '<span>›</span><span class="text-blue-700">' + deptDef.label + ' (세부 진료 선택)</span>';
      const groupMap = {};
      deptItems.forEach((it) => {
        const g = classifySubGroup(deptDef.id, it.npay_kor_nm);
        if (!groupMap[g]) groupMap[g] = [];
        groupMap[g].push(it);
      });
      const groups = Object.entries(groupMap).sort((a, b) => b[1].length - a[1].length);

      body.innerHTML =
        '<div class="flex flex-wrap items-center justify-between gap-2 pb-1">' +
          '<button type="button" id="deptBackTo1Btn" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700">← 진료과 다시 고르기</button>' +
          '<button type="button" id="deptSelectAllBtn" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-extrabold text-white shadow-sm">이 진료과 전체 선택 (' + deptItems.length + '개 통합)</button>' +
        '</div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
        groups.map(([gName, gList]) => {
          const grpKey = 'GRP:' + deptDef.id + '|' + gName;
          const active = state.item === grpKey;
          return '<button type="button" data-modal-sub="' + gName.replace(/"/g, '&quot;') + '" ' +
            'class="text-left p-3.5 rounded-2xl border flex items-center justify-between gap-2 transition ' +
            (active ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-500/30' : 'bg-white hover:bg-blue-50/50 border-slate-200 hover:border-blue-400') + '">' +
              '<div class="min-w-0">' +
                '<div class="text-sm sm:text-base font-extrabold text-slate-900">' + (active ? '✓ ' : '') + gName + '</div>' +
                '<div class="text-xs text-slate-500 mt-0.5">관련 ' + gList.length + '개 항목 통합 비교</div>' +
              '</div>' +
              '<span class="text-xs font-extrabold text-blue-600 shrink-0">선택 ›</span>' +
            '</button>';
        }).join('') + '</div>';

      const pickDeptGroup = (subName) => {
        state.userInteracted = true;
        state.pendingSubSelect = false;
        state.activeDept = deptDef.id;
        state.activeCatSlug = '';
        state.item = 'GRP:' + deptDef.id + '|' + subName;
        state.compareIds = [];
        state.visibleCount = PAGE_SIZE;
        closeDeptModal();
        renderPopularChips();
        renderQuickOptions();
        markSearchDirty('sub');
      };

      const back1 = () => { deptModalState.step = 1; deptModalState.subGroup = ''; renderDeptModal(); };
      document.getElementById('bcToStep1')?.addEventListener('click', back1);
      document.getElementById('deptBackTo1Btn')?.addEventListener('click', back1);
      document.getElementById('deptSelectAllBtn')?.addEventListener('click', () => pickDeptGroup('ALL'));
      body.querySelectorAll('button[data-modal-sub]').forEach((b) => {
        b.addEventListener('click', () => pickDeptGroup(b.getAttribute('data-modal-sub')));
      });
    }

    function setDeptPickerOpen(open) {
      if (open) openDeptModal('');
      else closeDeptModal();
    }

    async function loadMeta() {
      const sidoSel = document.getElementById('sidoSelect');
      sidoSel.innerHTML = SIDO_LIST.map((s) => '<option value="' + s.cd + '">' + s.nm + '</option>').join('');
      sidoSel.value = state.sido;

      const res = await fetch('/api/meta');
      const meta = await res.json();
      state.meta = meta;

      document.getElementById('liveProofBadge').textContent =
        '전국 병원급 이상 · ' + (meta.items?.length || 0).toLocaleString('ko-KR') + '개 비급여 · ' +
        (meta.totals?.hospitals || 0).toLocaleString('ko-KR') + '개 병원';

      const items = meta.items || [];
      if (state.item) {
        const found = items.find((i) => i.npay_cd === state.item);
        const byQuick = POPULAR_TABS.find((t) => t.quickOptions.some((q) => q.code === state.item));
        if (byQuick) {
          state.activeCatSlug = byQuick.slug;
          state.activeDept = byQuick.dept;
        } else if (found) {
          state.activeDept = found.dept || 'mri';
          state.activeCatSlug = POPULAR_TABS.some((t) => t.slug === found.item_slug) ? found.item_slug : '';
        }
      } else {
        state.activeDept = 'mri';
        state.activeCatSlug = 'mri';
        state.item = 'HE1130000';
      }

      renderPopularChips();
      renderQuickOptions();
      renderDeptSelect();
      renderItemSelect(false);
      updateFinalSearchButton();
      await loadPrices();
      updateFinalSearchButton();
    }

    function renderPopularChips() {
      const el = document.getElementById('popularChips');
      const chipsHtml = POPULAR_TABS.map((c) => {
        const active = state.activeCatSlug === c.slug;
        return '<button type="button" data-cat="' + c.slug + '" class="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition ' +
          (active ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100') + '">' +
          c.label + '</button>';
      }).join('');
      const deptToggleHtml = '<button type="button" id="toggleDeptPickerBtn" class="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 transition">' +
        '📂 전체 진료과 찾기 (' + (state.meta?.items?.length || 753) + ') ↗</button>';
      el.innerHTML = chipsHtml + deptToggleHtml;

      el.querySelectorAll('button[data-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slug = btn.getAttribute('data-cat');
          const tab = POPULAR_TABS.find((t) => t.slug === slug);
          if (!tab) return;
          state.userInteracted = true;
          state.activeCatSlug = slug;
          state.activeDept = tab.dept;
          state.pendingSubSelect = false;
          state.item = 'ALL:' + slug;
          renderPopularChips();
          renderQuickOptions(true);
          markSearchDirty('cat');
        });
      });
      const toggleBtn = document.getElementById('toggleDeptPickerBtn');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => openDeptModal(''));
      }
    }

    const SUB_TITLES = {
      dosu: '도수·통증 세부 치료를 선택해 주세요',
      mri: 'MRI 촬영 부위를 선택해 주세요',
      implant: '임플란트 보철 재료를 선택해 주세요',
      shingles: '대상포진 백신 종류를 선택해 주세요',
      flu: '독감(백신) 제품 종류를 선택해 주세요',
      ultrasound: '초음파 검사 부위를 선택해 주세요',
    };
    function renderQuickOptions(highlight = false) {
      const wrap = document.getElementById('quickOptionsWrap');
      const listEl = document.getElementById('quickOptionsList');
      const titleEl = document.getElementById('quickOptionsTitle');
      const tab = POPULAR_TABS.find((t) => t.slug === state.activeCatSlug);
      if (!tab || !tab.quickOptions || !tab.quickOptions.length) {
        wrap.classList.add('hidden');
        return;
      }
      wrap.classList.remove('hidden');
      wrap.className = state.pendingSubSelect
        ? 'rounded-xl bg-blue-50/90 border-2 border-blue-400 px-3 py-2.5 space-y-2 transition-all'
        : 'rounded-xl bg-slate-50 border border-slate-200/90 px-3 py-2 space-y-1.5 transition-all';
      if (highlight) {
        wrap.classList.remove('result-flash');
        void wrap.offsetWidth;
        wrap.classList.add('result-flash');
      }
      if (titleEl) {
        const baseTitle = SUB_TITLES[tab.slug] || (tab.label + ' 세부 종류를 선택해 주세요');
        titleEl.textContent = state.pendingSubSelect
          ? (baseTitle + ' (잘 모르시면 "전체 보기")')
          : baseTitle.replace('를 선택해 주세요', ' 선택').replace('을 선택해 주세요', ' 선택');
      }
      const allCode = 'ALL:' + tab.slug;
      const allActive = !state.pendingSubSelect && state.item === allCode;
      const allBtnHtml = '<button type="button" data-opt-code="' + allCode + '" class="px-2.5 py-1 rounded-lg text-xs font-extrabold border shrink-0 transition ' +
        (allActive ? 'bg-orange-100 text-orange-900 border-orange-500 ring-1 ring-orange-400/40 shadow-sm' : 'bg-white text-slate-700 border-slate-300 hover:border-orange-300 hover:text-orange-700') + '">' +
        (allActive ? '✓ ' : '') + '전체 보기</button>';

      const optsHtml = tab.quickOptions.map((opt) => {
        const active = !state.pendingSubSelect && state.item === opt.code;
        return '<button type="button" data-opt-code="' + opt.code + '" class="px-2.5 py-1 rounded-lg text-xs font-bold border shrink-0 transition ' +
          (active ? 'bg-orange-100 text-orange-900 border-orange-500 ring-1 ring-orange-400/40 font-extrabold shadow-sm' : 'bg-white text-slate-700 border-slate-300 hover:border-orange-300 hover:text-orange-700') + '">' +
          (active ? '✓ ' : '') + opt.label + '</button>';
      }).join('');
      listEl.innerHTML = allBtnHtml + optsHtml;

      listEl.querySelectorAll('button[data-opt-code]').forEach((b) => {
        b.addEventListener('click', () => {
          state.userInteracted = true;
          state.pendingSubSelect = false;
          state.item = b.getAttribute('data-opt-code');
          state.compareIds = [];
          state.visibleCount = PAGE_SIZE;
          renderQuickOptions(false);
          renderItemSelect(false);
          markSearchDirty('sub');
        });
      });

    }

    function renderDeptSelect() {}
    function renderItemSelect() {}

    function renderSgguSelect(sgguList) {
      const list = (sgguList || []).filter((g) => g && g.cd && g.nm && g.nm !== '전체');
      const sel = document.getElementById('sgguSelect');
      sel.innerHTML = '<option value="ALL">시·군·구 전체 (' + list.length + '곳)</option>' +
        list.map((g) => '<option value="' + g.cd + '">' + g.nm + '</option>').join('');
      if (state.sggu !== 'ALL' && !list.some((g) => g.cd === state.sggu)) {
        state.sggu = 'ALL';
        state.sgguName = '';
      }
      sel.value = state.sggu;
      const found = list.find((g) => g.cd === state.sggu);
      state.sgguName = found ? found.nm : '';
    }

    let priceReqSeq = 0;
    let priceAbortCtrl = null;
    function syncSeoSummaryVisibility() {
      const seoSec = document.getElementById('seoLandingSummary');
      if (!seoSec) return;
      const matchesInitial =
        state.mode === 'item' &&
        (!INIT_ITEM || state.item === INIT_ITEM) &&
        (!INIT_SIDO || state.sido === INIT_SIDO) &&
        ((INIT_SGGU || 'ALL') === (state.sggu || 'ALL'));
      seoSec.classList.toggle('hidden', !matchesInitial);
    }

    function scrollAndFlash(targetId, flashId) {
      const target = document.getElementById(targetId);
      if (target) {
        const y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - 74);
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
      const flashEl = document.getElementById(flashId || targetId);
      if (flashEl) {
        flashEl.classList.remove('result-flash');
        void flashEl.offsetWidth;
        flashEl.classList.add('result-flash');
      }
      const listEl = document.getElementById('hospitalList');
      if (targetId === 'itemResultsContainer' && listEl) {
        listEl.classList.remove('result-fade');
        void listEl.offsetWidth;
        listEl.classList.add('result-fade');
      }
    }

    function getCurrentAllViewInfo() {
      if (state.item && state.item.startsWith('GRP:')) {
        const raw = state.item.slice(4);
        const sep = raw.indexOf('|');
        const deptId = sep >= 0 ? raw.slice(0, sep) : raw;
        const subName = sep >= 0 ? raw.slice(sep + 1) : 'ALL';
        if (subName !== 'ALL') {
          const deptObj = DEPT_LIST.find((x) => x.id === deptId);
          const deptNm = deptObj ? deptObj.label.replace(/^[^가-힣a-zA-Z]+/, '').trim() : '선택 진료과';
          return { kind: 'dept', deptId, label: deptNm + ' 전체 보기', targetItem: 'GRP:' + deptId + '|ALL' };
        }
        return null;
      }
      const tab = POPULAR_TABS.find((t) =>
        state.item === 'ALL:' + t.slug ||
        (t.quickOptions || []).some((q) => q.code === state.item)
      ) || POPULAR_TABS.find((t) => t.slug === state.activeCatSlug);
      if (tab && state.item !== ('ALL:' + tab.slug)) {
        return { kind: 'popular', tab, label: tab.label + ' 전체 보기', targetItem: 'ALL:' + tab.slug };
      }
      return null;
    }

    window.switchToCurrentCatAll = function() {
      const info = getCurrentAllViewInfo();
      if (!info) return;
      state.userInteracted = true;
      state.pendingSubSelect = false;
      state.searchDirty = false;
      state.visibleCount = PAGE_SIZE;
      if (info.kind === 'popular') {
        state.activeCatSlug = info.tab.slug;
        state.activeDept = info.tab.dept;
        state.item = info.targetItem;
      } else {
        state.activeCatSlug = '';
        state.activeDept = info.deptId;
        state.item = info.targetItem;
      }
      renderPopularChips();
      renderQuickOptions(false);
      updateFinalSearchButton();
      loadPrices(true);
    };

    function buildDelayOrEmptyCardHtml(isDelay) {
      const curTab = POPULAR_TABS.find((t) => t.slug === state.activeCatSlug);
      const canOfferAll = curTab && state.item !== ('ALL:' + curTab.slug);
      const rawSubTitle = curTab ? (SUB_TITLES[curTab.slug] || (curTab.label + ' 세부 종류')) : '';
      const subNameClean = rawSubTitle.replace(/를 선택해 주세요|을 선택해 주세요/g, '').trim();
      const titleMsg = isDelay
        ? '심평원 공식 서버 응답이 잠시 지연되고 있어요.'
        : '선택한 세부 항목의 공개 병원이 아직 없어요.';
      const subMsg = canOfferAll
        ? ('잠시 후 다시 시도하시거나, 위 <strong>"' + subNameClean + '"</strong>의 <strong>"전체 보기"</strong>를 눌러 조회해 보세요.')
        : '잠시 후 다시 조회하시거나, 지역을 <strong>시·군·구 전체</strong>로 넓혀서 확인해 보세요.';
      const allBtn = canOfferAll
        ? ('<button type="button" onclick="switchToCurrentCatAll()" class="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-extrabold shadow-sm">' + curTab.label + ' "전체 보기"로 조회</button>')
        : '';
      const retryBtnClass = canOfferAll
        ? 'px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs sm:text-sm font-bold'
        : 'px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold';
      const sidoOpt = (state.meta?.sidos || []).find((s) => s.code === state.sido);
      const sidoLabel = sidoOpt ? sidoOpt.name : (state.data?.sidoName || '');
      const curRegionTxt = (state.sggu && state.sggu !== 'ALL' && state.sgguName)
        ? (sidoLabel + ' ' + state.sgguName).trim()
        : (sidoLabel ? (sidoLabel + ' 전체') : '선택 지역');
      const curItemTxt = getFriendlyItemTitle();
      return '<div class="md:col-span-2 bg-white rounded-2xl p-6 sm:p-7 text-center border ' + (isDelay ? 'border-amber-200' : 'border-slate-200') + ' space-y-3">' +
        '<div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">📍 ' + curRegionTxt + ' · ' + curItemTxt + '</div>' +
        '<div class="text-base font-extrabold text-slate-900">' + titleMsg + '</div>' +
        '<div class="text-xs sm:text-sm text-slate-600 leading-relaxed break-keep">' + subMsg + '</div>' +
        '<div class="flex flex-wrap items-center justify-center gap-2 pt-1">' +
          allBtn +
          '<button type="button" onclick="loadPrices(true)" class="' + retryBtnClass + '">잠시 후 다시 조회하기</button>' +
        '</div>' +
      '</div>';
    }

    function setFinalSearchLoading(isLoading) {
      const btn = document.getElementById('runFinalSearchBtn');
      const idleEl = document.getElementById('runFinalSearchIdle');
      const loadEl = document.getElementById('runFinalSearchLoading');
      if (!btn || !idleEl || !loadEl) return;
      btn.disabled = !!isLoading;
      idleEl.classList.toggle('hidden', !!isLoading);
      loadEl.classList.toggle('hidden', !isLoading);
    }

    async function loadPrices(shouldScroll = false) {
      if (!state.item) return;
      syncSeoSummaryVisibility();
      const mySeq = ++priceReqSeq;
      if (shouldScroll) setFinalSearchLoading(true);
      if (priceAbortCtrl) { try { priceAbortCtrl.abort(); } catch (e) {} }
      priceAbortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;

      const listEl = document.getElementById('hospitalList');
      document.getElementById('loadMoreWrap').classList.add('hidden');
      listEl.innerHTML =
        '<div class="md:col-span-2 bg-white rounded-2xl p-8 text-center border border-slate-200 space-y-2">' +
          '<div class="inline-block w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>' +
          '<div class="text-base font-extrabold text-slate-800">' + (state.sgguName ? (state.sgguName + ' 병원 데이터를 불러오고 있어요...') : '심평원 공식 데이터를 불러오고 있어요...') + '</div>' +
          '<div class="text-sm text-slate-500">최초 조회 지역은 약 2~5초 걸리며, 이후부터는 0.1초 만에 바로 열립니다.</div>' +
        '</div>';

      let timedOut = false;
      const reqTimer = setTimeout(() => {
        timedOut = true;
        if (priceAbortCtrl) { try { priceAbortCtrl.abort(); } catch (e) {} }
      }, 10000);
      try {
        let apiUrl = '/api/prices?sido=' + encodeURIComponent(state.sido) + '&item=' + encodeURIComponent(state.item);
        if (state.sggu && state.sggu !== 'ALL') apiUrl += '&sggu=' + encodeURIComponent(state.sggu);
        const fetchOpts = priceAbortCtrl ? { signal: priceAbortCtrl.signal } : {};
        const res = await fetch(apiUrl, fetchOpts);
        clearTimeout(reqTimer);
        const data = await res.json();
        if (mySeq !== priceReqSeq) return;
        state.data = data;
        state.lastSearchedSggu = state.sggu || 'ALL';
        state.lastSearchedSgguName = state.sgguName || '';
        state.lastSearchedItemLabel = getFriendlyItemTitle();
        state.qty = data.guide?.defaultQty || 1;
        state.compareIds = [];
        state.visibleCount = PAGE_SIZE;

        const badge = document.getElementById('cacheStatusBadge');
        if (data.source === 'live') {
          badge.textContent = '🌐 방금 최신 자료 반영 · 심평원 공식';
          badge.className = 'text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full';
        } else if (data.source === 'cache') {
          badge.textContent = '⚡ 즉시 조회 · 심평원 공식 자료';
          badge.className = 'text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full';
        } else if (data.source === 'error') {
          badge.textContent = '⚠️ 심평원 서버 잠시 혼잡';
          badge.className = 'text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full';
        }

        renderSgguSelect(data.sgguList || []);
        syncUrlWithState(data);
        renderPrices();
        if (shouldScroll) {
          scrollAndFlash('hospitalList', 'hospitalList');
        }
      } catch (e) {
        clearTimeout(reqTimer);
        if (mySeq !== priceReqSeq) return;
        if (e && e.name === 'AbortError' && !timedOut) return;
        listEl.innerHTML = buildDelayOrEmptyCardHtml(true);
        if (shouldScroll) {
          scrollAndFlash('hospitalList', 'hospitalList');
        }
      } finally {
        clearTimeout(reqTimer);
        if (mySeq === priceReqSeq) setFinalSearchLoading(false);
      }
    }

    function renderPrices() {
      const d = state.data;
      if (!d) return;
      const g = d.guide;
      const matchedTab = POPULAR_TABS.find((t) => d.item?.item_slug === t.slug);
      const shortCat = matchedTab ? matchedTab.label : ((d.item?.npay_kor_nm || '').split('/')[0].slice(0, 14) || '비급여');
      document.getElementById('aiBadgeLabel').textContent = shortCat + ' · AI 쉽게 풀이';
      document.getElementById('aiCodeTag').textContent = d.item?.npay_cd ? ('코드 ' + d.item.npay_cd) : '';
      document.getElementById('aiOfficialName').textContent = d.item ? d.item.npay_kor_nm : '';
      document.getElementById('aiSummary').textContent = g.summary;
      document.getElementById('aiTip').textContent = '💡 ' + g.tip;

      const isFallback = Boolean(d.fallbackUsed);
      const baseHospitals = isFallback
        ? (d.hospitals || [])
        : (d.hospitals || []).filter((h) => state.sggu === 'ALL' || h.sggu_cd === state.sggu || (state.sgguName && h.sggu_nm === state.sgguName));

      const amts = baseHospitals.map((h) => Number(h.cur_amt)).filter((n) => n > 0).sort((a, b) => a - b);
      const s = {
        min: amts.length ? amts[0] : 0,
        max: amts.length ? amts[amts.length - 1] : 0,
        avg: amts.length ? Math.round(amts.reduce((a, b) => a + b, 0) / amts.length) : 0,
        median: amts.length ? amts[Math.floor(amts.length / 2)] : 0,
      };

      const regionTitle = (state.sggu === 'ALL' || (isFallback && d.fallbackScope !== 'sggu')) ? (d.sidoName + ' 전체') : (d.sidoName + ' ' + (state.sgguName || ''));
      let currentItemShort = '';
      if (d.isGroupAll) {
        currentItemShort = (matchedTab ? matchedTab.label : shortCat) + ' 전체';
      } else {
        const qOpt = matchedTab?.quickOptions?.find((q) => q.code === d.item?.npay_cd);
        currentItemShort = qOpt ? ((matchedTab.label === qOpt.label) ? qOpt.label : (matchedTab.label + ' · ' + qOpt.label)) : formatReadableItemName(d.item?.npay_kor_nm || '');
      }
      document.getElementById('statsTitle').textContent = regionTitle + (currentItemShort ? (' · ' + currentItemShort) : '') + ' 시세';
      document.getElementById('statsSubtitle').textContent = baseHospitals.length + '곳 기준 · 1' + g.unit + ' 단가';
      document.getElementById('priceSpread').textContent = amts.length ? ('최대 ' + fmtWon(s.max - s.min) + ' 차이') : '-';
      document.getElementById('minPriceVal').textContent = amts.length ? fmtWon(s.min) : '-';
      document.getElementById('medianPriceVal').textContent = amts.length ? fmtWon(s.median) : '-';
      document.getElementById('maxPriceVal').textContent = amts.length ? fmtWon(s.max) : '-';

      const avgPct = s.max === s.min ? 50 : Math.max(12, Math.min(88, ((s.avg - s.min) / (s.max - s.min)) * 100));
      document.getElementById('avgMarker').style.left = avgPct + '%';
      document.getElementById('avgMarkerLabel').textContent = amts.length ? ('평균 ' + fmtWon(s.avg)) : '평균 -';

      const slider = document.getElementById('qtySlider');
      slider.max = String(g.maxQty || 10);
      slider.value = String(state.qty);
      document.getElementById('qtyDisplay').textContent = state.qty + g.unit;
      document.getElementById('calcAvgTotal').textContent = amts.length ? fmtWon(s.avg * state.qty) : '-';
      document.getElementById('calcMinTotal').textContent = amts.length ? fmtWon(s.min * state.qty) : '-';
      document.getElementById('calcSaveTotal').textContent = amts.length ? ('-' + fmtWon((s.avg - s.min) * state.qty)) : '-';
      document.getElementById('calcSummaryInline').textContent = amts.length
        ? (state.qty + g.unit + ' 기준 · 최저 ' + fmtWon(s.min * state.qty) + ' (최대 ' + fmtWon((s.avg - s.min) * state.qty) + ' 절약)')
        : (state.qty + g.unit + ' 기준');

      const presetsEl = document.getElementById('qtyPresets');
      presetsEl.innerHTML = (g.presets || [1, 5, 10]).map((p) => {
        const active = p === state.qty;
        return '<button type="button" data-preset="' + p + '" class="px-2.5 py-1 rounded-lg text-xs font-bold ' +
          (active ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700') + '">' + p + g.unit + ' 기준</button>';
      }).join('');
      presetsEl.querySelectorAll('button[data-preset]').forEach((b) => {
        b.addEventListener('click', () => { state.qty = Number(b.getAttribute('data-preset')); renderPrices(); });
      });

      document.querySelectorAll('.signal-btn').forEach((btn) => {
        const sig = btn.getAttribute('data-signal');
        btn.className = sig === state.signalFilter
          ? 'signal-btn px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold bg-slate-900 text-white shrink-0'
          : 'signal-btn px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-white border border-slate-300 text-slate-800 shrink-0';
      });

      document.querySelectorAll('.sort-btn').forEach((btn) => {
        const val = btn.getAttribute('data-sort');
        btn.className = val === state.sortBy
          ? 'sort-btn px-3 h-8 rounded-lg text-xs sm:text-sm font-bold bg-blue-600 text-white transition'
          : 'sort-btn px-3 h-8 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 transition';
      });

      let enriched = baseHospitals.map((h) => {
        const diffPct = s.avg ? Math.round(((h.cur_amt - s.avg) / s.avg) * 100) : 0;
        const signal = diffPct <= -10 ? 'green' : diffPct >= 10 ? 'red' : 'yellow';
        const total = h.cur_amt * state.qty;
        return { ...h, diffPct, signal, total };
      });

      let filtered = enriched.filter((h) => {
        if (state.signalFilter !== 'all' && h.signal !== state.signalFilter) return false;
        const q = state.searchQuery.trim().toLowerCase();
        if (q && !(h.yadm_nm.toLowerCase().includes(q) || (h.sggu_nm || '').toLowerCase().includes(q))) return false;
        return true;
      });
      if (state.sortBy === 'priceDesc') filtered.sort((a, b) => b.cur_amt - a.cur_amt);
      else filtered.sort((a, b) => a.cur_amt - b.cur_amt);

      const listEl = document.getElementById('hospitalList');
      const loadMoreWrap = document.getElementById('loadMoreWrap');

      if (!filtered.length) {
        loadMoreWrap.classList.add('hidden');
        listEl.innerHTML = buildDelayOrEmptyCardHtml(Boolean(d.apiError));
      } else {
        const visibleList = filtered.slice(0, state.visibleCount);
        const remaining = filtered.length - visibleList.length;

        const searchedSggu = state.lastSearchedSggu || state.sggu || 'ALL';
        const searchedSgguName = state.lastSearchedSgguName || state.sgguName || '';
        const queriedRegion = (searchedSggu !== 'ALL' && searchedSgguName)
          ? (d.sidoName + ' ' + searchedSgguName)
          : (d.sidoName + ' 전체');
        const queriedItem = state.lastSearchedItemLabel || getFriendlyItemTitle();
        const countLabel = filtered.length === baseHospitals.length
          ? ('총 ' + filtered.length + '곳')
          : (baseHospitals.length + '곳 중 ' + filtered.length + '곳');
        const allViewInfo = d.isGroupAll ? null : getCurrentAllViewInfo();
        const allViewBtnBlue = allViewInfo
          ? ('<button type="button" onclick="switchToCurrentCatAll()" class="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-blue-300 text-blue-700 font-extrabold text-xs shrink-0 whitespace-nowrap">' + allViewInfo.label + '</button>')
          : '';
        const allViewBtnAmber = allViewInfo
          ? ('<button type="button" onclick="switchToCurrentCatAll()" class="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 text-amber-800 font-extrabold text-xs shrink-0 whitespace-nowrap">' + allViewInfo.label + '</button>')
          : '';

        let noticeHtml = '';
        if (isFallback) {
          const fbScopePrefix = (d.fallbackScope === 'sggu' && searchedSggu !== 'ALL')
            ? (queriedRegion + ' 전체')
            : (d.sidoName + ' 전체');
          const fbTargetTxt = d.fallbackCatLabel
            ? (fbScopePrefix + ' ' + d.fallbackCatLabel + ' ' + baseHospitals.length + '곳')
            : (fbScopePrefix + ' ' + baseHospitals.length + '곳');
          const sidoBtnHtml = searchedSggu !== 'ALL'
            ? '<button type="button" id="expandToSidoBtn" class="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-xs shrink-0 whitespace-nowrap shadow-sm">' + d.sidoName + ' 전체로 전환</button>'
            : '';
          noticeHtml = '<div class="md:col-span-2 bg-orange-50 border-2 border-orange-500 rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm">' +
            '<span class="text-slate-900 font-bold leading-relaxed break-keep"><span class="inline-block px-2 py-0.5 rounded-md bg-orange-600 text-white font-extrabold text-[11px] mr-1.5 align-middle">안내</span><strong class="text-rose-700 font-extrabold">' + queriedRegion + ' · ' + queriedItem + '</strong> 공개된 병원급이 없어 <strong class="text-orange-700 font-extrabold underline decoration-orange-400 decoration-2 underline-offset-2">' + fbTargetTxt + '</strong>을 대신 보여드려요.</span>' +
            '<div class="flex flex-wrap items-center gap-2 shrink-0">' +
              allViewBtnAmber +
              sidoBtnHtml +
            '</div>' +
          '</div>';
        } else if (searchedSggu !== 'ALL' && baseHospitals.length < 3 && (d.totalSidoCount || 0) > baseHospitals.length) {
          noticeHtml = '<div class="md:col-span-2 bg-blue-50/90 border border-blue-200 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs sm:text-sm">' +
            '<span class="text-slate-800 break-keep">📍 <strong>' + queriedRegion + ' · ' + queriedItem + '</strong> 공개된 병원급이 <strong>' + baseHospitals.length + '곳</strong>뿐이에요.</span>' +
            '<div class="flex flex-wrap items-center gap-2 shrink-0">' +
              allViewBtnBlue +
              '<button type="button" id="expandToSidoBtn" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shrink-0 whitespace-nowrap">' +
                d.sidoName + ' 전체 ' + d.totalSidoCount + '곳과 비교하기' +
              '</button>' +
            '</div>' +
          '</div>';
        } else if (d.isGroupAll) {
          noticeHtml = '<div class="md:col-span-2 bg-blue-50/80 border border-blue-200 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-blue-950">' +
            '<span class="break-keep">💡 <strong>' + queriedRegion + ' · ' + queriedItem + '</strong> 조회 결과</span>' +
            '<span class="text-xs font-extrabold text-blue-700 bg-white border border-blue-200 px-2.5 py-0.5 rounded-full shrink-0">' + countLabel + '</span>' +
          '</div>';
        } else {
          noticeHtml = '<div class="md:col-span-2 bg-slate-100/90 border border-slate-200 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-800">' +
            '<span class="break-keep">📍 <strong>' + queriedRegion + ' · ' + queriedItem + '</strong> 조회 결과</span>' +
            '<div class="flex flex-wrap items-center gap-2 shrink-0">' +
              allViewBtnBlue +
              '<span class="text-xs font-extrabold text-blue-700 bg-white border border-blue-200 px-2.5 py-0.5 rounded-full shrink-0">' + countLabel + '</span>' +
            '</div>' +
          '</div>';
        }

        listEl.innerHTML = noticeHtml + visibleList.map((h) => {
          const isCompared = state.compareIds.includes(h.ykiho);
          const badgeStyle = h.signal === 'green' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : h.signal === 'red' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-800 border-amber-200';
          const badgeText = h.signal === 'green' ? h.diffPct + '% 저렴' : h.signal === 'red' ? '+' + h.diffPct + '% 높음' : '평균 ' + (h.diffPct >= 0 ? '+' : '') + h.diffPct + '%';
          const dispName = cleanHospitalName(h.yadm_nm);
          const naverUrl = 'https://map.naver.com/p/search/' + encodeURIComponent((h.sggu_nm || '') + ' ' + dispName);
          const totalLine = state.qty > 1
            ? '<div class="text-[11px] font-extrabold text-blue-700 tabular-nums whitespace-nowrap leading-tight">' + state.qty + g.unit + ' 총 ' + fmtWon(h.total) + '</div>'
            : '';
          const subTagHtml = (d.isGroupAll && h.item_short_label)
            ? '<span class="text-[11px] font-bold text-violet-800 bg-violet-100 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">' + h.item_short_label + '</span>'
            : '';
          return '<article class="bg-white rounded-2xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-sm border ' + (isCompared ? 'border-blue-500 ring-2 ring-blue-500/15' : 'border-slate-200/90') + ' flex flex-col justify-between gap-1">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<div class="flex items-center gap-1.5 min-w-0">' +
                '<span class="text-[11px] font-bold px-2 py-0.5 rounded-full border shrink-0 ' + badgeStyle + '">' + badgeText + '</span>' +
                '<span class="text-[11px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded font-medium shrink-0">' + (h.cl_cd_nm || '병원') + '</span>' +
              '</div>' +
              '<div class="text-right shrink-0 leading-tight">' +
                '<div class="flex items-baseline justify-end gap-1">' +
                  '<span class="text-[11px] text-slate-400">1' + g.unit + '</span>' +
                  '<span class="text-[15px] sm:text-base font-extrabold text-slate-900 tabular-nums whitespace-nowrap">' + fmtWon(h.cur_amt) + '</span>' +
                '</div>' +
                totalLine +
              '</div>' +
            '</div>' +
            '<div class="min-w-0">' +
              '<div class="flex items-center justify-between gap-2">' +
                '<button type="button" data-open-hosp="' + h.ykiho + '" data-hosp-nm="' + h.yadm_nm.replace(/"/g, '&quot;') + '" data-hosp-sido="' + (h.sido_cd || state.sido) + '" class="text-left group min-w-0"><h3 class="text-[14.5px] sm:text-[15px] font-extrabold text-slate-900 group-hover:text-blue-700 leading-snug break-words inline">' + dispName + '</h3><span class="ml-1.5 text-[11px] font-bold text-blue-600 align-middle whitespace-nowrap">가격표 ›</span></button>' +
                '<button type="button" data-copy-hosp="' + h.ykiho + '" data-copy-nm="' + dispName.replace(/"/g, '&quot;') + '" data-copy-amt="' + h.cur_amt + '" data-copy-region="' + (h.sido_nm + ' ' + h.sggu_nm).replace(/"/g, '&quot;') + '" data-copy-diff="' + h.diffPct + '" class="px-2 py-0.5 rounded-lg bg-blue-50 hover:bg-blue-600 border border-blue-200 hover:border-blue-600 text-blue-700 hover:text-white text-[11px] font-extrabold shrink-0 whitespace-nowrap transition">🔗 링크 복사</button>' +
              '</div>' +
              '<div class="flex items-center gap-1.5 mt-0.5 text-xs text-slate-500 min-w-0">' +
                '<span class="truncate">' + h.sido_nm + ' ' + h.sggu_nm + '</span>' +
                subTagHtml +
              '</div>' +
            '</div>' +
            '<div class="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100">' +
              '<a href="' + naverUrl + '" target="_blank" rel="noopener noreferrer" class="flex items-center justify-center py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">N 지도후기</a>' +
              '<a href="https://search.naver.com/search.naver?query=' + encodeURIComponent(dispName + ' 전화번호') + '" target="_blank" rel="noopener noreferrer" class="flex items-center justify-center py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold">전화·정보</a>' +
              '<button type="button" data-compare="' + h.ykiho + '" class="flex items-center justify-center py-1 rounded-lg text-xs font-bold border ' + (isCompared ? 'bg-blue-600 border-blue-600 text-white' : 'bg-blue-50 border-blue-200 text-blue-700') + '">' + (isCompared ? '담김 ✓' : '+ 비교') + '</button>' +
            '</div>' +
          '</article>';
        }).join('');

        if (remaining > 0) {
          loadMoreWrap.classList.remove('hidden');
          document.getElementById('loadMoreBtn').textContent =
            '병원 더 보기 (+' + Math.min(PAGE_SIZE, remaining) + '곳 · 남은 ' + remaining + '곳)';
        } else {
          loadMoreWrap.classList.add('hidden');
        }

        const expandBtn = document.getElementById('expandToSidoBtn');
        if (expandBtn) {
          expandBtn.addEventListener('click', () => {
            state.userInteracted = true;
            state.sggu = 'ALL';
            state.sgguName = '';
            loadPrices();
          });
        }
        listEl.querySelectorAll('button[data-compare]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-compare');
            if (state.compareIds.includes(id)) state.compareIds = state.compareIds.filter((x) => x !== id);
            else if (state.compareIds.length >= 3) { showToast('최대 3개 병원까지 비교할 수 있어요.'); return; }
            else state.compareIds.push(id);
            renderPrices();
          });
        });
        listEl.querySelectorAll('button[data-open-hosp]').forEach((btn) => {
          btn.addEventListener('click', () => {
            openHospitalDetail(btn.getAttribute('data-open-hosp'), btn.getAttribute('data-hosp-nm'), btn.getAttribute('data-hosp-sido'));
          });
        });
        listEl.querySelectorAll('button[data-copy-hosp]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const ykiho = btn.getAttribute('data-copy-hosp');
            const nm = btn.getAttribute('data-copy-nm') || '';
            const amt = Number(btn.getAttribute('data-copy-amt') || 0);
            const reg = btn.getAttribute('data-copy-region') || '';
            const diff = Number(btn.getAttribute('data-copy-diff') || 0);
            const itemTxt = getFriendlyItemTitle();
            const shareUrl = window.location.origin + '/hospital/' + encodeURIComponent(ykiho);
            const diffNote = diff <= -10 ? (' · 평균 대비 ' + Math.abs(diff) + '% 저렴') : '';
            const copyText = '[얼마케어] ' + nm + ' · ' + itemTxt + ' ' + fmtWon(amt) + ' (' + reg + diffNote + ')\\n👉 ' + shareUrl;
            const ok = await copyTextReliable(copyText);
            if (ok) {
              flashCopyButton(btn, '복사됨 ✓');
              showToast('병원 가격 요약과 링크가 복사되었어요!');
            } else {
              showToast('주소창 링크를 복사해 공유해 주세요.');
            }
          });
        });
        maybeShowPwaNudge();
      }

      const bar = document.getElementById('compareBar');
      if (state.compareIds.length) {
        const picked = enriched.filter((h) => state.compareIds.includes(h.ykiho));
        document.getElementById('compareCount').textContent = String(picked.length);
        document.getElementById('compareNames').textContent = picked.map((p) => cleanHospitalName(p.yadm_nm)).join(' · ');
        bar.classList.remove('hidden');
      } else bar.classList.add('hidden');
      syncScrollTopBtn();
      if (window.lucide) window.lucide.createIcons();
    }

    async function copyTextReliable(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch (e) {}
      }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return !!ok;
      } catch (e) {
        return false;
      }
    }

    function flashCopyButton(btn, doneLabel) {
      if (!btn) return;
      if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
      btn.textContent = doneLabel || '복사됨 ✓';
      btn.classList.add('!bg-emerald-600', '!text-white', '!border-emerald-600');
      clearTimeout(btn._copyTimer);
      btn._copyTimer = setTimeout(() => {
        btn.innerHTML = btn.dataset.origHtml;
        btn.classList.remove('!bg-emerald-600', '!text-white', '!border-emerald-600');
        if (window.lucide) window.lucide.createIcons();
      }, 2000);
    }

    function getFriendlyItemTitle() {
      const d = state.data;
      if (state.item && state.item.startsWith('GRP:')) {
        const raw = state.item.slice(4);
        const sep = raw.indexOf('|');
        const deptId = sep >= 0 ? raw.slice(0, sep) : raw;
        const subName = sep >= 0 ? raw.slice(sep + 1) : 'ALL';
        const deptObj = DEPT_LIST.find((x) => x.id === deptId);
        const deptNm = deptObj ? deptObj.label.replace(/^[^가-힣a-zA-Z]+/, '').trim() : '';
        if (subName === 'ALL') return (deptNm || '선택 진료과') + ' 전체';
        return deptNm && !subName.includes(deptNm) ? (deptNm + ' · ' + subName) : subName;
      }
      const tab = POPULAR_TABS.find((t) =>
        state.item === 'ALL:' + t.slug ||
        (t.quickOptions || []).some((q) => q.code === state.item)
      );
      if (tab) {
        if (state.item === 'ALL:' + tab.slug) return tab.label + ' 전체';
        const qOpt = (tab.quickOptions || []).find((q) => q.code === state.item);
        if (qOpt) return tab.label + ' (' + qOpt.label + ')';
      }
      const metaIt = (state.meta?.items || []).find((i) => i.npay_cd === state.item);
      if (metaIt) return formatReadableItemName(metaIt.npay_kor_nm);
      return d?.item?.npay_kor_nm || '비급여 진료비';
    }

    // Top header site-wide link copy button
    const headerShareBtn = document.getElementById('headerShareSiteBtn');
    if (headerShareBtn) {
      headerShareBtn.addEventListener('click', async () => {
        const copyText = '[얼마케어] 같은 치료인데 병원마다 왜 수십만 원 차이일까?\\n전국 17개 시·도 병원급 이상 753개 비급여 진료비 10초 비교 (심평원 공식·무료)\\n👉 https://ulmacare.com';
        const ok = await copyTextReliable(copyText);
        if (ok) {
          flashCopyButton(headerShareBtn, '복사됨 ✓');
          showToast('얼마케어 사이트 링크가 복사되었어요! 가족·지인에게 바로 보내세요.');
        } else {
          showToast('주소창 링크(ulmacare.com)를 복사해 공유해 주세요.');
        }
      });
    }

    // Share current search result: copy Kakao/Cafe-ready price summary + link
    document.getElementById('shareResultBtn').addEventListener('click', async () => {
      const btn = document.getElementById('shareResultBtn');
      const d = state.data;
      const shareUrl = window.location.origin + buildCleanStatePath();
      const regionTxt = state.sggu === 'ALL' ? (d?.sidoName || '서울') : ((d?.sidoName || '') + ' ' + state.sgguName);
      const itemTxt = getFriendlyItemTitle();
      const rows = (d?.hospitals || []).filter((h) => h.cur_amt > 0);
      let summaryLine = '[얼마케어] ' + regionTxt + ' ' + itemTxt + ' 동네 최저가 비교';
      if (rows.length) {
        const prices = rows.map((r) => r.cur_amt).sort((a, b) => a - b);
        const minP = prices[0];
        const avgP = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
        const qty = Math.max(1, Number(state.qty || 1));
        const unit = d?.guide?.unit || '회';
        const saveTotal = Math.max(0, (avgP - minP) * qty);
        if (qty > 1) {
          summaryLine = '[얼마케어] ' + regionTxt + ' ' + itemTxt + ' ' + qty + unit + ' 기준 최저 ' + fmtWon(minP * qty) + (saveTotal > 0 ? (' (평균 대비 ' + fmtWon(saveTotal) + ' 절약)') : '');
        } else {
          summaryLine = '[얼마케어] ' + regionTxt + ' ' + itemTxt + ' 최저 ' + fmtWon(minP) + ' (평균 ' + fmtWon(avgP) + (saveTotal > 0 ? (' · 최대 ' + fmtWon(saveTotal) + ' 절약') : '') + ')';
        }
      }
      const copyText = summaryLine + '\\n👉 ' + shareUrl;
      const ok = await copyTextReliable(copyText);
      if (ok) {
        flashCopyButton(btn, '복사됨 ✓');
        showToast('핵심 시세 요약과 링크가 복사되었어요! 카톡·카페에 바로 붙여넣으세요.');
      } else {
        showToast('주소창 링크를 복사해 공유해 주세요.');
      }
    });

    // Everyday-Word + Full 753-Item Synonym Search (used inside Dept Explorer Modal)

    function getItemMatches(query) {
      const q = (query || '').trim().toLowerCase();
      if (!q || !state.meta) return [];
      const expandedTerms = [q];
      SYNONYM_MAP.forEach((entry) => {
        if (entry.words.some((w) => q.includes(w) || w.includes(q))) {
          entry.targets.forEach((t) => expandedTerms.push(t.toLowerCase()));
        }
      });
      const all = state.meta.items || [];
      const exact = [];
      const syn = [];
      for (const it of all) {
        const hay = (it.npay_kor_nm + ' ' + (it.display_nm || '')).toLowerCase();
        if (hay.includes(q)) exact.push(it);
        else if (expandedTerms.some((term) => term !== q && hay.includes(term))) syn.push(it);
      }
      return [...exact, ...syn].slice(0, 15);
    }

    function getFinalSearchParts() {
      const sidoSel = document.getElementById('sidoSelect');
      const sidoNm = (sidoSel && sidoSel.options[sidoSel.selectedIndex]) ? sidoSel.options[sidoSel.selectedIndex].textContent : '서울';
      const sgguNm = (state.sggu && state.sggu !== 'ALL' && state.sgguName) ? state.sgguName : '전체';
      let catNm = '';
      let subNm = '';
      if (state.item && state.item.startsWith('GRP:')) {
        const raw = state.item.slice(4);
        const sep = raw.indexOf('|');
        const deptId = sep >= 0 ? raw.slice(0, sep) : raw;
        const subRaw = sep >= 0 ? raw.slice(sep + 1) : 'ALL';
        const deptObj = DEPT_LIST.find((x) => x.id === deptId);
        catNm = deptObj ? deptObj.label.replace(/^[^가-힣a-zA-Z]+/, '').trim() : '선택 진료과';
        subNm = subRaw === 'ALL' ? '전체 보기' : subRaw;
      } else {
        const tab = POPULAR_TABS.find((t) =>
          state.item === 'ALL:' + t.slug ||
          (t.quickOptions || []).some((q) => q.code === state.item)
        );
        if (tab) {
          catNm = tab.label;
          if (state.item === 'ALL:' + tab.slug) {
            subNm = '전체 보기';
          } else {
            const qOpt = (tab.quickOptions || []).find((q) => q.code === state.item);
            subNm = qOpt ? qOpt.label : '';
          }
        } else {
          catNm = getFriendlyItemTitle();
        }
      }
      return { sidoNm, sgguNm, catNm, subNm };
    }

    function updateFinalSearchButton() {
      const lbl = document.getElementById('runFinalSearchLabel');
      const btn = document.getElementById('runFinalSearchBtn');
      const actionTxt = document.getElementById('runFinalSearchActionText');
      const hint = document.getElementById('searchDirtyHint');
      const resBox = document.getElementById('itemResultsContainer');
      const stickyBar = document.getElementById('mobileStickySearchBar');
      const stickyLbl = document.getElementById('mobileStickySearchLabel');
      const step2Sec = document.getElementById('step2ItemSection');
      const step2Badge = document.getElementById('step2NudgeBadge');
      if (!lbl || !btn) return;
      const parts = getFinalSearchParts();
      const hlPart = state.searchDirty ? (state.lastChangedPart || null) : null;
      const isRegionOnlyDirty = state.searchDirty && (hlPart === 'sido' || hlPart === 'sggu');
      const isReadyToPress = state.searchDirty && !isRegionOnlyDirty;
      const escPart = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const renderSeg = (txt, isHl) => {
        if (!txt) return '';
        if (isHl) {
          const pillCls = isReadyToPress
            ? 'bg-white text-rose-600'
            : 'bg-orange-500 text-white';
          return '<span class="cta-part-hl inline-block ' + pillCls + ' font-extrabold px-1.5 py-0.5 rounded-md shadow-sm">' + escPart(txt) + '</span>';
        }
        return '<span>' + escPart(txt) + '</span>';
      };
      lbl.innerHTML =
        renderSeg(parts.sidoNm, hlPart === 'sido') +
        renderSeg(parts.sgguNm, hlPart === 'sggu') +
        '<span class="opacity-60">·</span>' +
        renderSeg(parts.catNm, hlPart === 'cat') +
        (parts.subNm ? renderSeg(parts.subNm, hlPart === 'sub') : '');
      const plainSummary = [parts.sidoNm, parts.sgguNm].filter(Boolean).join(' ') + ' · ' + [parts.catNm, parts.subNm].filter(Boolean).join(' ');
      if (stickyLbl) stickyLbl.textContent = plainSummary;
      const isHospMode = state.searchMode === 'hospital';

      if (isReadyToPress) {
        if (step2Sec) step2Sec.classList.remove('step2-nudge-ring');
        if (step2Badge) step2Badge.classList.add('hidden');
        btn.classList.remove('bg-blue-600', 'hover:bg-blue-700', 'ring-blue-500/30');
        btn.classList.add('cta-dirty-btn', 'ring-4', 'ring-orange-400/45', 'shadow-xl');
        if (actionTxt) actionTxt.textContent = '👆 눌러서 가격 보기';
        if (hint) {
          hint.textContent = '👆 준비 완료! 위 주황색 버튼을 눌러 병원 가격을 확인하세요.';
          hint.className = 'text-center text-xs sm:text-sm font-extrabold text-rose-600 mt-2';
        }
        if (resBox) resBox.classList.add('opacity-55', 'transition-opacity');
        if (stickyBar) stickyBar.classList.toggle('hidden', isHospMode);
      } else if (isRegionOnlyDirty) {
        if (step2Sec) step2Sec.classList.add('step2-nudge-ring');
        if (step2Badge) step2Badge.classList.remove('hidden');
        btn.classList.remove('cta-dirty-btn', 'ring-orange-400/45', 'shadow-xl');
        btn.classList.add('bg-blue-600', 'hover:bg-blue-700', 'ring-4', 'ring-blue-500/30');
        if (actionTxt) actionTxt.textContent = '조회하기';
        if (hint) {
          hint.textContent = '② 원하시는 진료 항목을 고르시거나, 이대로 보시려면 위 [조회하기] 버튼을 눌러주세요.';
          hint.className = 'text-center text-xs sm:text-sm font-bold text-orange-700 mt-2';
        }
        if (resBox) resBox.classList.add('opacity-55', 'transition-opacity');
        if (stickyBar) stickyBar.classList.add('hidden');
      } else {
        if (step2Sec) step2Sec.classList.remove('step2-nudge-ring');
        if (step2Badge) step2Badge.classList.add('hidden');
        btn.classList.remove('cta-dirty-btn', 'ring-4', 'ring-orange-400/45', 'ring-blue-500/30', 'shadow-xl');
        btn.classList.add('bg-blue-600', 'hover:bg-blue-700');
        if (actionTxt) actionTxt.textContent = '조회하기';
        if (hint) hint.classList.add('hidden');
        if (resBox) resBox.classList.remove('opacity-55');
        if (stickyBar) stickyBar.classList.add('hidden');
      }
    }

    function markSearchDirty(changedPart) {
      state.searchDirty = true;
      if (changedPart) state.lastChangedPart = changedPart;
      updateFinalSearchButton();
    }

    function executeFinalSearch() {
      state.userInteracted = true;
      state.searchDirty = false;
      state.lastChangedPart = null;
      state.visibleCount = PAGE_SIZE;
      updateFinalSearchButton();
      loadPrices(true);
    }

    const mobileStickyBtnEl = document.getElementById('mobileStickySearchBtn');
    if (mobileStickyBtnEl) {
      mobileStickyBtnEl.addEventListener('click', () => executeFinalSearch());
    }

    async function fetchSgguListSilently(sidoCd) {
      const sel = document.getElementById('sgguSelect');
      if (sel) sel.innerHTML = '<option value="ALL">시·군·구 불러오는 중...</option>';
      try {
        const res = await fetch('/api/sggus?sido=' + encodeURIComponent(sidoCd));
        const data = await res.json();
        renderSgguSelect(data.sgguList || []);
      } catch (e) {
        if (sel) sel.innerHTML = '<option value="ALL">시·군·구 전체</option>';
      }
      updateFinalSearchButton();
    }

    function applySelectedItem(code, name, runNow = false) {
      state.userInteracted = true;
      state.pendingSubSelect = false;
      state.item = code;
      const byQuick = POPULAR_TABS.find((t) => t.quickOptions.some((q) => q.code === code));
      const found = (state.meta?.items || []).find((i) => i.npay_cd === code);
      if (byQuick) {
        state.activeCatSlug = byQuick.slug;
        state.activeDept = byQuick.dept;
      } else if (found) {
        state.activeDept = found.dept || state.activeDept;
        state.activeCatSlug = POPULAR_TABS.some((t) => t.slug === found.item_slug) ? found.item_slug : '';
      }
      state.visibleCount = PAGE_SIZE;
      renderPopularChips();
      renderQuickOptions();
      renderDeptSelect();
      renderItemSelect(false);
      if (runNow) {
        state.searchDirty = false;
        updateFinalSearchButton();
        loadPrices(true);
      } else {
        markSearchDirty('cat');
      }
    }

    document.getElementById('runFinalSearchBtn').addEventListener('click', executeFinalSearch);

    const deptModalEl = document.getElementById('deptModal');
    document.getElementById('closeDeptModalBtn').addEventListener('click', closeDeptModal);
    deptModalEl.addEventListener('click', (e) => { if (e.target === deptModalEl) closeDeptModal(); });
    const dmSearchForm = document.getElementById('deptModalSearchForm');
    const dmSearchIn = document.getElementById('deptModalSearchInput');
    const dmSearchClr = document.getElementById('deptModalSearchClear');
    const dmBodyEl = document.getElementById('deptModalBody');
    const dismissModalKeyboard = () => {
      dmSearchIn.blur();
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      setTimeout(() => { dmSearchIn.blur(); }, 50);
    };
    dmSearchIn.addEventListener('input', (e) => {
      deptModalState.query = e.target.value;
      dmSearchClr.classList.toggle('hidden', !deptModalState.query.trim());
      renderDeptModal();
    });
    if (dmSearchForm) {
      dmSearchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        deptModalState.query = dmSearchIn.value;
        dmSearchClr.classList.toggle('hidden', !deptModalState.query.trim());
        renderDeptModal();
        dismissModalKeyboard();
      });
    }
    if (dmBodyEl) {
      dmBodyEl.addEventListener('touchstart', dismissModalKeyboard, { passive: true });
      dmBodyEl.addEventListener('scroll', dismissModalKeyboard, { passive: true });
    }
    dmSearchClr.addEventListener('click', () => {
      dmSearchIn.value = '';
      deptModalState.query = '';
      dmSearchClr.classList.add('hidden');
      renderDeptModal();
      dmSearchIn.focus();
    });

    document.getElementById('sidoSelect').addEventListener('change', (e) => {
      state.userInteracted = true;
      state.sido = e.target.value;
      state.sggu = 'ALL';
      state.sgguName = '';
      state.visibleCount = PAGE_SIZE;
      markSearchDirty('sido');
      fetchSgguListSilently(state.sido);
    });
    document.getElementById('sgguSelect').addEventListener('change', (e) => {
      state.userInteracted = true;
      state.sggu = e.target.value;
      const opt = e.target.options[e.target.selectedIndex];
      state.sgguName = state.sggu === 'ALL' ? '' : (opt ? opt.textContent : '');
      state.visibleCount = PAGE_SIZE;
      markSearchDirty('sggu');
    });
    document.getElementById('loadMoreBtn').addEventListener('click', () => {
      state.visibleCount += PAGE_SIZE;
      renderPrices();
    });
    document.getElementById('qtyMinusBtn').addEventListener('click', () => { if (state.qty > 1) { state.qty--; renderPrices(); } });
    document.getElementById('qtyPlusBtn').addEventListener('click', () => { const m = state.data?.guide?.maxQty || 10; if (state.qty < m) { state.qty++; renderPrices(); } });
    document.getElementById('qtySlider').addEventListener('input', (e) => { state.qty = Number(e.target.value); renderPrices(); });
    document.querySelectorAll('.signal-btn').forEach((b) => b.addEventListener('click', () => { state.signalFilter = b.getAttribute('data-signal'); state.visibleCount = PAGE_SIZE; renderPrices(); }));
    document.querySelectorAll('.sort-btn').forEach((b) => b.addEventListener('click', () => { state.sortBy = b.getAttribute('data-sort'); state.visibleCount = PAGE_SIZE; renderPrices(); }));
    document.getElementById('hospitalSearch').addEventListener('input', (e) => { state.searchQuery = e.target.value; state.visibleCount = PAGE_SIZE; renderPrices(); });
    document.getElementById('clearCompareBtn').addEventListener('click', () => { state.compareIds = []; renderPrices(); });

    document.getElementById('openCompareBtn').addEventListener('click', () => {
      const d = state.data;
      if (!d) return;
      const g = d.guide;
      const picked = (d.hospitals || []).filter((h) => state.compareIds.includes(h.ykiho)).sort((a, b) => a.cur_amt - b.cur_amt);
      if (!picked.length) return;
      const cheapest = picked[0].cur_amt * state.qty;
      document.getElementById('compareModalSub').textContent = (state.sgguName ? (d.sidoName + ' ' + state.sgguName) : d.sidoName) + ' · ' + state.qty + g.unit + ' 기준';
      document.getElementById('compareModalBody').innerHTML = picked.map((h, i) => {
        const tot = h.cur_amt * state.qty;
        return '<div class="p-4 rounded-2xl border ' + (i === 0 ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200') + ' space-y-1.5">' +
          '<div class="flex items-center justify-between gap-2"><span class="font-extrabold text-base">' + (i === 0 ? '🏆 ' : '') + cleanHospitalName(h.yadm_nm) + '</span><span class="font-extrabold text-base text-blue-700 tabular-nums whitespace-nowrap">' + fmtWon(tot) + '</span></div>' +
          '<div class="flex items-center justify-between text-sm text-slate-600"><span>1' + g.unit + ' ' + fmtWon(h.cur_amt) + ' · ' + h.sggu_nm + '</span><span class="font-bold ' + (i === 0 ? 'text-emerald-700' : 'text-rose-600') + '">' + (i === 0 ? '가장 저렴' : '+' + fmtWon(tot - cheapest)) + '</span></div>' +
        '</div>';
      }).join('');
      document.getElementById('compareModal').classList.remove('hidden');
    });
    document.getElementById('closeCompareBtn').addEventListener('click', () => document.getElementById('compareModal').classList.add('hidden'));

    // Usage Guide Modal
    const guideModal = document.getElementById('guideModal');
    document.getElementById('openGuideModalBtn').addEventListener('click', () => guideModal.classList.remove('hidden'));
    document.getElementById('closeGuideModalBtn').addEventListener('click', () => guideModal.classList.add('hidden'));
    guideModal.addEventListener('click', (e) => { if (e.target === guideModal) guideModal.classList.add('hidden'); });

    // PWA Install Modal
    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });
    const modal = document.getElementById('installModal');
    document.getElementById('openInstallModalBtn').addEventListener('click', () => modal.classList.remove('hidden'));
    document.getElementById('closeInstallModalBtn').addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });
    document.getElementById('triggerPwaInstallBtn').addEventListener('click', async () => {
      if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; }
      modal.classList.add('hidden');
    });

    // Collapsible AI explanation toggle ('자세히 ▾' / '접기 ▴')
    const toggleAiBtn = document.getElementById('toggleAiDetailBtn');
    const aiDetailBody = document.getElementById('aiDetailBody');
    const toggleAiText = document.getElementById('toggleAiDetailText');
    const toggleAiIcon = document.getElementById('toggleAiDetailIcon');
    if (toggleAiBtn && aiDetailBody) {
      toggleAiBtn.addEventListener('click', () => {
        const isHidden = aiDetailBody.classList.contains('hidden');
        aiDetailBody.classList.toggle('hidden');
        toggleAiBtn.setAttribute('aria-expanded', String(isHidden));
        toggleAiText.textContent = isHidden ? '접기' : '자세히';
        if (toggleAiIcon) toggleAiIcon.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
      });
    }

    // Collapsible Total Cost Calculator toggle ('횟수 조절 ▾' / '접기 ▴')
    const toggleCalcBtn = document.getElementById('toggleCalcBtn');
    const calcBody = document.getElementById('calcBody');
    const toggleCalcText = document.getElementById('toggleCalcText');
    const toggleCalcIcon = document.getElementById('toggleCalcIcon');
    if (toggleCalcBtn && calcBody) {
      toggleCalcBtn.addEventListener('click', () => {
        const isHidden = calcBody.classList.contains('hidden');
        calcBody.classList.toggle('hidden');
        toggleCalcBtn.setAttribute('aria-expanded', String(isHidden));
        toggleCalcText.textContent = isHidden ? '접기' : '횟수 조절';
        if (toggleCalcIcon) toggleCalcIcon.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
      });
    }

    // Scroll-to-top button
    const scrollTopBtn = document.getElementById('scrollTopBtn');
    function syncScrollTopBtn() {
      if (!scrollTopBtn) return;
      const compareOpen = !document.getElementById('compareBar').classList.contains('hidden');
      scrollTopBtn.style.bottom = compareOpen ? '5.5rem' : '1.25rem';
      if (window.scrollY > 300) scrollTopBtn.classList.remove('hidden');
      else scrollTopBtn.classList.add('hidden');
    }
    window.addEventListener('scroll', syncScrollTopBtn, { passive: true });
    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });


    // 1-Time Post-Search PWA Install Nudge Banner
    function isStandaloneApp() {
      return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    }
    function syncPwaNudgePosition() {
      const nudge = document.getElementById('pwaNudgeBanner');
      if (!nudge || nudge.classList.contains('hidden')) return;
      const compareOpen = !document.getElementById('compareBar').classList.contains('hidden');
      if (compareOpen) nudge.classList.add('hidden');
    }
    function maybeShowPwaNudge() {
      if (state.pwaNudgeShown || !state.userInteracted || isStandaloneApp()) return;
      try { if (localStorage.getItem('ulmacare_pwa_banner_dismissed') === '1') return; } catch (e) {}
      if (!document.getElementById('compareBar').classList.contains('hidden')) return;
      state.pwaNudgeShown = true;
      const nudge = document.getElementById('pwaNudgeBanner');
      if (nudge) nudge.classList.remove('hidden');
    }
    document.getElementById('pwaNudgeDismissBtn').addEventListener('click', () => {
      document.getElementById('pwaNudgeBanner').classList.add('hidden');
      try { localStorage.setItem('ulmacare_pwa_banner_dismissed', '1'); } catch (e) {}
    });
    document.getElementById('pwaNudgeInstallBtn').addEventListener('click', async () => {
      document.getElementById('pwaNudgeBanner').classList.add('hidden');
      try { localStorage.setItem('ulmacare_pwa_banner_dismissed', '1'); } catch (e) {}
      if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
      } else {
        modal.classList.remove('hidden');
      }
    });

    // Mode Toggle: Item Comparison vs Direct Hospital Name Price Table
    function setSearchMode(mode) {
      state.mode = mode;
      const isHosp = mode === 'hospital';
      const modeItemBtn = document.getElementById('modeItemBtn');
      const modeHospBtn = document.getElementById('modeHospBtn');
      modeItemBtn.setAttribute('aria-selected', String(!isHosp));
      modeHospBtn.setAttribute('aria-selected', String(isHosp));
      modeItemBtn.className = !isHosp
        ? 'px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-extrabold bg-slate-900 text-white shadow-sm whitespace-nowrap transition'
        : 'px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold text-slate-600 hover:text-slate-900 whitespace-nowrap transition';
      modeHospBtn.className = isHosp
        ? 'px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-extrabold bg-slate-900 text-white shadow-sm whitespace-nowrap transition'
        : 'px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold text-slate-600 hover:text-slate-900 whitespace-nowrap transition';

      document.getElementById('itemModeBox').classList.toggle('hidden', isHosp);
      document.getElementById('itemResultsContainer').classList.toggle('hidden', isHosp);
      document.getElementById('hospitalModeBox').classList.toggle('hidden', !isHosp);
      document.getElementById('hospitalResultsContainer').classList.toggle('hidden', !isHosp);
      if (isHosp) {
        document.getElementById('compareBar').classList.add('hidden');
        const sb = document.getElementById('mobileStickySearchBar');
        if (sb) sb.classList.add('hidden');
      } else {
        updateFinalSearchButton();
      }
      syncSeoSummaryVisibility();
      syncScrollTopBtn();
    }

    const hospSidoSel = document.getElementById('hospSidoSelect');
    hospSidoSel.innerHTML = '<option value="ALL">전국 전체</option>' +
      SIDO_LIST.map((s) => '<option value="' + s.cd + '">' + s.nm + '</option>').join('');

    document.getElementById('modeItemBtn').addEventListener('click', () => {
      setSearchMode('item');
      if (state.data) syncUrlWithState(state.data);
    });
    document.getElementById('modeHospBtn').addEventListener('click', () => {
      setSearchMode('hospital');
      document.getElementById('hospDirectInput').focus();
    });

    async function runHospitalSearch() {
      const q = document.getElementById('hospDirectInput').value.trim();
      if (q.length < 2) {
        showToast('병원 이름을 2글자 이상 입력해 주세요.');
        return;
      }
      state.userInteracted = true;
      setSearchMode('hospital');
      const sido = document.getElementById('hospSidoSelect').value;
      const resEl = document.getElementById('hospitalSearchResults');
      document.getElementById('hospitalDetailCard').classList.add('hidden');
      resEl.classList.remove('hidden');
      resEl.innerHTML =
        '<div class="bg-white rounded-2xl p-8 text-center border border-slate-200 space-y-2">' +
          '<div class="inline-block w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>' +
          '<div class="text-base font-extrabold text-slate-800">심평원 공식 자료에서 "' + q.replace(/</g, '&lt;') + '" 병원을 찾고 있어요...</div>' +
        '</div>';

      try {
        const res = await fetch('/api/hospital-search?q=' + encodeURIComponent(q) + '&sido=' + encodeURIComponent(sido));
        const data = await res.json();
        state.hospSearchList = data.hospitals || [];
        if (!state.hospSearchList.length) {
          resEl.innerHTML =
            '<div class="bg-white rounded-2xl p-8 text-center border border-slate-200 space-y-2">' +
              '<div class="text-base font-bold text-slate-800">일치하는 병원을 찾지 못했어요.</div>' +
              '<div class="text-sm text-slate-500">병원 이름의 핵심 단어(예: 세브란스, 강동성심, 서울대)만 짧게 입력해 보세요.</div>' +
            '</div>';
          return;
        }
        resEl.innerHTML =
          '<div class="text-xs sm:text-sm font-bold text-slate-600 px-1">검색된 병원 ' + state.hospSearchList.length + '곳 · 병원을 누르면 비급여 전체 가격표가 열립니다</div>' +
          '<div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">' +
          state.hospSearchList.map((h) => {
            const dNm = cleanHospitalName(h.yadm_nm);
            return '<button type="button" data-pick-hosp="' + h.ykiho + '" data-pick-nm="' + h.yadm_nm.replace(/"/g, '&quot;') + '" data-pick-sido="' + (h.sido_cd || '110000') + '" ' +
              'class="text-left bg-white hover:border-blue-400 hover:bg-blue-50/30 rounded-2xl p-3.5 shadow-sm border border-slate-200 flex items-center justify-between gap-2 transition">' +
              '<div class="min-w-0">' +
                '<div class="flex items-center gap-1.5">' +
                  '<span class="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">' + (h.cl_cd_nm || '병원') + '</span>' +
                  '<span class="text-xs text-slate-500 truncate">' + (h.sido_nm || '') + ' ' + (h.sggu_nm || '') + '</span>' +
                '</div>' +
                '<div class="text-base font-extrabold text-slate-900 mt-1 break-words">' + dNm + '</div>' +
                '<div class="text-xs text-blue-700 font-semibold mt-0.5">등록 비급여 ' + (h.price_count || 0) + '개 항목 보기 ›</div>' +
              '</div>' +
            '</button>';
          }).join('') + '</div>';

        resEl.querySelectorAll('button[data-pick-hosp]').forEach((b) => {
          b.addEventListener('click', () => {
            openHospitalDetail(b.getAttribute('data-pick-hosp'), b.getAttribute('data-pick-nm'), b.getAttribute('data-pick-sido'));
          });
        });
        scrollAndFlash('hospitalResultsContainer', 'hospitalResultsContainer');
        maybeShowPwaNudge();
      } catch (e) {
        resEl.innerHTML = '<div class="bg-white rounded-2xl p-6 text-center border border-rose-200 text-sm text-slate-700">병원 검색 중 오류가 발생했어요. 다시 시도해 주세요.</div>';
      }
    }

    async function openHospitalDetail(ykiho, yadmNm = '', sidoCd = '') {
      state.hospOpenedFromMode = state.searchMode;
      state.userInteracted = true;
      setSearchMode('hospital');
      const resEl = document.getElementById('hospitalSearchResults');
      const card = document.getElementById('hospitalDetailCard');
      const tableEl = document.getElementById('hospDetailTable');
      resEl.classList.add('hidden');
      card.classList.remove('hidden');
      document.getElementById('backToHospListBtn').classList.toggle('hidden', state.hospSearchList.length === 0);
      document.getElementById('hospDetailName').textContent = yadmNm ? cleanHospitalName(yadmNm) : '병원 가격표 불러오는 중...';
      document.getElementById('hospDetailCount').textContent = '심평원 공식 비급여 항목을 불러오고 있어요...';
      tableEl.innerHTML = '<div class="py-8 text-center text-sm text-slate-500"><div class="inline-block w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2"></div><div>비급여 가격표 불러오는 중...</div></div>';

      if (window.history && window.history.replaceState && ykiho) {
        window.history.replaceState(null, '', '/hospital/' + encodeURIComponent(ykiho));
      }

      try {
        let u = '/api/hospital-prices?ykiho=' + encodeURIComponent(ykiho);
        if (yadmNm) u += '&yadmNm=' + encodeURIComponent(yadmNm);
        if (sidoCd) u += '&sido=' + encodeURIComponent(sidoCd);
        const res = await fetch(u);
        const data = await res.json();
        state.hospDetail = data;
        state.hospFilterQuery = '';
        document.getElementById('hospPriceFilterInput').value = '';
        renderHospitalDetailTable();
        scrollAndFlash('hospitalResultsContainer', 'hospitalDetailCard');
        maybeShowPwaNudge();
      } catch (e) {
        tableEl.innerHTML = '<div class="py-6 text-center text-sm text-rose-600">가격표를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</div>';
      }
    }

    function renderHospitalDetailTable() {
      const d = state.hospDetail;
      if (!d || !d.hospital) {
        document.getElementById('hospDetailName').textContent = '병원 정보를 찾을 수 없어요';
        document.getElementById('hospDetailTable').innerHTML = '<div class="py-6 text-center text-sm text-slate-500">다른 병원명으로 다시 검색해 보세요.</div>';
        return;
      }
      const h = d.hospital;
      const dNm = cleanHospitalName(h.yadm_nm);
      document.getElementById('hospDetailType').textContent = h.cl_cd_nm || '병원';
      document.getElementById('hospDetailRegion').textContent = (h.sido_nm || '') + ' ' + (h.sggu_nm || '');
      document.getElementById('hospDetailName').textContent = dNm;
      document.getElementById('hospDetailNaverLink').href = 'https://map.naver.com/p/search/' + encodeURIComponent((h.sggu_nm || '') + ' ' + dNm);
      document.title = dNm + ' 비급여 가격표 · 얼마케어';

      const q = state.hospFilterQuery.trim().toLowerCase();
      const rows = (d.prices || []).filter((p) => {
        if (!q) return true;
        return (p.npay_kor_nm || '').toLowerCase().includes(q) || formatReadableItemName(p.npay_kor_nm || '').toLowerCase().includes(q);
      });
      document.getElementById('hospDetailCount').textContent = '심평원 공식 등록 비급여 ' + (d.prices || []).length + '개 항목' + (q ? (' (검색 결과 ' + rows.length + '개)') : '');

      const tableEl = document.getElementById('hospDetailTable');
      if (!rows.length) {
        tableEl.innerHTML = '<div class="py-6 text-center text-sm text-slate-500">일치하는 비급여 항목이 없어요.</div>';
        return;
      }
      tableEl.innerHTML = rows.map((p) => {
        return '<div class="py-3 flex items-center justify-between gap-3">' +
          '<div class="min-w-0">' +
            '<div class="text-sm sm:text-base font-bold text-slate-900 break-words">' + formatReadableItemName(p.npay_kor_nm) + '</div>' +
            (p.yadm_npay_nm ? '<div class="text-xs text-slate-500 mt-0.5">' + p.yadm_npay_nm + '</div>' : '') +
          '</div>' +
          '<div class="text-right shrink-0">' +
            '<div class="text-sm sm:text-base font-extrabold text-blue-700 tabular-nums whitespace-nowrap">' + fmtWon(p.cur_amt) + '</div>' +
            '<button type="button" data-jump-item="' + p.npay_cd + '" data-jump-sido="' + (h.sido_cd || '110000') + '" class="text-[11px] font-bold text-slate-500 hover:text-blue-700 underline mt-0.5">주변 시세 비교</button>' +
          '</div>' +
        '</div>';
      }).join('');

      tableEl.querySelectorAll('button[data-jump-item]').forEach((b) => {
        b.addEventListener('click', () => {
          state.userInteracted = true;
          state.sido = b.getAttribute('data-jump-sido') || '110000';
          state.sggu = 'ALL';
          state.sgguName = '';
          state.item = b.getAttribute('data-jump-item');
          document.getElementById('sidoSelect').value = state.sido;
          setSearchMode('item');
          renderPopularChips();
          renderQuickOptions();
          renderItemSelect(false);
          loadPrices(true);
        });
      });
    }

    document.getElementById('hospDirectSubmitBtn').addEventListener('click', runHospitalSearch);
    document.getElementById('hospDirectInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); runHospitalSearch(); }
    });
    document.querySelectorAll('.hosp-ex-btn').forEach((b) => {
      b.addEventListener('click', () => {
        document.getElementById('hospDirectInput').value = b.getAttribute('data-hosp-ex');
        runHospitalSearch();
      });
    });
    document.getElementById('hospPriceFilterInput').addEventListener('input', (e) => {
      state.hospFilterQuery = e.target.value;
      renderHospitalDetailTable();
    });
    function closeHospitalDetail() {
      document.getElementById('hospitalDetailCard').classList.add('hidden');
      if (state.hospOpenedFromMode === 'hospital' && state.hospSearchList.length > 0) {
        document.getElementById('hospitalSearchResults').classList.remove('hidden');
      } else {
        setSearchMode('item');
        if (typeof syncUrlWithState === 'function') syncUrlWithState();
        if (!state.data) loadPrices();
      }
    }
    document.getElementById('backToHospListBtn').addEventListener('click', closeHospitalDetail);
    document.getElementById('closeHospDetailBtn').addEventListener('click', closeHospitalDetail);
    document.getElementById('closeHospDetailBottomBtn').addEventListener('click', closeHospitalDetail);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const card = document.getElementById('hospitalDetailCard');
        const deptModal = document.getElementById('deptModal');
        const isDeptOpen = deptModal && !deptModal.classList.contains('hidden');
        if (card && !card.classList.contains('hidden') && !isDeptOpen) {
          closeHospitalDetail();
        }
      }
    });
    document.getElementById('hospDetailShareBtn').addEventListener('click', async () => {
      const btn = document.getElementById('hospDetailShareBtn');
      const h = state.hospDetail?.hospital;
      if (!h) return;
      const shareUrl = window.location.origin + '/hospital/' + encodeURIComponent(h.ykiho);
      const cnt = (state.hospDetail?.prices || []).length;
      const copyText = '[얼마케어] ' + cleanHospitalName(h.yadm_nm) + ' 비급여 가격표 (' + cnt + '개 항목)\\n👉 ' + shareUrl;
      const ok = await copyTextReliable(copyText);
      if (ok) {
        flashCopyButton(btn, '복사됨 ✓');
        showToast('병원 가격표 링크가 복사되었어요!');
      } else {
        showToast('주소창 링크를 복사해 공유해 주세요.');
      }
    });

    if (window.lucide) window.lucide.createIcons();
    if (INIT_HOSPITAL_YKIHO) {
      loadMeta().then(() => openHospitalDetail(INIT_HOSPITAL_YKIHO));
    } else {
      loadMeta();
    }
  </script>
</body>
</html>`;
}

const CACHE_VERSION = 'v7.9';
let memMetaCache = { data: null, ts: 0 };
const memSgguCache = new Map();
async function getSgguListCached(db, sidoCd) {
  const now = Date.now();
  const hit = memSgguCache.get(sidoCd);
  if (hit && (now - hit.ts) < 6 * 3600 * 1000) return hit.list;
  const rows = await db.prepare(
    `SELECT DISTINCT sggu_cd AS cd, sggu_nm AS nm
     FROM hospitals
     WHERE sido_cd = ? AND sggu_cd != '' AND sggu_cd != '000000' AND sggu_nm != '' AND sggu_nm != '전체'
     ORDER BY sggu_nm ASC`
  ).bind(sidoCd).all();
  const list = rows.results || [];
  if (list.length) memSgguCache.set(sidoCd, { list, ts: now });
  return list;
}

function getEdgeCacheTtl(path) {
  if (path === '/sitemap.xml') return 21600;
  if (path.startsWith('/price/')) return 21600;
  if (path.startsWith('/hospital/')) return 21600;
  if (path === '/api/prices' || path === '/api/sggus' || path === '/api/hospital-search' || path === '/api/hospital-prices') return 21600;
  if (path === '/api/meta' || path === '/') return 3600;
  return 0;
}

function makeEdgeCacheKey(url) {
  const keyUrl = new URL(url.toString());
  keyUrl.searchParams.set('__cv', CACHE_VERSION);
  return new Request(keyUrl.toString(), { method: 'GET' });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === 'www.ulmacare.com' || (url.hostname === 'ulmacare.com' && url.protocol === 'http:')) {
      const canonicalDest = new URL(url.toString());
      canonicalDest.protocol = 'https:';
      canonicalDest.hostname = 'ulmacare.com';
      return Response.redirect(canonicalDest.toString(), 301);
    }
    const path = url.pathname;
    const edgeTtl = request.method === 'GET' ? getEdgeCacheTtl(path) : 0;
    const edgeCache = (edgeTtl > 0 && typeof caches !== 'undefined' && caches.default) ? caches.default : null;
    const cacheKey = edgeCache ? makeEdgeCacheKey(url) : null;

    if (edgeCache && cacheKey) {
      const cachedRes = await edgeCache.match(cacheKey);
      if (cachedRes) return cachedRes;
    }

    const res = await this.handleFetch(request, env, url, path);

    if (edgeCache && cacheKey && res.status === 200 && res.headers.get('x-ulma-nocache') !== '1') {
      const toCache = new Response(res.body, res);
      if (!toCache.headers.has('cache-control')) {
        toCache.headers.set('cache-control', `public, max-age=300, s-maxage=${edgeTtl}`);
      }
      const cloned = toCache.clone();
      if (ctx && typeof ctx.waitUntil === 'function') {
        ctx.waitUntil(edgeCache.put(cacheKey, cloned));
      } else {
        await edgeCache.put(cacheKey, cloned);
      }
      return toCache;
    }
    return res;
  },

  async handleFetch(request, env, url, path) {

    if (path === '/manifest.webmanifest') return new Response(MANIFEST_JSON, { headers: { 'content-type': 'application/manifest+json; charset=utf-8' } });
    if (path === '/icon.svg') return new Response(ICON_SVG, { headers: { 'content-type': 'image/svg+xml' } });
    if (path === '/sw.js') return new Response(SW_JS, { headers: { 'content-type': 'application/javascript; charset=utf-8' } });
    if (path === '/robots.txt') return new Response('User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: https://ulmacare.com/sitemap.xml\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (path === '/ads.txt') return new Response('google.com, pub-6008701476772396, DIRECT, f08c47fec0942fa0\n', { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });

    if (path === '/about' || path === '/privacy' || path === '/terms' || path === '/contact') {
      const html = renderStaticPage(path.slice(1));
      return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
    }

    if (path === '/guides' || path === '/guides/') {
      return new Response(renderGuidesIndexPage(), {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' },
      });
    }
    if (path.startsWith('/guides/')) {
      const gSlug = decodeURIComponent(path.slice('/guides/'.length)).replace(/\/+$/, '');
      const gHtml = renderGuideArticlePage(gSlug);
      if (gHtml) {
        return new Response(gHtml, {
          headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' },
        });
      }
      return Response.redirect('https://ulmacare.com/guides', 302);
    }

    if (env.DB) {
      await ensureCacheTable(env.DB);
    }

    if (path === '/sitemap.xml') {
      const locSet = new Set([
        'https://ulmacare.com/',
        'https://ulmacare.com/guides',
        ...GUIDE_ARTICLES.map((g) => `https://ulmacare.com/guides/${g.slug}`),
        'https://ulmacare.com/about',
        'https://ulmacare.com/privacy',
        'https://ulmacare.com/terms',
        'https://ulmacare.com/contact',
      ]);
      // v6.5 Zero-D1 Sitemap: 핵심 17개 시·도 × 6대 인기 비급여 + 가이드/안내 페이지만 색인 (D1 풀스캔 0건)
      for (const t of POPULAR_TABS) {
        locSet.add(`https://ulmacare.com/price/${t.slug}`);
        for (const s of SIDO_LIST) {
          locSet.add(`https://ulmacare.com/price/${t.slug}/${s.slug}`);
        }
      }

      const xmlUrls = [...locSet].map((u) => `<url><loc>${u}</loc></url>`).join('');
      return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xmlUrls}</urlset>`, {
        headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600, s-maxage=86400' },
      });
    }

    if (path === '/api/hospital-search') {
      const q = (url.searchParams.get('q') || '').trim();
      const sido = (url.searchParams.get('sido') || 'ALL').trim();
      if (q.length < 2) return jsonRes({ hospitals: [] }, 200, 30);

      const queryDb = async () => {
        if (sido && sido !== 'ALL') {
          return (await env.DB.prepare(
            `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_nm, COUNT(p.npay_cd) AS price_count
             FROM hospitals h LEFT JOIN prices p ON h.ykiho = p.ykiho
             WHERE h.yadm_nm LIKE ? AND h.sido_cd = ?
             GROUP BY h.ykiho ORDER BY price_count DESC, h.yadm_nm ASC LIMIT 40`
          ).bind(`%${q}%`, sido).all()).results || [];
        }
        return (await env.DB.prepare(
          `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_nm, COUNT(p.npay_cd) AS price_count
           FROM hospitals h LEFT JOIN prices p ON h.ykiho = p.ykiho
           WHERE h.yadm_nm LIKE ?
           GROUP BY h.ykiho ORDER BY price_count DESC, h.yadm_nm ASC LIMIT 40`
        ).bind(`%${q}%`).all()).results || [];
      };

      let rows = await queryDb();
      if (rows.length < 5) {
        await fetchHospitalPricesByName(env, q, sido === 'ALL' ? '' : sido, '');
        rows = await queryDb();
      }
      return jsonRes({ hospitals: rows }, 200, 300, 21600, rows.length === 0);
    }

    if (path === '/api/hospital-prices') {
      const ykiho = (url.searchParams.get('ykiho') || '').trim();
      const yadmNmParam = (url.searchParams.get('yadmNm') || '').trim();
      const sidoParam = (url.searchParams.get('sido') || '').trim();
      if (!ykiho) return jsonRes({ hospital: null, prices: [] }, 400, 0);

      let hosp = await env.DB.prepare(
        'SELECT ykiho, yadm_nm, cl_cd_nm, sido_cd, sido_nm, sggu_cd, sggu_nm FROM hospitals WHERE ykiho = ?'
      ).bind(ykiho).first();

      const lookupName = hosp?.yadm_nm || yadmNmParam;
      const lookupSido = hosp?.sido_cd || sidoParam;
      const cntRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM prices WHERE ykiho = ?').bind(ykiho).first();

      if (lookupName && (cntRow?.cnt || 0) < 15) {
        await fetchHospitalPricesByName(env, lookupName, lookupSido, ykiho);
        if (!hosp) {
          hosp = await env.DB.prepare(
            'SELECT ykiho, yadm_nm, cl_cd_nm, sido_cd, sido_nm, sggu_cd, sggu_nm FROM hospitals WHERE ykiho = ?'
          ).bind(ykiho).first();
        }
      }

      const pricesRes = await env.DB.prepare(
        `SELECT p.npay_cd, i.npay_kor_nm, p.cur_amt, p.yadm_npay_nm
         FROM prices p JOIN items i ON p.npay_cd = i.npay_cd
         WHERE p.ykiho = ? AND p.cur_amt > 0
         ORDER BY i.is_popular DESC, i.npay_kor_nm ASC LIMIT 300`
      ).bind(ykiho).all();

      return jsonRes({ hospital: hosp || null, prices: pricesRes.results || [] }, 200, 300, 21600, (pricesRes.results || []).length === 0);
    }

    if (path === '/api/sggus') {
      const sidoCd = (url.searchParams.get('sido') || '110000').trim();
      const list = await getSgguListCached(env.DB, sidoCd);
      return jsonRes({ sidoCd, sgguList: list }, 200, 600, 86400, list.length === 0);
    }

    if (path === '/api/meta') {
      const now = Date.now();
      if (memMetaCache.data && (now - memMetaCache.ts) < 3600 * 1000) {
        return jsonRes(memMetaCache.data, 200, 600, 21600, false);
      }
      await ensureAllItemsLoaded(env);
      const itemsRes = await env.DB.prepare('SELECT npay_cd, item_slug, npay_kor_nm, display_nm FROM items ORDER BY is_popular DESC, display_nm ASC').all();
      const leafItems = (itemsRes.results || []).filter((it) => !isParentHeaderCode(it.npay_cd)).map((it) => {
        const c = classifyItem(it.npay_kor_nm);
        return { ...it, item_slug: c.slug, dept: c.dept, display_nm: c.displayNm };
      });
      const hospCnt = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM hospitals').first();
      const payload = {
        sidos: SIDO_LIST,
        items: leafItems,
        totals: { hospitals: hospCnt?.cnt || 0, prices: 0 },
      };
      if (leafItems.length > 0) memMetaCache = { data: payload, ts: now };
      return jsonRes(payload, 200, 600, 21600, leafItems.length === 0);
    }

    if (path === '/api/prices') {
      const sidoCd = url.searchParams.get('sido') || '110000';
      const sgguParam = (url.searchParams.get('sggu') || '').trim();
      const cleanSggu = sgguParam && sgguParam !== 'ALL' ? sgguParam : '';
      const itemCd = url.searchParams.get('item') || '';
      const sidoObj = SIDO_LIST.find((s) => s.cd === sidoCd) || SIDO_LIST[0];

      // 카테고리 '전체 보기' (ALL:mri, ALL:implant, ALL:shingles, ALL:flu, ALL:ultrasound, ALL:dosu)
      if (itemCd.startsWith('ALL:')) {
        const gSlug = itemCd.slice(4);
        const tab = POPULAR_TABS.find((t) => t.slug === gSlug);
        if (tab && tab.quickOptions && tab.quickOptions.length) {
          const codes = tab.quickOptions.map((q) => q.code);
          const labelByCode = Object.fromEntries(tab.quickOptions.map((q) => [q.code, q.label]));
          const ph = codes.map(() => '?').join(',');
          let source = 'cache';
          let apiError = '';
          let fallbackUsed = false;

          const queryAllSido = async () => (await env.DB.prepare(
            `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_cd, h.sggu_nm, p.npay_cd, p.cur_amt, p.yadm_npay_nm
             FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
             WHERE p.npay_cd IN (${ph}) AND h.sido_cd = ? AND p.cur_amt > 0
             ORDER BY p.cur_amt ASC LIMIT 400`
          ).bind(...codes, sidoObj.cd).all()).results || [];

          let rows = [];
          if (cleanSggu) {
            rows = (await env.DB.prepare(
              `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_cd, h.sggu_nm, p.npay_cd, p.cur_amt, p.yadm_npay_nm
               FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
               WHERE p.npay_cd IN (${ph}) AND h.sido_cd = ? AND h.sggu_cd = ? AND p.cur_amt > 0
               ORDER BY p.cur_amt ASC LIMIT 300`
            ).bind(...codes, sidoObj.cd, cleanSggu).all()).results || [];
            if (!rows.length) {
              rows = await queryAllSido();
              if (!rows.length) {
                const liveRes = await fetchAndCachePricesOnDemand(env, sidoObj.cd, tab.defaultCode, '', '', true);
                source = liveRes.source;
                apiError = liveRes.error || '';
                rows = await queryAllSido();
              }
              if (rows.length) fallbackUsed = true;
            }
          } else {
            rows = await queryAllSido();
            if (!rows.length) {
              const liveRes = await fetchAndCachePricesOnDemand(env, sidoObj.cd, tab.defaultCode, '', '', true);
              source = liveRes.source;
              apiError = liveRes.error || '';
              rows = await queryAllSido();
            }
          }

          const totalSidoRow = await env.DB.prepare(
            `SELECT COUNT(*) AS cnt FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
             WHERE p.npay_cd IN (${ph}) AND h.sido_cd = ? AND p.cur_amt > 0`
          ).bind(...codes, sidoObj.cd).first();

          const sgguRows = { results: await getSgguListCached(env.DB, sidoObj.cd) };

          const tagged = rows.map((r) => ({ ...r, item_short_label: labelByCode[r.npay_cd] || '' }));
          const synthItem = {
            npay_cd: itemCd,
            item_slug: tab.slug,
            npay_kor_nm: `${tab.label} 주요 ${tab.quickOptions.length}종 통합`,
            ai_summary: tab.summary,
            ai_tip: tab.tip,
            unit: tab.unit,
            default_qty: tab.defaultQty,
          };
          return jsonRes({
            source,
            apiError,
            fallbackUsed,
            isGroupAll: true,
            sidoCd: sidoObj.cd,
            sidoName: sidoObj.nm,
            sgguCd: cleanSggu || 'ALL',
            totalSidoCount: totalSidoRow?.cnt || tagged.length,
            sgguList: sgguRows.results || [],
            item: synthItem,
            guide: getGuideForItem(synthItem),
            hospitals: tagged,
          }, 200, source === 'error' ? 0 : 300, 21600, source === 'error' || tagged.length === 0);
        }
      }

      // 2단계 중분류/진료과 통합 조회 (GRP:<dept>|<subGroup> 또는 GRP:<dept>|ALL)
      if (itemCd.startsWith('GRP:')) {
        const raw = itemCd.slice(4);
        const sep = raw.indexOf('|');
        const deptId = sep >= 0 ? raw.slice(0, sep) : raw;
        const subName = sep >= 0 ? raw.slice(sep + 1) : 'ALL';
        const deptObj = DEPT_LIST.find((x) => x.id === deptId);
        const allItemsRes = await env.DB.prepare('SELECT npay_cd, npay_kor_nm FROM items ORDER BY is_popular DESC, npay_cd ASC').all();
        const matchedItems = (allItemsRes.results || []).filter((it) => {
          if (isParentHeaderCode(it.npay_cd)) return false;
          const d = classifyDept(it.npay_kor_nm);
          if (d !== deptId) return false;
          if (subName === 'ALL') return true;
          return classifySubGroupServer(deptId, it.npay_kor_nm) === subName;
        });

        const selected = matchedItems.slice(0, 80);
        const codes = selected.map((x) => x.npay_cd);
        const labelByCode = Object.fromEntries(
          selected.map((x) => {
            const parts = String(x.npay_kor_nm || '').split('/').map((s) => s.trim()).filter(Boolean);
            const clean = parts.length > 1 ? parts[parts.length - 1] : (parts[0] || '');
            return [x.npay_cd, clean.length > 20 ? clean.slice(0, 19) + '…' : clean];
          })
        );

        let source = 'cache';
        let apiError = '';
        let fallbackUsed = false;
        let rows = [];
        let totalSidoCount = 0;

        if (codes.length) {
          const ph = codes.map(() => '?').join(',');
          const queryGrpSido = async () => (await env.DB.prepare(
            `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_cd, h.sggu_nm, p.npay_cd, p.cur_amt, p.yadm_npay_nm
             FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
             WHERE p.npay_cd IN (${ph}) AND h.sido_cd = ? AND p.cur_amt > 0
             ORDER BY p.cur_amt ASC LIMIT 400`
          ).bind(...codes, sidoObj.cd).all()).results || [];

          if (cleanSggu) {
            rows = (await env.DB.prepare(
              `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_cd, h.sggu_nm, p.npay_cd, p.cur_amt, p.yadm_npay_nm
               FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
               WHERE p.npay_cd IN (${ph}) AND h.sido_cd = ? AND h.sggu_cd = ? AND p.cur_amt > 0
               ORDER BY p.cur_amt ASC LIMIT 300`
            ).bind(...codes, sidoObj.cd, cleanSggu).all()).results || [];
            if (!rows.length) {
              rows = await queryGrpSido();
              if (!rows.length) {
                for (const repCode of codes.slice(0, 2)) {
                  const liveRes = await fetchAndCachePricesOnDemand(env, sidoObj.cd, repCode, '', '', true);
                  source = liveRes.source;
                  apiError = liveRes.error || '';
                }
                rows = await queryGrpSido();
              }
              if (rows.length) fallbackUsed = true;
            }
          } else {
            rows = await queryGrpSido();
            if (!rows.length) {
              for (const repCode of codes.slice(0, 2)) {
                const liveRes = await fetchAndCachePricesOnDemand(env, sidoObj.cd, repCode, '', '', true);
                source = liveRes.source;
                apiError = liveRes.error || '';
              }
              rows = await queryGrpSido();
            }
          }

          const totalSidoRow = await env.DB.prepare(
            `SELECT COUNT(*) AS cnt FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
             WHERE p.npay_cd IN (${ph}) AND h.sido_cd = ? AND p.cur_amt > 0`
          ).bind(...codes, sidoObj.cd).first();
          totalSidoCount = totalSidoRow?.cnt || rows.length;
        }

        const sgguRows = { results: await getSgguListCached(env.DB, sidoObj.cd) };

        const tagged = rows.map((r) => ({ ...r, item_short_label: labelByCode[r.npay_cd] || '' }));
        const grpTitle = subName === 'ALL'
          ? `${deptObj ? deptObj.label.replace(/^[^가-힣a-zA-Z]+/, '').trim() : '선택 진료과'} 전체 (${matchedItems.length}개 항목 통합)`
          : `${subName} (${matchedItems.length}개 항목 통합)`;
        const synthItem = {
          npay_cd: itemCd,
          item_slug: deptId,
          npay_kor_nm: grpTitle,
          ai_summary: `${subName === 'ALL' ? '선택하신 진료과' : subName}에 속한 심평원 공식 비급여 항목을 한데 모아 전국 병원급 비급여 최저가를 쉽게 비교할 수 있게 정리했어요.`,
          ai_tip: '병원마다 사용하는 재료·장비·세부 항목이 다르므로 각 카드의 세부 항목 표시와 가격표를 함께 확인해 보세요.',
          unit: '회',
          default_qty: 1,
        };
        return jsonRes({
          source,
          apiError,
          fallbackUsed,
          isGroupAll: true,
          sidoCd: sidoObj.cd,
          sidoName: sidoObj.nm,
          sgguCd: cleanSggu || 'ALL',
          totalSidoCount,
          sgguList: sgguRows.results || [],
          item: synthItem,
          guide: getGuideForItem(synthItem),
          hospitals: tagged,
        }, 200, source === 'error' ? 0 : 300, 21600, source === 'error' || tagged.length === 0);
      }

      let source = 'cache';
      let apiError = '';
      let fallbackUsed = false;
      let fallbackScope = '';
      let fallbackCatLabel = '';
      let isGroupAllFallback = false;

      const sidoQuerySql = `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_cd, h.sggu_nm, p.cur_amt, p.yadm_npay_nm
         FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
         WHERE p.npay_cd = ? AND h.sido_cd = ?
         ORDER BY p.cur_amt ASC LIMIT 500`;

      const queryParentTabFallback = async (targetSggu = '') => {
        const parentTab = POPULAR_TABS.find((t) => (t.quickOptions || []).some((q) => q.code === itemCd));
        if (!parentTab || !parentTab.quickOptions || !parentTab.quickOptions.length) return null;
        const codes = parentTab.quickOptions.map((q) => q.code);
        const labelByCode = Object.fromEntries(parentTab.quickOptions.map((q) => [q.code, q.label]));
        const ph = codes.map(() => '?').join(',');
        const sql = targetSggu
          ? `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_cd, h.sggu_nm, p.npay_cd, p.cur_amt, p.yadm_npay_nm
             FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
             WHERE p.npay_cd IN (${ph}) AND h.sido_cd = ? AND h.sggu_cd = ? AND p.cur_amt > 0
             ORDER BY p.cur_amt ASC LIMIT 300`
          : `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_cd, h.sggu_nm, p.npay_cd, p.cur_amt, p.yadm_npay_nm
             FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
             WHERE p.npay_cd IN (${ph}) AND h.sido_cd = ? AND p.cur_amt > 0
             ORDER BY p.cur_amt ASC LIMIT 400`;
        const binds = targetSggu ? [...codes, sidoObj.cd, targetSggu] : [...codes, sidoObj.cd];
        const catRows = (await env.DB.prepare(sql).bind(...binds).all()).results || [];
        if (!catRows.length) return null;
        return {
          label: parentTab.label,
          rows: catRows.map((r) => ({ ...r, item_short_label: labelByCode[r.npay_cd] || '' })),
        };
      };

      let hospRes;
      if (cleanSggu) {
        hospRes = await env.DB.prepare(
          `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_cd, h.sggu_nm, p.cur_amt, p.yadm_npay_nm
           FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
           WHERE p.npay_cd = ? AND h.sido_cd = ? AND h.sggu_cd = ?
           ORDER BY p.cur_amt ASC LIMIT 300`
        ).bind(itemCd, sidoObj.cd, cleanSggu).all();

        // DB 우선 3단계 즉시 폴백: 1) 선택한 구 전체 상위 카테고리 -> 2) 시·도 전체 동일 항목 -> 3) 시·도 전체 상위 카테고리
        if (!hospRes.results || hospRes.results.length === 0) {
          const sgguCatFb = await queryParentTabFallback(cleanSggu);
          if (sgguCatFb) {
            hospRes = { results: sgguCatFb.rows };
            fallbackUsed = true;
            fallbackScope = 'sggu';
            fallbackCatLabel = sgguCatFb.label;
            isGroupAllFallback = true;
          } else {
            let sidoRes = await env.DB.prepare(sidoQuerySql).bind(itemCd, sidoObj.cd).all();
            if (sidoRes.results && sidoRes.results.length > 0) {
              hospRes = sidoRes;
              fallbackUsed = true;
              fallbackScope = 'sido';
            } else {
              const catFb = await queryParentTabFallback('');
              if (catFb) {
                hospRes = { results: catFb.rows };
                fallbackUsed = true;
                fallbackScope = 'sido';
                fallbackCatLabel = catFb.label;
                isGroupAllFallback = true;
              } else {
                const fbLive = await fetchAndCachePricesOnDemand(env, sidoObj.cd, itemCd, '', '', true);
                source = fbLive.source;
                apiError = fbLive.error || '';
                if (fbLive.fetched > 0) {
                  sidoRes = await env.DB.prepare(sidoQuerySql).bind(itemCd, sidoObj.cd).all();
                  if (sidoRes.results && sidoRes.results.length > 0) {
                    hospRes = sidoRes;
                    fallbackUsed = true;
                    fallbackScope = 'sido';
                  }
                }
              }
            }
          }
        }
      } else {
        hospRes = await env.DB.prepare(sidoQuerySql).bind(itemCd, sidoObj.cd).all();
        if (!hospRes.results || hospRes.results.length === 0) {
          const catFb = await queryParentTabFallback('');
          if (catFb) {
            hospRes = { results: catFb.rows };
            fallbackUsed = true;
            fallbackScope = 'sido';
            fallbackCatLabel = catFb.label;
            isGroupAllFallback = true;
          } else {
            const liveRes = await fetchAndCachePricesOnDemand(env, sidoObj.cd, itemCd, '', '', true);
            source = liveRes.source;
            apiError = liveRes.error || '';
            if (liveRes.fetched > 0) {
              hospRes = await env.DB.prepare(sidoQuerySql).bind(itemCd, sidoObj.cd).all();
            }
          }
        }
      }

      const totalSidoRow = await env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
         WHERE p.npay_cd = ? AND h.sido_cd = ?`
      ).bind(itemCd, sidoObj.cd).first();

      const sgguRows = { results: await getSgguListCached(env.DB, sidoObj.cd) };

      const itemRow = await env.DB.prepare('SELECT * FROM items WHERE npay_cd = ?').bind(itemCd).first();
      return jsonRes({
        source,
        apiError,
        fallbackUsed,
        fallbackScope,
        fallbackCatLabel,
        isGroupAll: isGroupAllFallback,
        sidoCd: sidoObj.cd,
        sidoName: sidoObj.nm,
        sgguCd: cleanSggu || 'ALL',
        totalSidoCount: totalSidoRow?.cnt || (hospRes.results || []).length,
        sgguList: sgguRows.results || [],
        item: itemRow,
        guide: getGuideForItem(itemRow),
        hospitals: hospRes.results || [],
      }, 200, source === 'error' ? 0 : 300, 21600, source === 'error' || (hospRes.results || []).length === 0);
    }

    const parts = path.split('/').filter(Boolean);

    // A) /price/{itemSlug}[/{sidoSlug}[/{sgguNmOrCd}]] SSR SEO 랜딩 페이지
    if (parts[0] === 'price' && parts.length >= 2) {
      const itemSlug = decodeURIComponent(parts[1]).toLowerCase();
      const tab = POPULAR_TABS.find((t) => t.slug === itemSlug);
      if (tab) {
        const sidoSeg = parts[2] ? decodeURIComponent(parts[2]).toLowerCase() : '';
        const sidoObj = sidoSeg ? SIDO_LIST.find((s) => s.slug === sidoSeg || s.cd === sidoSeg || s.nm === sidoSeg) : null;
        const sgguSeg = parts[3] ? decodeURIComponent(parts[3]).trim() : '';

        let matchedSgguCd = 'ALL';
        let matchedSgguNm = '';
        let hospitals = [];
        let sidoAvg = 0;
        let siblingDistricts = [];

        // v4.3 D1 최적화: 기존 4회 풀스캔 조인 쿼리 -> 단일 인덱스 쿼리 + 메모리 집계
        if (sidoObj) {
          const allSidoRows = (await env.DB.prepare(
            `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_nm, h.sggu_cd, h.sggu_nm, p.cur_amt
             FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
             WHERE p.npay_cd = ? AND h.sido_cd = ? AND p.cur_amt > 0
             ORDER BY p.cur_amt ASC`
          ).bind(tab.defaultCode, sidoObj.cd).all()).results || [];

          if (allSidoRows.length) {
            const totalAmt = allSidoRows.reduce((acc, r) => acc + Number(r.cur_amt || 0), 0);
            sidoAvg = Math.round(totalAmt / allSidoRows.length);
          }

          if (sgguSeg) {
            const matchedRow = allSidoRows.find(
              (r) => r.sggu_nm && r.sggu_nm !== '전체' && (r.sggu_nm === sgguSeg || r.sggu_cd === sgguSeg)
            );
            if (matchedRow) {
              matchedSgguCd = matchedRow.sggu_cd || 'ALL';
              matchedSgguNm = matchedRow.sggu_nm;
            } else {
              matchedSgguNm = sgguSeg;
            }
            hospitals = allSidoRows
              .filter((r) => r.sggu_nm === matchedSgguNm || (matchedSgguCd !== 'ALL' && r.sggu_cd === matchedSgguCd))
              .slice(0, 200);
          } else {
            hospitals = allSidoRows.slice(0, 200);
          }

          const distMap = new Map();
          for (const r of allSidoRows) {
            if (!r.sggu_nm || r.sggu_nm === '전체') continue;
            if (matchedSgguNm && r.sggu_nm === matchedSgguNm) continue;
            let set = distMap.get(r.sggu_nm);
            if (!set) {
              set = new Set();
              distMap.set(r.sggu_nm, set);
            }
            set.add(r.ykiho);
          }
          siblingDistricts = [...distMap.entries()]
            .map(([sggu_nm, set]) => ({ sggu_nm, cnt: set.size }))
            .filter((d) => d.cnt >= 3)
            .sort((a, b) => b.cnt - a.cnt)
            .slice(0, matchedSgguNm ? 12 : 15)
            .map((r) => ({
              label: `${r.sggu_nm} (${r.cnt}곳)`,
              href: `/price/${tab.slug}/${sidoObj.slug}/${encodeURIComponent(r.sggu_nm)}`,
            }));
        } else {
          const allNatRows = (await env.DB.prepare(
            `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_cd, h.sido_nm, h.sggu_nm, p.cur_amt
             FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
             WHERE p.npay_cd = ? AND p.cur_amt > 0
             ORDER BY p.cur_amt ASC`
          ).bind(tab.defaultCode).all()).results || [];

          hospitals = allNatRows.slice(0, 200);

          const provMap = new Map();
          for (const r of allNatRows) {
            if (!r.sido_cd) continue;
            let set = provMap.get(r.sido_cd);
            if (!set) {
              set = new Set();
              provMap.set(r.sido_cd, set);
            }
            set.add(r.ykiho);
          }
          siblingDistricts = [...provMap.entries()]
            .map(([sido_cd, set]) => ({ sido_cd, cnt: set.size }))
            .filter((p) => p.cnt >= 3)
            .sort((a, b) => b.cnt - a.cnt)
            .map((r) => {
              const so = SIDO_LIST.find((s) => s.cd === r.sido_cd);
              return so ? { label: `${so.nm} (${r.cnt}곳)`, href: `/price/${tab.slug}/${so.slug}` } : null;
            })
            .filter(Boolean);
        }

        let canonicalUrl = `https://ulmacare.com/price/${tab.slug}`;
        if (sidoObj) canonicalUrl += `/${sidoObj.slug}`;
        if (sidoObj && matchedSgguNm) canonicalUrl += `/${encodeURIComponent(matchedSgguNm)}`;

        const bundle = buildSeoLandingBundle({
          tab,
          sidoObj,
          sgguNm: matchedSgguNm,
          hospitals,
          sidoAvg,
          siblingDistricts,
          canonicalUrl,
        });

        return new Response(
          renderAppHtml({
            seoTitle: bundle.seoTitle,
            seoDesc: bundle.seoDesc,
            seoUrl: url.href,
            canonicalUrl,
            robotsMeta: bundle.robotsMeta,
            seoJsonLd: bundle.seoJsonLd,
            seoSectionHtml: bundle.seoSectionHtml,
            initialSido: sidoObj ? sidoObj.cd : '110000',
            initialItem: tab.defaultCode,
            initialSggu: matchedSgguCd,
            initialHospitalYkiho: '',
          }),
          { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=86400' } }
        );
      }
    }

    // B) Legacy /{sidoCd}/{itemCd} URL -> 인기 6대 대표 코드면 /price/... 로 301 영구 리다이렉트 (중복 색인 방지)
    if (parts.length === 2 && SIDO_LIST.some((s) => s.cd === parts[0])) {
      const legacySido = SIDO_LIST.find((s) => s.cd === parts[0]);
      const legacyItem = decodeURIComponent(parts[1]);
      const legacyTab = POPULAR_TABS.find((t) => t.defaultCode === legacyItem);
      const legacySggu = (url.searchParams.get('sggu') || '').trim();
      if (legacySido && legacyTab) {
        let dest = `https://ulmacare.com/price/${legacyTab.slug}/${legacySido.slug}`;
        if (legacySggu && legacySggu !== 'ALL') {
          const sr = await env.DB.prepare('SELECT sggu_nm FROM hospitals WHERE sido_cd = ? AND sggu_cd = ? LIMIT 1')
            .bind(legacySido.cd, legacySggu).first();
          if (sr?.sggu_nm && sr.sggu_nm !== '전체') dest += `/${encodeURIComponent(sr.sggu_nm)}`;
        }
        return Response.redirect(dest, 301);
      }
    }

    // C) Home, /hospital/:ykiho, or non-popular item route
    const initialHospitalYkiho = (parts.length >= 2 && parts[0] === 'hospital') ? decodeURIComponent(parts[1]) : '';
    const qsSido = url.searchParams.get('sido') || '';
    const qsItem = url.searchParams.get('item') || '';
    const qsSggu = url.searchParams.get('sggu') || 'ALL';
    const initialSido = (!initialHospitalYkiho && parts.length >= 2 && SIDO_LIST.some((s) => s.cd === parts[0]))
      ? parts[0]
      : (SIDO_LIST.some((s) => s.cd === qsSido) ? qsSido : '110000');
    const isLegacySidoPath = !initialHospitalYkiho && parts.length >= 2 && SIDO_LIST.some((s) => s.cd === parts[0]);
    const initialItem = isLegacySidoPath ? decodeURIComponent(parts[1]) : qsItem;
    const initialSggu = qsSggu || 'ALL';

    const sidoNameSeo = SIDO_LIST.find((s) => s.cd === initialSido)?.nm || '서울';
    let seoTitle = '얼마케어 (ulmacare.com) · 전국 병원급 753개 비급여 진료비 최저가 & 총치료비 판독기';
    let seoDesc = '심평원 공식 데이터 기반 전국 17개 시·도 병원급 이상(종합·전문·치과·한방병원) 753개 비급여 진료비 최저가, 가성비 신호등, 총치료비 자동 계산기.';
    let canonicalUrl = 'https://ulmacare.com/';
    let robotsMeta = 'index, follow';

    if (initialHospitalYkiho) {
      canonicalUrl = `https://ulmacare.com/hospital/${encodeURIComponent(initialHospitalYkiho)}`;
      const hSeo = await env.DB.prepare('SELECT yadm_nm, sido_nm, sggu_nm FROM hospitals WHERE ykiho = ?').bind(initialHospitalYkiho).first();
      const pCnt = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM prices WHERE ykiho = ? AND cur_amt > 0').bind(initialHospitalYkiho).first();
      robotsMeta = (pCnt?.cnt || 0) >= 3 ? 'index, follow' : 'noindex, follow';
      if (hSeo?.yadm_nm) {
        seoTitle = `${hSeo.yadm_nm} 비급여 진료비 가격표 (2026) · 얼마케어`;
        seoDesc = `${hSeo.sido_nm || ''} ${hSeo.sggu_nm || ''} ${hSeo.yadm_nm}의 심평원 공식 비급여 진료비 ${pCnt?.cnt || 0}개 항목 전체 가격표를 로그인 없이 바로 확인하세요.`;
      }
    } else if (initialItem) {
      canonicalUrl = `https://ulmacare.com/${encodeURIComponent(initialSido)}/${encodeURIComponent(initialItem)}`;
      const seoItemRow = await env.DB.prepare('SELECT npay_kor_nm FROM items WHERE npay_cd = ?').bind(initialItem).first();
      const itemCnt = await env.DB.prepare(
        'SELECT COUNT(DISTINCT p.ykiho) AS cnt FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho WHERE p.npay_cd = ? AND h.sido_cd = ? AND p.cur_amt > 0'
      ).bind(initialItem, initialSido).first();
      robotsMeta = (itemCnt?.cnt || 0) >= 3 ? 'index, follow' : 'noindex, follow';
      if (seoItemRow?.npay_kor_nm) {
        seoTitle = `${sidoNameSeo} ${seoItemRow.npay_kor_nm} 비급여 가격 비교 · 얼마케어`;
        seoDesc = `${sidoNameSeo} 지역 ${seoItemRow.npay_kor_nm} 심평원 공식 비급여 진료비 최저가·평균가 비교 및 총치료비 자동 계산기.`;
      }
    }

    return new Response(
      renderAppHtml({ seoTitle, seoDesc, seoUrl: url.href, canonicalUrl, robotsMeta, seoJsonLd: '', seoSectionHtml: '', initialSido, initialItem, initialSggu, initialHospitalYkiho }),
      { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': initialHospitalYkiho ? 'public, max-age=0, s-maxage=86400' : 'public, max-age=0, s-maxage=3600' } }
    );
  },

  // Cloudflare Cron Trigger: 3-Track 안전 순환 수집 (서브리퀘스트/실행시간 한도 내 최대 3건/회)
  async scheduled(event, env, ctx) {
    if (!env.HIRA_API_KEY) return;
    await ensureAllItemsLoaded(env);
    await ensureCacheTable(env.DB);

    const freshRows = await env.DB.prepare(
      `SELECT cache_key FROM cache_log WHERE datetime(fetched_at) >= datetime('now', '-30 days')`
    ).all();
    const cachedSet = new Set((freshRows.results || []).map((r) => r.cache_key));

    let done = 0;
    const MAX_PER_RUN = 3;

    // 1트랙: 주요 16개 대표 비급여 × 전국 17개 시·도 병원급 이상 전체 채우기
    for (const sidoCd of PREWARM_SIDOS) {
      for (const itemCd of PREWARM_ITEMS) {
        if (done >= MAX_PER_RUN) return;
        const key = `${sidoCd}:${itemCd}`;
        if (cachedSet.has(key)) continue;
        await fetchAndCachePricesOnDemand(env, sidoCd, itemCd, '', '');
        cachedSet.add(key);
        done++;
      }
    }

    // 2트랙: 전국 시·군·구 단위 6대 인기 비급여 병원급 순환 수집 (서울 25개 구 우선 → 전국 확장)
    const allSggus = await env.DB.prepare(
      `SELECT DISTINCT sido_cd, sggu_cd
       FROM hospitals
       WHERE sido_cd != '' AND sggu_cd != '' AND sggu_cd != '000000'
       ORDER BY CASE WHEN sido_cd = '110000' THEN 0 ELSE 1 END, sido_cd ASC, sggu_cd ASC`
    ).all();
    const top6 = ['MX1220000', 'UB0010051', 'HE1110000', '3Z5200303', '3Z5201118', 'EB4410000'];
    for (const row of (allSggus.results || [])) {
      for (const itemCd of top6) {
        if (done >= MAX_PER_RUN) return;
        const key = `${row.sido_cd}:${row.sggu_cd}:${itemCd}`;
        if (cachedSet.has(key)) continue;
        await fetchAndCachePricesOnDemand(env, row.sido_cd, itemCd, row.sggu_cd, '');
        cachedSet.add(key);
        done++;
      }
    }

    // 4트랙: 서울 기준 나머지 753개 전체 항목 점진적 채우기
    if (done < MAX_PER_RUN) {
      const allItems = await env.DB.prepare('SELECT npay_cd FROM items ORDER BY is_popular DESC, npay_cd ASC').all();
      for (const row of (allItems.results || [])) {
        if (done >= MAX_PER_RUN) return;
        if (isParentHeaderCode(row.npay_cd)) continue;
        const key = `110000:${row.npay_cd}`;
        if (cachedSet.has(key)) continue;
        await fetchAndCachePricesOnDemand(env, '110000', row.npay_cd, '', '');
        cachedSet.add(key);
        done++;
      }
    }
  },
};
