import {CoatLength, DogProfile, DogSize} from '../types';

export const DOG_SIZES: DogSize[] = ['소형견', '중형견', '대형견'];

export const COAT_LENGTHS: {id: CoatLength; label: string; hint: string}[] = [
  {id: '단모', label: '단모종', hint: '짧은 털 · 추위 민감'},
  {id: '중모', label: '중모종', hint: '중간 길이 · 뻣뻣한 털'},
  {id: '장모', label: '장모종', hint: '긴 털 · 미용/엉킴 관리'},
  {id: '이중모', label: '이중모', hint: '풍성한 속털 · 털갈이'},
  {id: '곱슬모', label: '곱슬모', hint: '곱슬 털 · 정기 미용'},
];

/**
 * 견종 정보
 * - 목록: 농림축산검역본부 동물등록 통계의 국내 다수 등록 품종(믹스견·말티즈·시츄·요크셔테리어·포메라니안·
 *   진도견·치와와·스피츠·비숑프리제·푸들)을 앞에 두고, 국내에서 흔히 키우는 품종을 더했어요.
 * - 체구: 견종 표준 성견 체중 기준 (소형 10kg 미만 · 중형 10~25kg · 대형 25kg 이상)
 * - 털: 대표적인 털 유형 (등록 화면에서 바꿀 수 있어요)
 * - weight: 성견 표준 체중 범위(kg) — 입력 화면의 참고 문구로 보여줘요
 */
export interface BreedInfo {
  name: string;
  size: DogSize;
  coat: CoatLength;
  weight?: string;
}

