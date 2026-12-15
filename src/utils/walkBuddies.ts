import {DogSize, WalkBuddyPlan} from '../types';

export const TEMPERAMENT_TAGS = [
  '비슷한 체급 선호',
  '친구 좋아해요',
  '소심해서 천천히 인사해요',
  '소형견 친구 선호',
  '리드줄 매너 산책',
  '간식 알레르기 주의',
  '활발한 놀이 선호',
];

const SIZE_RANK: Record<DogSize, number> = {
  소형견: 0,
  중형견: 1,
  대형견: 2,
};

export function getDogSizeDiff(sizeA: DogSize, sizeB: DogSize): number {
  return Math.abs(SIZE_RANK[sizeA] - SIZE_RANK[sizeB]);
}

export function prefersSimilarSizeMatch(
  plan: WalkBuddyPlan,
  targetSize: DogSize,
): boolean {
  const tags = plan.temperamentTags;
  if (tags.includes('비슷한 체급 선호')) {
    return plan.dogSize === targetSize;
  }
  if (targetSize === '소형견' && tags.includes('소형견 친구 선호')) {
    return true;
  }
  if (targetSize === '중형견' && tags.includes('중형견 친구 선호')) {
    return true;
  }
  if (targetSize === '대형견' && tags.includes('대형견 친구 선호')) {
    return true;
  }
  return false;
}

export function parseDistanceMeters(distanceLabel?: string): number {
  if (!distanceLabel) return 9999;
  const match = distanceLabel.match(/(\d+(?:\.\d+)?)\s*(km|m)/i);
  if (!match) return 9999;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return 9999;
  return match[2].toLowerCase() === 'km' ? value * 1000 : value;
}

export const SAFE_PRESET_GREETINGS = [
  '비슷한 시간대에 공원에서 만나면 가볍게 인사해요!',
  '우리 아이도 순해서 잠깐 냄새 인사 나누고 싶어요 🐾',
  '리드줄 안전 거리 지키면서 같이 걸어봐요!',
];

const ALIAS_PREFIXES = [
  '포근한 발바닥',
  '햇살 산책메이트',
  '다정한 리드줄',
  '살랑이는 꼬리',
  '봄바람 산책러',
  '느긋한 코킁킁',
];

export function generateAnonymousAlias(): string {
  const prefix = ALIAS_PREFIXES[Math.floor(Math.random() * ALIAS_PREFIXES.length)];
  const num = 10 + Math.floor(Math.random() * 89);
  return `${prefix} #${num}`;
}

export function timeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function getMinutesDiff(timeA: string, timeB: string): number {
  return Math.abs(timeToMinutes(timeA) - timeToMinutes(timeB));
}

export function getCurrentRoundedHHMM(offsetMinutes = 30): string {
  const date = new Date(Date.now() + offsetMinutes * 60 * 1000);
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(Math.floor(date.getMinutes() / 10) * 10).padStart(2, '0');
  return `${h}:${m}`;
}

function addMinutesToCurrentRounded(offsetMinutes: number): string {
  return getCurrentRoundedHHMM(offsetMinutes);
}

