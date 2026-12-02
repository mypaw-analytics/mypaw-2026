import {CoatLength, DogProfile, DogSize} from '../types';

export const DOG_SIZES: DogSize[] = ['소형견', '중형견', '대형견'];

export const COAT_LENGTHS: {id: CoatLength; label: string; hint: string}[] = [
  {id: '단모', label: '단모', hint: '짧은 털 · 추위에 민감'},
  {id: '중모', label: '중모', hint: '보통 길이 · 균형 체온'},
  {id: '장모', label: '장모', hint: '긴 털 · 더위·습기 관리'},
];

export function getDefaultCoatLengthForBreed(breed: string): CoatLength {
  if (
    breed.includes('치와와') ||
    breed.includes('비글') ||
    breed.includes('프렌치불독') ||
    breed.includes('래브라도') ||
    breed.includes('진돗개')
  ) {
    return '단모';
  }
  if (
    breed.includes('말티즈') ||
    breed.includes('푸들') ||
    breed.includes('포메라니안') ||
    breed.includes('시츄') ||
    breed.includes('골든') ||
    breed.includes('사모예드') ||
    breed.includes('보더콜리')
  ) {
    return '장모';
  }
  return '중모';
}

export const BREEDS_BY_SIZE: Record<DogSize, string[]> = {
  소형견: ['말티즈', '푸들', '포메라니안', '치와와', '시츄'],
  중형견: ['웰시코기', '비글', '프렌치불독', '진돗개', '시바견'],
  대형견: ['골든리트리버', '래브라도리트리버', '사모예드', '허스키', '보더콜리'],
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
    photoUrl: '/src/assets/images/dog_maltese_pastel_1795804531957.jpg',
    createdAt: '2026-11-20T09:00:00.000Z',
  },
  {
    id: 'dog-sample-2',
    name: '보리',
    size: '중형견',
    breed: '웰시코기',
    coatLength: '중모',
    weightKg: 11.4,
    ageYears: 2,
    photoUrl: '/src/assets/images/dog_corgi_pastel_1795804531987.jpg',
    createdAt: '2026-11-20T09:05:00.000Z',
  },
];

export const PARK_BANNER_IMAGE = '/src/assets/images/walk_park_banner_1795804533412.jpg';