export const BREED_INFO: BreedInfo[] = [
  // 소형견
  {name: '믹스견(소형)', size: '소형견', coat: '중모'},
  {name: '말티즈', size: '소형견', coat: '장모', weight: '2~4kg'},
  {name: '푸들', size: '소형견', coat: '곱슬모', weight: '토이 2~3kg · 미니어처 5~7kg'},
  {name: '포메라니안', size: '소형견', coat: '이중모', weight: '1.5~3kg'},
  {name: '비숑프리제', size: '소형견', coat: '곱슬모', weight: '5~8kg'},
  {name: '시츄', size: '소형견', coat: '장모', weight: '4~7kg'},
  {name: '요크셔테리어', size: '소형견', coat: '장모', weight: '2~3kg'},
  {name: '치와와', size: '소형견', coat: '단모', weight: '1.5~3kg'},
  {name: '말티푸', size: '소형견', coat: '곱슬모', weight: '2~6kg'},
  {name: '닥스훈트', size: '소형견', coat: '단모', weight: '미니어처 5kg 내외'},
  {name: '미니어처슈나우저', size: '소형견', coat: '중모', weight: '5~9kg'},
  {name: '퍼그', size: '소형견', coat: '단모', weight: '6~8kg'},
  {name: '페키니즈', size: '소형견', coat: '장모', weight: '5kg 이하'},
  {name: '파피용', size: '소형견', coat: '장모', weight: '2~5kg'},
  {name: '미니어처핀셔', size: '소형견', coat: '단모', weight: '4~5kg'},
  {name: '이탈리안그레이하운드', size: '소형견', coat: '단모', weight: '3~6kg'},
  {name: '보스턴테리어', size: '소형견', coat: '단모', weight: '5~11kg'},
  {name: '캐벌리어킹찰스스패니얼', size: '소형견', coat: '장모', weight: '6~8kg'},
  {name: '잭러셀테리어', size: '소형견', coat: '단모', weight: '6~8kg'},
  {name: '웨스트하이랜드화이트테리어', size: '소형견', coat: '중모', weight: '7~9kg'},
  {name: '셔틀랜드쉽독', size: '소형견', coat: '이중모', weight: '6~12kg'},
  {name: '꼬똥드툴레아', size: '소형견', coat: '곱슬모', weight: '4~6kg'},
  {name: '라사압소', size: '소형견', coat: '장모', weight: '6~8kg'},
  {name: '재패니즈친', size: '소형견', coat: '장모', weight: '3~4kg'},
  // 중형견
  {name: '믹스견(중형)', size: '중형견', coat: '중모'},
  {name: '진돗개', size: '중형견', coat: '이중모', weight: '15~23kg'},
  {name: '스피츠', size: '중형견', coat: '이중모', weight: '5~11kg'},
  {name: '웰시코기', size: '중형견', coat: '이중모', weight: '10~14kg'},
  {name: '비글', size: '중형견', coat: '단모', weight: '9~11kg'},
  {name: '프렌치불독', size: '중형견', coat: '단모', weight: '8~13kg'},
  {name: '시바견', size: '중형견', coat: '이중모', weight: '8~11kg'},
  {name: '보더콜리', size: '중형견', coat: '이중모', weight: '14~20kg'},
  {name: '코커스패니얼', size: '중형견', coat: '장모', weight: '12~14kg'},
  {name: '오스트레일리안셰퍼드', size: '중형견', coat: '이중모', weight: '18~29kg'},
  {name: '삽살개', size: '중형견', coat: '장모', weight: '18~30kg'},
  {name: '차우차우', size: '중형견', coat: '이중모', weight: '20~32kg'},
  {name: '샤페이', size: '중형견', coat: '단모', weight: '18~25kg'},
  {name: '스탠다드슈나우저', size: '중형견', coat: '중모', weight: '14~20kg'},
  {name: '잉글리시불독', size: '중형견', coat: '단모', weight: '18~25kg'},
  {name: '불테리어', size: '중형견', coat: '단모', weight: '22~32kg'},
  {name: '휘핏', size: '중형견', coat: '단모', weight: '9~18kg'},
  {name: '바센지', size: '중형견', coat: '단모', weight: '10~11kg'},
  {name: '잉글리시스프링거스패니얼', size: '중형견', coat: '장모', weight: '18~23kg'},
  // 대형견
  {name: '믹스견(대형)', size: '대형견', coat: '중모'},
  {name: '골든리트리버', size: '대형견', coat: '이중모', weight: '25~34kg'},
  {name: '래브라도리트리버', size: '대형견', coat: '단모', weight: '25~36kg'},
  {name: '사모예드', size: '대형견', coat: '이중모', weight: '16~30kg'},
  {name: '허스키', size: '대형견', coat: '이중모', weight: '16~27kg'},
  {name: '알래스칸말라뮤트', size: '대형견', coat: '이중모', weight: '34~39kg'},
  {name: '저먼셰퍼드', size: '대형견', coat: '이중모', weight: '22~40kg'},
  {name: '벨지안말리노이즈', size: '대형견', coat: '단모', weight: '20~30kg'},
  {name: '스탠다드푸들', size: '대형견', coat: '곱슬모', weight: '18~32kg'},
  {name: '버니즈마운틴독', size: '대형견', coat: '이중모', weight: '32~52kg'},
  {name: '그레이트피레니즈', size: '대형견', coat: '이중모', weight: '39kg 이상'},
  {name: '도베르만', size: '대형견', coat: '단모', weight: '27~45kg'},
  {name: '로트와일러', size: '대형견', coat: '단모', weight: '36~61kg'},
  {name: '달마시안', size: '대형견', coat: '단모', weight: '20~32kg'},
  {name: '와이마라너', size: '대형견', coat: '단모', weight: '25~40kg'},
  {name: '풍산개', size: '대형견', coat: '이중모'},
  {name: '아키타', size: '대형견', coat: '이중모', weight: '32~59kg'},
  {name: '올드잉글리시쉽독', size: '대형견', coat: '이중모', weight: '27~45kg'},
  {name: '그레이트데인', size: '대형견', coat: '단모', weight: '50~79kg'},
  {name: '뉴펀들랜드', size: '대형견', coat: '이중모', weight: '45~68kg'},
  {name: '세인트버나드', size: '대형견', coat: '이중모', weight: '54~82kg'},
];