export function buildNeighborWalkPlans(dongName?: string): WalkBuddyPlan[] {
  const area = dongName?.trim() || '우리 동네';

  const plans: WalkBuddyPlan[] = [
    {
      id: 'neighbor-buddy-1',
      anonymousAlias: '노을산책러 #17',
      dogName: '밤비',
      dogBreed: '웰시코기',
      dogSize: '중형견',
      dogAgeYears: 3,
      dogPhotoUrl: '/src/assets/images/feed_walk_corgi_1795806701726.jpg',
      dateType: 'today',
      plannedTime: addMinutesToCurrentRounded(20),
      spotArea: `${area} 중앙 공원 산책로`,
      distanceLabel: '약 320m',
      temperamentTags: ['비슷한 체급 선호', '친구 좋아해요', '리드줄 매너 산책'],
      note: '비슷한 체급 친구들과 20~30분 정도 신나게 걷고 싶어요!',
      isMine: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'neighbor-buddy-2',
      anonymousAlias: '따뜻한 솜뭉치 #52',
      dogName: '두부',
      dogBreed: '말티즈',
      dogSize: '소형견',
      dogAgeYears: 4,
      dogPhotoUrl: '/src/assets/images/feed_walk_maltese_1795806702417.jpg',
      dateType: 'today',
      plannedTime: addMinutesToCurrentRounded(45),
      spotArea: `${area} 나무데크 산책길`,
      distanceLabel: '약 480m',
      temperamentTags: ['비슷한 체급 선호', '소형견 친구 선호', '소심해서 천천히 인사해요'],
      note: '소형견 친구들과 조심스럽게 인사 나누는 걸 좋아해요!',
      isMine: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'neighbor-buddy-3',
      anonymousAlias: '바람개비 #84',
      dogName: '하루',
      dogBreed: '시바견',
      dogSize: '중형견',
      dogAgeYears: 2,
      dogPhotoUrl: '/src/assets/images/feed_walk_shiba_1795806702256.jpg',
      dateType: 'today',
      plannedTime: '18:30',
      spotArea: `${area} 천변 보행로`,
      distanceLabel: '약 610m',
      temperamentTags: ['리드줄 매너 산책', '간식 알레르기 주의'],
      note: '닭고기 알레르기가 있어서 간식 급여는 정중히 사양할게요. 같이 걸어요!',
      isMine: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'neighbor-buddy-4',
      anonymousAlias: '아침이슬 #31',
      dogName: '망고',
      dogBreed: '골든리트리버',
      dogSize: '대형견',
      dogAgeYears: 5,
      dogPhotoUrl: '/src/assets/images/dog_retriever_pastel_1795804533048.jpg',
      dateType: 'today',
      plannedTime: '08:30',
      spotArea: `${area} 넓은 잔디광장 주변`,
      distanceLabel: '약 740m',
      temperamentTags: ['비슷한 체급 선호', '친구 좋아해요', '리드줄 매너 산책'],
      note: '덩치는 크지만 순하고 배려심이 깊어요. 비슷한 체급의 대형견 친구들과 걷고 싶어요!',
      isMine: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'neighbor-buddy-5',
      anonymousAlias: '구름발자국 #63',
      dogName: '초코',
      dogBreed: '토이푸들',
      dogSize: '소형견',
      dogAgeYears: 2,
      dogPhotoUrl: '/src/assets/images/dog_maltese_pastel_1795804531957.jpg',
      dateType: 'today',
      plannedTime: '20:00',
      spotArea: `${area} 가로등 산책로`,
      distanceLabel: '약 410m',
      temperamentTags: ['활발한 놀이 선호', '소형견 친구 선호'],
      note: '저녁 식사 후 가볍게 30분 정도 밤산책 함께할 소형견 친구 찾아요.',
      isMine: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'neighbor-buddy-6',
      anonymousAlias: '모닝커피 #09',
      dogName: '호두',
      dogBreed: '웰시코기',
      dogSize: '중형견',
      dogAgeYears: 4,
      dogPhotoUrl: '/src/assets/images/dog_corgi_pastel_1795804531987.jpg',
      dateType: 'tomorrow',
      plannedTime: '08:40',
      spotArea: `${area} 작은 숲길 입구`,
      distanceLabel: '약 530m',
      temperamentTags: ['친구 좋아해요', '활발한 놀이 선호'],
      note: '내일 아침 일찍 산책 예정이에요. 비슷한 시간에 걸으실 분 인사해요!',
      isMine: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'neighbor-buddy-7',
      anonymousAlias: '산들바람 #42',
      dogName: '보리',
      dogBreed: '사모예드',
      dogSize: '대형견',
      dogAgeYears: 3,
      dogPhotoUrl: '/src/assets/images/dog_retriever_pastel_1795804533048.jpg',
      dateType: 'today',
      plannedTime: addMinutesToCurrentRounded(50),
      spotArea: `${area} 공원 외곽 트랙`,
      distanceLabel: '약 560m',
      temperamentTags: ['리드줄 매너 산책', '활발한 놀이 선호'],
      note: '시원한 바람 맞으며 30분 정도 씩씩하게 걷는 걸 좋아해요!',
      isMine: false,
      createdAt: new Date().toISOString(),
    },
  ];

  // 아직 실제 이웃 데이터가 없어 예시로 표시합니다.
  return plans.map((plan) => ({...plan, isSample: true}));
}