export function findBreedInfo(breed: string): BreedInfo | undefined {
  const normalized = breed.replace(/\s/g, '');
  return BREED_INFO.find((b) => b.name === normalized);
}

export function getDefaultCoatLengthForBreed(breed: string): CoatLength {
  const info = findBreedInfo(breed);
  if (info) return info.coat;
  if (
    breed.includes('푸들') ||
    breed.includes('비숑') ||
    breed.includes('꼬똥') ||
    breed.includes('말티푸')
  ) {
    return '곱슬모';
  }
  if (
    breed.includes('치와와') ||
    breed.includes('비글') ||
    breed.includes('불독') ||
    breed.includes('래브라도') ||
    breed.includes('닥스훈트') ||
    breed.includes('퍼그') ||
    breed.includes('핀셔') ||
    breed.includes('그레이하운드')
  ) {
    return '단모';
  }
  if (
    breed.includes('포메라니안') ||
    breed.includes('스피츠') ||
    breed.includes('웰시코기') ||
    breed.includes('진돗개') ||
    breed.includes('진도') ||
    breed.includes('시바') ||
    breed.includes('골든') ||
    breed.includes('사모예드') ||
    breed.includes('허스키') ||
    breed.includes('말라뮤트') ||
    breed.includes('셰퍼드') ||
    breed.includes('보더콜리')
  ) {
    return '이중모';
  }
  if (breed.includes('믹스')) return '중모';
  return '장모';
}

export const BREEDS_BY_SIZE: Record<DogSize, string[]> = {
  소형견: BREED_INFO.filter((b) => b.size === '소형견').map((b) => b.name),
  중형견: BREED_INFO.filter((b) => b.size === '중형견').map((b) => b.name),
  대형견: BREED_INFO.filter((b) => b.size === '대형견').map((b) => b.name),
};

export const CUSTOM_BREED_OPTION = '직접 입력';

export const PRESET_DOG_PORTRAITS: {label: string; size: DogSize; url: string}[] = [
  {
    label: '포근한 소형견 프로필',
    size: '소형견',
    url: '/src/assets/images/dog_maltese_pastel_1795804531957.jpg',
  },
  {
    label: '발랄한 중형견 프로필',
    size: '중형견',
    url: '/src/assets/images/dog_corgi_pastel_1795804531987.jpg',
  },
  {
    label: '든든한 대형견 프로필',
    size: '대형견',
    url: '/src/assets/images/dog_retriever_pastel_1795804533048.jpg',
  },
];

export const INITIAL_DOGS: DogProfile[] = [
  {
    id: 'dog-sample-1',
    name: '몽이',
    size: '소형견',
    breed: '말티즈',
    coatLength: '장모',
    weightKg: 3.8,
    ageYears: 5,
    isNeutered: true,
    avatarMode: 'character',
    character: {
      earStyle: 'soft_floppy',
      furColor: 'white',
      expression: 'blush',
      accessory: 'pink_ribbon',
      bgTheme: 'peach',
    },
    photoUrl: '/src/assets/images/dog_maltese_pastel_1795804531957.jpg',
    createdAt: '2026-11-20T09:00:00.000Z',
  },
  {
    id: 'dog-sample-2',
    name: '보리',
    size: '중형견',
    breed: '웰시코기',
    coatLength: '이중모',
    weightKg: 11.4,
    ageYears: 2,
    isNeutered: true,
    avatarMode: 'character',
    character: {
      earStyle: 'pointy_triangle',
      furColor: 'apricot',
      expression: 'happy_smile',
      accessory: 'red_scarf',
      bgTheme: 'mint',
    },
    photoUrl: '/src/assets/images/dog_corgi_pastel_1795804531987.jpg',
    createdAt: '2026-11-20T09:05:00.000Z',
  },
];

export const PARK_BANNER_IMAGE = '/src/assets/images/walk_park_banner_1795804533412.jpg';
