import {
  CoatLength,
  DogProfile,
  DogSize,
  RoutePoint,
  WalkLog,
  WeatherCondition,
} from '../types';
import {
  AFFILIATE_LINKS,
  AffiliateProductKey,
  resolveAffiliateLink,
} from './affiliateLinks';
import {findBreedInfo} from '../data/breeds';
import {calculateDogAgeInfo, calculateDogVetHealthStats} from './dogCare';
import {DiscoveredPlace} from './petPlacesService';
import {RECOMMENDED_TRAIL_PRESETS, RecommendedTrailPreset} from './routePath';
import {getTodayDateString} from './storage';
import {StoreProductCategory} from './storeProducts';

export {AFFILIATE_LINKS};

export type CautionSeverity = 'danger' | 'warning' | 'caution' | 'normal';

export interface WalkRecommendation {
  rawTempC: number;
  apparentTempC: number;
  maxTempGap: number;
  hasLargeTempSwing: boolean;
  needsUmbrella: boolean;
  needsMask: boolean;
  tempBandLabel: string;
  tempBadgeBg: string;
  tempBadgeText: string;
  summaryTitle: string;
  effectiveTempNote: string;
  recommendedDuration: string;
  ownerOutfit: {
    headline: string;
    items: string[];
    autoLayerTag: string | null;
    tip: string;
    keyCaution: string;
    cautionSeverity: CautionSeverity;
  };
  dogOutfit: {
    headline: string;
    items: string[];
    caution: string;
    keyCaution: string;
    cautionSeverity: CautionSeverity;
    sensitivityLevel: '높음' | '보통' | '주의';
  };
}

const DOUBLE_COAT_BREEDS = [
  '사모예드',
  '허스키',
  '골든리트리버',
  '보더콜리',
  '진돗개',
  '시바견',
  '웰시코기',
  '포메라니안',
  '스피츠',
];

/**
 * 기상청 체감온도 계산식 반영
 * - 기온 10°C 이하 & 풍속 1.3m/s 이상: 기상청 공식 체감온도(Wind Chill) 적용
 * - 기온 10°C 초과 & 바람이 부는 경우: 풍속에 따른 체감 하강 보정
 */
export function calculateApparentTemp(tempC: number, windSpeedMs: number): number {
  const safeWind = Math.max(0, windSpeedMs);
  if (tempC <= 10 && safeWind >= 1.3) {
    const vKmh = safeWind * 3.6;
    const vPow = Math.pow(vKmh, 0.16);
    const apparent = 13.12 + 0.6215 * tempC - 11.37 * vPow + 0.3965 * tempC * vPow;
    return Math.round(apparent * 10) / 10;
  }
  if (safeWind >= 2) {
    const apparent = tempC - (safeWind - 1.5) * 0.4;
    return Math.round(apparent * 10) / 10;
  }
  return tempC;
}

/**
 * 추위 위험도 (1~5) — 미국 터프츠대 수의대 TACC 기상 안전 척도의 추운 날 표를 따름
 * - 기온은 바람을 반영한 체감온도(°C)를 °F로 바꿔 표에서 찾아요.
 * - 표의 각 온도 '이하'일 때 해당 점수를 줘요. (예: 소형견은 40°F(약 4°C) 이하부터 2점)
 * - 조정: 초소형견 +1, 비·눈에 젖음 +2, 생후 6개월 미만 또는 노령견 +1, 이중모(털이 두꺼운 견종) −1
 * - 점수 의미: 1 위험 없음 · 2 위험 낮음 · 3 시간에 따라 안전하지 않을 수 있음 · 4 위험 · 5 생명 위험
 * - 방한복을 입히면 −1 (그래서 추천 화면에서 옷을 권해요)
 */
const TACC_COLD_TABLE: [number, number, number, number][] = [
  // [°F 이하, 소형, 중형, 대형]
  [50, 1, 1, 1],
  [45, 1, 1, 1],
  [40, 2, 1, 1],
  [35, 2, 1, 1],
  [30, 2, 2, 1],
  [25, 3, 2, 1],
  [20, 3, 3, 2],
  [15, 3, 3, 2],
  [10, 3, 3, 2],
  [5, 3, 3, 2],
  [0, 4, 3, 2],
  [-5, 4, 3, 3],
  [-10, 4, 4, 3],
  [-15, 5, 4, 4],
  [-20, 5, 4, 4],
  [-25, 5, 5, 5],
];

export interface ColdRisk {
  baseScore: number;
  score: number;
  /** 위험도를 올리거나 내린 조정 항목 (설명용) */
  factors: string[];
  /** 위험도를 올린 항목이 있는지 */
  hasRaisingFactor: boolean;
}

export function getColdRisk(
  apparentTempC: number,
  opts: {
    size: DogSize;
    weightKg: number;
    isDoubleCoat: boolean;
    isPuppyUnder6Months: boolean;
    isSenior: boolean;
    isWet: boolean;
  },
): ColdRisk {
  const tempF = apparentTempC * 1.8 + 32;
  const col = opts.size === '소형견' ? 1 : opts.size === '중형견' ? 2 : 3;
  let baseScore = 1;
  if (tempF <= 50) {
    // 체감온도 이하인 가장 작은 기준 온도 행을 찾음 (표보다 더 추우면 마지막 행)
    const row =
      [...TACC_COLD_TABLE].reverse().find(([limit]) => tempF <= limit) ??
      TACC_COLD_TABLE[TACC_COLD_TABLE.length - 1];
    baseScore = tempF < -25 ? 5 : row[col];
  }

  // 추위 위험이 없는 날씨에는 조정 항목을 적용하지 않아요
  if (tempF > 50) return {baseScore: 1, score: 1, factors: [], hasRaisingFactor: false};

  let score = baseScore;
  const factors: string[] = [];
  if (opts.size === '소형견' && opts.weightKg < 4.5) {
    score += 1;
    factors.push('초소형견');
  }
  if (opts.isWet) {
    score += 2;
    factors.push('비·눈 예보');
  }
  if (opts.isPuppyUnder6Months) {
    score += 1;
    factors.push('생후 6개월 미만');
  } else if (opts.isSenior) {
    score += 1;
    factors.push('노령견');
  }
  const hasRaisingFactor = factors.length > 0;
  if (opts.isDoubleCoat) {
    score -= 1;
    factors.push('이중모는 추위에 강한 편');
  }
  return {baseScore, score: Math.min(5, Math.max(1, score)), factors, hasRaisingFactor};
}

export function getWalkRecommendation(
  weather: WeatherCondition,
  dog: DogProfile | null,
): WalkRecommendation {
  const {tempC, minTempC, maxTempC, windSpeedMs, rainProb, dustLevel} = weather;
  const apparentTempC =
    weather.apparentTempC !== undefined
      ? Math.round(weather.apparentTempC * 10) / 10
      : calculateApparentTemp(tempC, windSpeedMs);

  const diffFromMax = Math.abs(maxTempC - tempC);
  const diffFromMin = Math.abs(tempC - minTempC);
  const maxTempGap = Math.round(Math.max(diffFromMax, diffFromMin) * 10) / 10;
  const hasLargeTempSwing = maxTempGap >= 10;
  const autoLayerTag = hasLargeTempSwing ? '탈착이 쉬운 겉옷(가디건, 자켓)' : null;

  const needsUmbrella = rainProb >= 60;
  const needsMask = dustLevel === '나쁨' || dustLevel === '매우나쁨';

  const size: DogSize = dog?.size ?? '소형견';
  const weightKg = dog?.weightKg ?? 5.0;
  const breed = dog?.breed ?? '반려견';
  const coatLength = dog?.coatLength ?? '중모';
  // 사용자가 고른 털 유형을 우선하고, 털 유형이 없는 예전 프로필만 견종 정보로 판단해요
  const isDoubleCoat =
    coatLength === '이중모' ||
    (!dog?.coatLength &&
      (findBreedInfo(breed)?.coat === '이중모' || DOUBLE_COAT_BREEDS.some((b) => breed.includes(b))));

  // Match temperature bands using live Open-Meteo apparent temperature (체감온도)
  const matchedTemp = apparentTempC;

  // Owner Outfit (matched against apparent temperature)
  let ownerKeyCaution = '배변봉투·물병 챙겨 여유롭게 산책';
  let ownerCautionSeverity: CautionSeverity = 'normal';
  if (matchedTemp > 26) {
    ownerKeyCaution = '자외선·열사병 주의 · 그늘 위주 이동';
    ownerCautionSeverity = 'danger';
  } else if (needsMask) {
    ownerKeyCaution = `미세먼지 '${dustLevel}' · 보건용 마스크 착용`;
    ownerCautionSeverity = 'warning';
  } else if (matchedTemp <= -2) {
    ownerKeyCaution = '빙판길·손 시림 주의 · 방풍 장갑 필수';
    ownerCautionSeverity = 'danger';
  } else if (needsUmbrella) {
    ownerKeyCaution = `강수 ${rainProb}% · 우산·미끄럼 방지화 챙기기`;
    ownerCautionSeverity = 'warning';
  } else if (hasLargeTempSwing) {
    ownerKeyCaution = `일교차 ${maxTempGap}°C · 탈착 쉬운 겉옷 필수`;
    ownerCautionSeverity = 'caution';
  } else if (matchedTemp <= 8) {
    ownerKeyCaution = '찬바람 대비 · 여닫기 편한 아우터 착용';
    ownerCautionSeverity = 'caution';
  } else if (matchedTemp > 18) {
    ownerKeyCaution = '자외선 차단 · 모자·수분 보충 챙기기';
    ownerCautionSeverity = 'caution';
  }

  let ownerOutfit: WalkRecommendation['ownerOutfit'];
  if (matchedTemp <= -2) {
    ownerOutfit = {
      headline: '두꺼운 숏패딩 & 방한 장갑',
      items: ['롱/숏 패딩 아우터', '기모 조거팬츠', '방한 장갑 & 넥워머', '미끄럼 방지 운동화'],
      autoLayerTag,
      tip: '손이 시리면 리드줄 잡기가 어려워요. 바람을 막아주는 방풍 장갑을 추천해요.',
      keyCaution: ownerKeyCaution,
      cautionSeverity: ownerCautionSeverity,
    };
  } else if (matchedTemp <= 8) {
    ownerOutfit = {
      headline: '후리스 또는 경량 패딩 & 바람막이',
      items: ['보아 후리스 자켓', '맨투맨 이너', '트레이닝 조거팬츠', '쿠션감 있는 운동화'],
      autoLayerTag,
      tip: '체감온도가 쌀쌀하므로 지퍼로 쉽게 여닫을 수 있는 아우터가 활동하기 좋아요.',
      keyCaution: ownerKeyCaution,
      cautionSeverity: ownerCautionSeverity,
    };
  } else if (matchedTemp <= 18) {
    ownerOutfit = {
      headline: '가벼운 바람막이 & 활동성 좋은 긴팔',
      items: ['경량 바람막이', '면 긴팔 티셔츠', '신축성 좋은 조거팬츠', '러닝화·스니커즈'],
      autoLayerTag,
      tip: '산책하기 쾌적한 체감온도예요. 배변봉투와 물통을 넣을 크로스백을 챙기세요.',
      keyCaution: ownerKeyCaution,
      cautionSeverity: ownerCautionSeverity,
    };
  } else if (matchedTemp <= 26) {
    ownerOutfit = {
      headline: '통기성 좋은 반팔 & 가벼운 활동복',
      items: ['기능성 반팔 티셔츠', '반바지 또는 린넨 팬츠', '모자(볼캡)', '메쉬 소재 운동화'],
      autoLayerTag,
      tip: '햇볕이 따뜻할 땐 가벼운 캡 모자로 자외선을 가려주면 한결 쾌적해요.',
      keyCaution: ownerKeyCaution,
      cautionSeverity: ownerCautionSeverity,
    };
  } else {
    ownerOutfit = {
      headline: '기능성 쿨링 반팔 & 통풍 팬츠',
      items: ['흡한속건 기능성 반팔', '가벼운 반바지', '자외선 차단 모자', '통풍 좋은 러닝화'],
      autoLayerTag,
      tip: '한낮 직사광선은 피하고, 가볍고 땀이 빨리 마르는 기능성 복장이 안전해요.',
      keyCaution: ownerKeyCaution,
      cautionSeverity: ownerCautionSeverity,
    };
  }

  if (autoLayerTag && !ownerOutfit.items.includes(autoLayerTag)) {
    ownerOutfit.items = [...ownerOutfit.items, autoLayerTag];
  }

  // Dog Outfit & Care Tips (using apparentTempC)
  let dogOutfit: WalkRecommendation['dogOutfit'];
  let tempBandLabel = '산책하기 좋은 날씨';
  let tempBadgeBg = 'bg-[#EEF6F0]';
  let tempBadgeText = 'text-[#2E6A47]';
  let summaryTitle = '가볍고 기분 좋은 산책 시간';
  let recommendedDuration = '30~45분';

  // ---- 추위 위험도: 미국 터프츠대 수의대 TACC 기상 안전 척도(Tufts Animal Care and Condition) 기준 ----
  const ageInfo = dog ? calculateDogAgeInfo(dog.birthDate, dog.ageYears ?? 3) : null;
  const coldRisk = getColdRisk(apparentTempC, {
    size,
    weightKg,
    isDoubleCoat,
    isPuppyUnder6Months: Boolean(ageInfo && ageInfo.totalMonths < 6),
    isSenior: ageInfo?.lifeStage === 'senior',
    isWet: needsUmbrella,
  });
  const dogLabel = dog?.name ?? size;
  const factorNote = coldRisk.factors.length > 0 ? ` (${coldRisk.factors.join(', ')})` : '';
  const shortCoatNote =
    (coatLength === '단모' ? ' 단모종이라 몸으로 느끼는 추위가 더 클 수 있어요.' : '') +
    (needsUmbrella ? ' 털이 젖으면 체온을 빠르게 잃으니 우비로 몸이 젖지 않게 해주세요.' : '');

  if (coldRisk.score >= 5) {
    tempBandLabel = '극한 추위 · 실외 산책 자제';
    tempBadgeBg = 'bg-[#FDECEA]';
    tempBadgeText = 'text-[#B0413A]';
    summaryTitle = '오늘은 실내 놀이로 대신해 주세요';
    recommendedDuration = '배변만 잠깐 (5분 이내)';
    dogOutfit = {
      headline: '실외 산책 자제 · 실내 놀이 추천',
      items: ['두꺼운 방한복 (배변 외출 시)', '노즈워크·터그 등 실내 놀이', '귀가 후 발 닦고 말리기'],
      caution: `체감 ${apparentTempC}°C는 ${dogLabel}에게 생명이 위험할 수 있는 추위예요${factorNote}. 배변만 짧게 다녀오고, 떨다가 갑자기 떨림이 멈추면 저체온이 심해진 신호일 수 있으니 바로 동물병원에 연락하세요.`,
      keyCaution: '생명 위험 수준 추위 · 배변만 짧게',
      cautionSeverity: 'danger',
      sensitivityLevel: '주의',
    };
  } else if (coldRisk.score === 4) {
    tempBandLabel = '위험한 추위 · 짧게';
    tempBadgeBg = 'bg-[#FDECEA]';
    tempBadgeText = 'text-[#B0413A]';
    summaryTitle = '방한복 입히고 꼭 필요한 만큼만 걸어요';
    recommendedDuration = '10분 이내';
    dogOutfit = {
      headline: '두꺼운 방한복 필수 + 짧은 산책',
      items: ['패딩 올인원 또는 두꺼운 패딩', '귀·목 워머', '발 보호 밤 또는 신발'],
      caution: `체감 ${apparentTempC}°C는 ${dogLabel}에게 위험해질 수 있는 추위예요${factorNote}.${shortCoatNote} 방한복을 입혀도 오래 걷지 말고, 떨거나 발을 들면 바로 귀가하세요.`,
      keyCaution: '위험 추위 · 방한복 필수, 10분 이내',
      cautionSeverity: 'danger',
      sensitivityLevel: '주의',
    };
  } else if (coldRisk.score === 3) {
    tempBandLabel = '추위 주의 · 보온 필수';
    tempBadgeBg = 'bg-[#EEF5FB]';
    tempBadgeText = 'text-[#2D5E88]';
    summaryTitle = '따뜻하게 입히고 짧게 다녀오세요';
    recommendedDuration = '15~20분';
    dogOutfit = {
      headline: '보온 패딩 조끼나 기모 옷 필수',
      items: ['패딩 조끼 또는 기모 후드', '발 보호 밤', '귀가 후 발 닦고 말리기'],
      caution: `체감 ${apparentTempC}°C는 ${dogLabel}에게 오래 있으면 안전하지 않을 수 있는 추위예요${factorNote}.${shortCoatNote} 방한복을 입히면 위험도가 한 단계 내려가요.`,
      keyCaution: '추위 주의 · 옷 입히고 짧게',
      cautionSeverity: 'warning',
      sensitivityLevel: '주의',
    };
  } else if (coldRisk.score === 2) {
    const needsLayer = size === '소형견' || coatLength === '단모' || coldRisk.hasRaisingFactor;
    tempBandLabel = matchedTemp <= 0 ? '영하 · 위험은 낮음' : '쌀쌀함 · 위험은 낮음';
    tempBadgeBg = 'bg-[#EEF5FB]';
    tempBadgeText = 'text-[#31638C]';
    summaryTitle = needsLayer ? '가볍게 한 겹 입혀주면 좋아요' : '상쾌하게 걷기 좋은 날씨예요';
    recommendedDuration =
      matchedTemp <= -10 ? '20~30분' : size === '소형견' ? '20~30분' : '30~45분';
    dogOutfit = needsLayer
      ? {
          headline: '가벼운 조끼나 기모 티셔츠',
          items: ['경량 패딩 조끼 또는 기모 티셔츠', '편안한 하네스'],
          caution: `체감 ${apparentTempC}°C, 위험은 낮지만 ${dogLabel}에게는 쌀쌀할 수 있어요${factorNote}.${shortCoatNote} 등을 덮는 옷 한 겹이면 충분해요.`,
          keyCaution: '쌀쌀함 · 가벼운 옷 한 겹',
          cautionSeverity: 'caution',
          sensitivityLevel: '높음',
        }
      : {
          headline: isDoubleCoat ? '맨몸 산책 OK' : '맨몸 또는 얇은 조끼',
          items: ['편안한 하네스', '바람 강하면 얇은 바람막이 조끼'],
          caution: `체감 ${apparentTempC}°C, 위험은 낮은 날씨예요. 바람이 강하거나 오래 걸을 땐 컨디션을 살펴주세요.`,
          keyCaution: '위험 낮음 · 바람 강하면 얇은 조끼',
          cautionSeverity: 'caution',
          sensitivityLevel: '보통',
        };
  } else if (matchedTemp <= 10) {
    const isFreezing = matchedTemp <= 0;
    tempBandLabel = isFreezing ? '영하 · 추위 위험 낮음' : '선선함 · 추위 걱정 적음';
    tempBadgeBg = 'bg-[#EEF6F0]';
    tempBadgeText = 'text-[#2E6A47]';
    summaryTitle = isFreezing
      ? '추위에 강한 편이라 괜찮지만 빙판길은 조심하세요'
      : '추위 걱정 없이 걷기 좋은 날씨예요';
    recommendedDuration = size === '소형견' ? '30~40분' : '40~60분';
    dogOutfit = {
      headline: coatLength === '단모' && size === '소형견' ? '얇은 티셔츠 또는 맨몸' : '맨몸 산책 추천',
      items: ['편안한 하네스', '휴대용 배변봉투', '가벼운 물병'],
      caution: `체감 ${apparentTempC}°C는 ${dogLabel}에게 추위 위험이 거의 없는 날씨예요. 해가 지면 기온이 떨어지니 늦은 산책엔 컨디션을 살펴주세요.`,
      keyCaution:
        matchedTemp <= 0 ? '빙판길·염화칼슘 주의 · 귀가 후 발 닦기' : '추위 위험 낮음 · 해 진 뒤만 주의',
      cautionSeverity: matchedTemp <= 0 ? 'caution' : 'normal',
      sensitivityLevel: '보통',
    };
  } else if (matchedTemp <= 21) {
    tempBandLabel = '산책 최적 기온';
    tempBadgeBg = 'bg-[#EEF6F0]';
    tempBadgeText = 'text-[#2E6A47]';
    summaryTitle = '사람도 강아지도 가장 걷기 좋은 날이에요';
    recommendedDuration = size === '소형견' ? '30~40분' : '40~60분';

    if (size === '소형견' && matchedTemp <= 13) {
      dogOutfit = {
        headline: '얇은 면 티셔츠 또는 가벼운 가디건',
        items: ['통기성 좋은 얇은 티셔츠', '가벼운 하네스'],
        caution: '일교차가 크거나 그늘진 바람이 불 땐 얇은 실내복 정도를 걸쳐주면 좋아요.',
        keyCaution: hasLargeTempSwing
          ? `일교차 ${maxTempGap}°C · 그늘 바람 얇은 겉옷`
          : '그늘진 바람 시 얇은 티셔츠로 체온 보호',
        cautionSeverity: 'caution',
        sensitivityLevel: '보통',
      };
    } else {
      dogOutfit = {
        headline: '가벼운 맨몸 산책 추천',
        items: ['맨몸 + 편한 하네스', '휴대용 배변봉투', '가벼운 물병'],
        caution: '옷 없이 피부가 숨 쉬기 딱 좋은 기온이에요. 풀숲 진드기 예방만 체크하세요.',
        keyCaution: hasLargeTempSwing
          ? `일교차 ${maxTempGap}°C · 해 진 뒤 체온 저하 주의`
          : '풀숲 진드기 예방 및 수분 보충 체크',
        cautionSeverity: hasLargeTempSwing ? 'caution' : 'normal',
        sensitivityLevel: '보통',
      };
    }
  } else if (matchedTemp <= 27) {
    tempBandLabel = '따뜻 · 수분 보충 필요';
    tempBadgeBg = 'bg-[#FEF7E4]';
    tempBadgeText = 'text-[#8C5B12]';
    summaryTitle = '그늘을 따라 여유롭게 걸어보세요';
    recommendedDuration = size === '대형견' ? '20~30분' : '25~35분';

    dogOutfit = {
      headline:
        size === '대형견' || isDoubleCoat ? '맨몸 산책 + 쿨링 스카프 권장' : '맨몸 산책 + 휴대용 물통 필수',
      items: ['맨몸 산책', '시원한 물 & 접이식 물그릇', size === '대형견' ? '쿨링 목 스카프' : '해충 기피 클립'],
      caution:
        size === '대형견' || isDoubleCoat
          ? '체구가 크거나 이중모인 아이는 금방 헐떡일 수 있어요. 그늘 위주로 쉬엄쉬엄 걸어주세요.'
          : '아스팔트가 따뜻해질 수 있으니 흙길이나 잔디밭 위주로 산책하는 것이 좋아요.',
      keyCaution:
        size === '대형견' || isDoubleCoat
          ? '더위·헐떡임 주의 · 그늘 휴식 및 급수 필수'
          : '지열 상승 주의 · 흙길·잔디 위주로 산책',
      cautionSeverity: 'caution',
      sensitivityLevel: '보통',
    };
  } else {
    tempBandLabel = '폭염 · 발바닥 화상 주의';
    tempBadgeBg = 'bg-[#FFF0EB]';
    tempBadgeText = 'text-[#B54120]';
    summaryTitle = '한낮 산책은 피하고 해 진 뒤 나가세요';
    recommendedDuration = '10~15분 (이른 아침·야간)';

    dogOutfit = {
      headline: '쿨조끼 착용 & 발바닥 화상 주의!',
      items: ['물에 적시는 쿨조끼 / 아이스 스카프', '충분한 식수', '야간 산책용 LED 라이트'],
      caution:
        '체감온도가 높고 아스팔트 표면이 뜨거워져 발바닥 화상 위험이 매우 높아요. 손등으로 지면을 5초간 대보고 뜨거우면 산책하지 마세요!',
      keyCaution: '발바닥 화상 위험 · 손등으로 지면 온도 확인',
      cautionSeverity: 'danger',
      sensitivityLevel: '주의',
    };
  }

  if (needsUmbrella) {
    dogOutfit.items = [...dogOutfit.items, '방수 우비 & 산책 후 발 수건'];
    if (dogOutfit.cautionSeverity !== 'danger') {
      dogOutfit.keyCaution = `강수 ${rainProb}% · 방수 우비 착용 및 발 건조 필수`;
      dogOutfit.cautionSeverity = 'warning';
    }
  }
  if (needsMask) {
    recommendedDuration = '15~20분 (단시간 산책)';
    dogOutfit.caution = `${dogOutfit.caution} 미세먼지가 '${dustLevel}' 단계이므로 산책 시간을 줄이고 귀가 후 눈·코 주변과 털을 닦아주세요.`;
    if (matchedTemp <= 27) {
      dogOutfit.keyCaution = `미세먼지 '${dustLevel}' · 15분 단축 및 눈·코 세척`;
      dogOutfit.cautionSeverity = dustLevel === '매우나쁨' ? 'danger' : 'warning';
    }
  }

  const effectiveTempNote = `${size}(${weightKg.toFixed(1)}kg) 기준 · 체감온도 ${apparentTempC}°C 반영`;

  return {
    rawTempC: tempC,
    apparentTempC,
    maxTempGap,
    hasLargeTempSwing,
    needsUmbrella,
    needsMask,
    tempBandLabel,
    tempBadgeBg,
    tempBadgeText,
    summaryTitle,
    effectiveTempNote,
    recommendedDuration,
    ownerOutfit,
    dogOutfit,
  };
}

export type WalkIntensityLabel = '가벼운 산책' | '보통 산책' | '활발한 산책';

export interface DailyTailoredCourse {
  dogName: string;
  ageYears: number;
  weightKg: number;
  size: DogSize;
  lifeStageLabel: string;
  recommendedMinutes: number;
  intensityLevel: 1 | 2 | 3;
  intensityLabel: WalkIntensityLabel;
  paceGuide: string;
  presetTrail: RecommendedTrailPreset;
  courseName: string;
  courseDistanceKm: number;
  courseDetail: string;
  routePath: RoutePoint[];
  reasonSummary: string;
}

export function getDailyTailoredCourse(
  dog: DogProfile | null,
  weather: WeatherCondition,
): DailyTailoredCourse {
  const dogName = dog?.name ?? '우리 아이';
  const ageYears = dog
    ? calculateDogAgeInfo(dog.birthDate, dog.ageYears ?? 3).exactAgeYears
    : 3;
  const weightKg = dog?.weightKg ?? 5.0;
  const size: DogSize = dog?.size ?? '소형견';

  const apparentTempC =
    weather.apparentTempC !== undefined
      ? Math.round(weather.apparentTempC * 10) / 10
      : calculateApparentTemp(weather.tempC, weather.windSpeedMs);
  const needsMask = weather.dustLevel === '나쁨' || weather.dustLevel === '매우나쁨';
  const needsUmbrella = weather.rainProb >= 60;

  // 1. Analyze age life stage & weight baseline
  let lifeStageLabel = '성견(1~7세)';
  let baseMinutes = 35;
  let intensityLevel: 1 | 2 | 3 = 2;
  let stageReason = '';

  if (ageYears < 1) {
    lifeStageLabel = '퍼피(1세 미만)';
    baseMinutes = size === '소형견' ? 15 : 20;
    intensityLevel = 1;
    stageReason = `${ageYears}살 성장기 퍼피라 관절 부담이 적은 짧은 탐색 산책이 좋아요.`;
  } else if (ageYears >= 7) {
    lifeStageLabel = '시니어 노령견(7세 이상)';
    baseMinutes = weightKg >= 15 ? 25 : 20;
    intensityLevel = 1;
    stageReason = `${ageYears}살 시니어 시기(${weightKg.toFixed(1)}kg)이므로 평지 위주로 무리 없이 걷는 게 좋아요.`;
  } else {
    lifeStageLabel = '활동기 성견';
    if (size === '소형견') {
      if (weightKg >= 7) {
        baseMinutes = 30;
        intensityLevel = 2;
        stageReason = `${ageYears}살 · ${weightKg.toFixed(1)}kg 체형에 맞춰 중간 속도 산책으로 체중·활력을 유지해요.`;
      } else {
        baseMinutes = 35;
        intensityLevel = 2;
        stageReason = `${ageYears}살 · ${weightKg.toFixed(1)}kg 소형견에게 알맞은 가볍고 경쾌한 템포의 코스예요.`;
      }
    } else if (size === '중형견') {
      if (weightKg >= 20) {
        baseMinutes = 40;
        intensityLevel = 2;
        stageReason = `${ageYears}살 · ${weightKg.toFixed(1)}kg 체중을 고려해 관절을 보호하는 꾸준한 평지 산책이 좋아요.`;
      } else {
        baseMinutes = 45;
        intensityLevel = 3;
        stageReason = `활발한 ${ageYears}살 중형견(${weightKg.toFixed(1)}kg)의 에너지를 충분히 풀 수 있는 코스예요.`;
      }
    } else {
      if (weightKg >= 35) {
        baseMinutes = 40;
        intensityLevel = 2;
        stageReason = `${ageYears}살 · ${weightKg.toFixed(1)}kg 대형견의 관절을 배려해 일정한 페이스로 걷기 좋은 코스예요.`;
      } else {
        baseMinutes = 55;
        intensityLevel = 3;
        stageReason = `활동량이 많은 ${ageYears}살 대형견(${weightKg.toFixed(1)}kg)에게 딱 맞는 장거리 산책 코스예요.`;
      }
    }
  }

  // 2. Apply daily weather safety adjustments
  let recommendedMinutes = baseMinutes;
  let weatherNote = '';

  if (apparentTempC >= 28 || apparentTempC <= -2 || needsMask) {
    recommendedMinutes = Math.max(15, Math.round((baseMinutes * 0.6) / 5) * 5);
    intensityLevel = 1;
    weatherNote = needsMask
      ? `미세먼지(${weather.dustLevel})를 반영해 시간·강도를 낮췄어요.`
      : `체감 ${apparentTempC}°C 날씨를 고려해 단시간 안전 코스로 조정했어요.`;
  } else if (apparentTempC >= 22 || needsUmbrella) {
    recommendedMinutes = Math.max(20, Math.round((baseMinutes * 0.8) / 5) * 5);
    if (intensityLevel === 3) intensityLevel = 2;
    weatherNote = needsUmbrella
      ? `강수 확률(${weather.rainProb}%)을 반영해 무리 없는 코스로 맞췄어요.`
      : '따뜻한 기온을 고려해 쉬엄쉬엄 걷기 좋게 조정했어요.';
  }

  const intensityLabel: WalkIntensityLabel =
    intensityLevel === 1
      ? '가벼운 산책'
      : intensityLevel === 2
        ? '보통 산책'
        : '활발한 산책';

  const paceGuide =
    intensityLevel === 1
      ? '천천히 노즈워크 위주 · 10분마다 휴식'
      : intensityLevel === 2
        ? '일정한 보통 걸음 · 중간 수분 보충'
        : '경쾌한 빠른 걸음 · 에너지 발산 코스';

  // 3. Match preset trail according to computed intensity
  const presetIndex = intensityLevel === 1 ? 2 : intensityLevel === 2 ? 0 : 1;
  const presetTrail =
    RECOMMENDED_TRAIL_PRESETS[presetIndex] ?? RECOMMENDED_TRAIL_PRESETS[0];

  const reasonSummary = weatherNote ? `${stageReason} ${weatherNote}` : stageReason;

  return {
    dogName,
    ageYears,
    weightKg,
    size,
    lifeStageLabel,
    recommendedMinutes,
    intensityLevel,
    intensityLabel,
    paceGuide,
    presetTrail,
    courseName: presetTrail.name,
    courseDistanceKm: presetTrail.distanceKm,
    courseDetail: presetTrail.detail,
    routePath: presetTrail.routePath,
    reasonSummary,
  };
}

export interface DailyHealthStats {
  dogName: string;
  ageYears: number;
  weightKg: number;
  rerKcal: number;
  recommendedWalkCalories: number;
  todayBurnedCalories: number;
  todayWalkMinutes: number;
  calorieProgressPercent: number;
  weeklyWalkCount: number;
  weeklyMinutes: number;
  weeklyDistanceKm: number;
  weeklyBurnedCalories: number;
  dailyWaterMl: number;
  healthComment: string;
}

export function getDogHealthActivityStats(
  dog: DogProfile | null,
  logs: WalkLog[],
  weather: WeatherCondition,
): DailyHealthStats {
  const course = getDailyTailoredCourse(dog, weather);
  const {dogName, ageYears, weightKg, intensityLevel} = course;

  // Veterinary Resting Energy Requirement: RER = 70 * (weightKg ^ 0.75)
  const rerKcal = Math.round(70 * Math.pow(Math.max(1, weightKg), 0.75));

  // Walk burn fraction calibrated by life stage & daily intensity
  let walkFactor = 0.22;
  if (ageYears < 1) {
    walkFactor = 0.24;
  } else if (ageYears >= 7) {
    walkFactor = 0.16;
  } else if (intensityLevel === 3) {
    walkFactor = 0.28;
  } else if (intensityLevel === 1) {
    walkFactor = 0.18;
  }

  const recommendedWalkCalories = Math.max(25, Math.round(rerKcal * walkFactor));

  // Burn rate per minute of walking tailored by weight & metabolic life stage
  const ageMultiplier = ageYears < 1 ? 1.12 : ageYears >= 7 ? 0.86 : 1.0;
  const kcalPerMinute = Math.max(0.8, rerKcal * 0.0052 * ageMultiplier);

  const todayStr = getTodayDateString();
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const sevenDaysAgoStr = `${sevenDaysAgo.getFullYear()}-${String(sevenDaysAgo.getMonth() + 1).padStart(2, '0')}-${String(sevenDaysAgo.getDate()).padStart(2, '0')}`;

  const relevantLogs = dog
    ? logs.filter((l) => l.dogIds.length === 0 || l.dogIds.includes(dog.id))
    : logs;

  const todayLogs = relevantLogs.filter((l) => l.date === todayStr);
  const todayWalkMinutes = todayLogs.reduce((sum, l) => sum + l.durationMinutes, 0);
  const todayBurnedCalories = Math.round(todayWalkMinutes * kcalPerMinute);
  const calorieProgressPercent = Math.min(
    100,
    Math.round((todayBurnedCalories / recommendedWalkCalories) * 100),
  );

  const weeklyLogs = relevantLogs.filter((l) => l.date >= sevenDaysAgoStr);
  const weeklyWalkCount = weeklyLogs.length;
  const weeklyMinutes = weeklyLogs.reduce((sum, l) => sum + l.durationMinutes, 0);
  const weeklyDistanceKm =
    Math.round(
      weeklyLogs.reduce(
        (sum, l) => sum + (l.routeDistanceKm ?? Math.max(0.4, l.durationMinutes * 0.06)),
        0,
      ) * 10,
    ) / 10;
  const weeklyBurnedCalories = Math.round(weeklyMinutes * kcalPerMinute);

  const apparentTempC =
    weather.apparentTempC !== undefined
      ? Math.round(weather.apparentTempC * 10) / 10
      : calculateApparentTemp(weather.tempC, weather.windSpeedMs);
  const dailyWaterMl = Math.round(weightKg * (apparentTempC >= 24 ? 65 : 55));

  let healthComment = '';
  if (todayBurnedCalories >= recommendedWalkCalories) {
    healthComment = `오늘 목표 활동 칼로리(${recommendedWalkCalories}kcal)를 모두 채웠어요! 귀가 후 물 ${Math.round(dailyWaterMl * 0.2)}ml 정도 보충해 주세요.`;
  } else {
    const remainingKcal = recommendedWalkCalories - todayBurnedCalories;
    const remainingMins = Math.max(5, Math.round(remainingKcal / kcalPerMinute));
    healthComment = `${ageYears}살·${weightKg.toFixed(1)}kg 기준 오늘 약 ${remainingKcal}kcal(${remainingMins}분) 더 걸으면 권장 활동량을 달성해요.`;
  }

  return {
    dogName,
    ageYears,
    weightKg,
    rerKcal,
    recommendedWalkCalories,
    todayBurnedCalories,
    todayWalkMinutes,
    calorieProgressPercent,
    weeklyWalkCount,
    weeklyMinutes,
    weeklyDistanceKm,
    weeklyBurnedCalories,
    dailyWaterMl,
    healthComment,
  };
}

export type WalkCourseKind = 'light' | 'energetic' | 'healing';

export interface DynamicWalkCourse {
  id: string;
  kind: WalkCourseKind;
  courseNumber: 1 | 2 | 3;
  badgeLabel: string;
  shortTabLabel: string;
  isBestMatch: boolean;
  title: string;
  place: DiscoveredPlace;
  distanceFromUserLabel: string;
  courseDistanceKm: number;
  estimatedMinutes: number;
  featureTags: string[];
  aiReason: string;
  intensityLabel: WalkIntensityLabel;
  isFallbackSpot: boolean;
}

const HIGH_ENERGY_BREEDS = [
  '웰시코기',
  '비글',
  '보더콜리',
  '허스키',
  '진돗개',
  '시바견',
  '골든리트리버',
  '래브라도리트리버',
  '사모예드',
  '푸들',
  '잭러셀',
];

function isTrailOrWaterfrontSpot(spot: DiscoveredPlace): boolean {
  const text = `${spot.name} ${spot.categoryLabel}`;
  return /천|수변|강변|호수|둘레길|산책로|데크|유수지|한강|청계|탄천|양재|중랑|안양|체육|대공원|광장/.test(
    text,
  );
}

function isForestOrShadedSpot(spot: DiscoveredPlace): boolean {
  const text = `${spot.name} ${spot.categoryLabel}`;
  return /숲|산|정원|생태|근린|수목원|식물원|자락|솔밭|돌담|그늘|공원/.test(text);
}

function formatDynamicCourseTitle(name: string, kind: WalkCourseKind): string {
  const clean = name.trim();
  if (kind === 'light') {
    if (clean.endsWith('산책로') || clean.endsWith('산책길') || clean.endsWith('길')) {
      return `${clean} 가벼운 산책`;
    }
    return `${clean} 둘레길 가벼운 산책`;
  }
  if (kind === 'energetic') {
    if (clean.endsWith('산책로') || clean.endsWith('둘레길')) {
      return `${clean} 활력 코스`;
    }
    return `${clean} 활력 에너지 코스`;
  }
  if (clean.endsWith('길') || clean.endsWith('산책로')) {
    return `${clean} 쾌적 힐링 코스`;
  }
  return `${clean} 그늘·힐링 산책길`;
}

function pickFeatureTagsForCourse(
  spot: DiscoveredPlace,
  kind: WalkCourseKind,
  weather: WeatherCondition,
  apparentTempC: number,
  ageYears: number,
): string[] {
  const tags: string[] = [];
  const pushTag = (tag: string) => {
    if (!tags.includes(tag)) {
      tags.push(tag);
    }
  };

  const hour = new Date().getHours();
  const isNight = weather.isDay !== undefined ? !weather.isDay : hour >= 18 || hour < 6;
  const text = `${spot.name} ${spot.categoryLabel}`;

  if (/천|수변|강변|호수|데크/.test(text)) {
    pushTag('#수변산책길');
  }
  if (/숲|정원|생태|돌담|수목|근린/.test(text) || apparentTempC >= 22) {
    pushTag('#그늘많음');
  }

  if (kind === 'light') {
    pushTag('#짧은순환코스');
    pushTag('#평탄한흙길');
    if (apparentTempC <= 8 || weather.windSpeedMs >= 3.5) {
      pushTag('#바람막이산책');
    } else if (isNight) {
      pushTag('#야간조명쾌적');
    } else {
      pushTag('#노즈워크추천');
    }
  } else if (kind === 'energetic') {
    pushTag('#넓은산책로');
    pushTag('#에너지발산');
    if (isNight) {
      pushTag('#야간조명쾌적');
    } else if (/잔디|마당|광장|운동/.test(text)) {
      pushTag('#탁트인광장');
    } else {
      pushTag('#넉넉한장거리');
    }
  } else {
    if (ageYears >= 7 || ageYears < 1) {
      pushTag('#관절부담적음');
    } else {
      pushTag('#여유로운힐링');
    }
    pushTag('#평탄한보행로');
    if (isNight) {
      pushTag('#야간조명쾌적');
    } else {
      pushTag('#그늘많음');
    }
  }

  return tags.slice(0, 3);
}

function buildTailoredCourseReason(
  kind: WalkCourseKind,
  estimatedMinutes: number,
  weather: WeatherCondition,
  apparentTempC: number,
  dog: DogProfile | null,
): string {
  const tempDisplay = Math.round(weather.tempC);
  const needsMask = weather.dustLevel === '나쁨' || weather.dustLevel === '매우나쁨';
  const needsUmbrella =
    weather.rainProb >= 60 ||
    weather.conditionKind === 'rainy' ||
    weather.conditionKind === 'snowy';

  if (!dog) {
    if (apparentTempC <= 7) {
      if (kind === 'light') {
        return `현재 ${tempDisplay}°C로 쌀쌀해 체온 유지를 위해 ${estimatedMinutes}분 내외로 짧고 가볍게 다녀올 수 있는 가까운 공원 코스예요.`;
      }
      if (kind === 'energetic') {
        return `현재 ${tempDisplay}°C 기온에서 가볍게 속도를 내며 몸을 데우기 좋은 넉넉한 산책로예요.`;
      }
      return `현재 ${tempDisplay}°C의 선선한 공기를 느끼며 완만한 보행로를 따라 편안하게 걷기 좋은 힐링 코스예요.`;
    }
    if (apparentTempC >= 24) {
      if (kind === 'light') {
        return `기온이 ${tempDisplay}°C로 다소 높아 발바닥 열기를 피하며 ${estimatedMinutes}분 안에 짧게 다녀오기 좋은 가까운 코스예요.`;
      }
      if (kind === 'energetic') {
        return `${tempDisplay}°C 날씨에 수분을 자주 보충하며 나무 그늘과 수변 구간을 따라 넉넉히 걸을 수 있어요.`;
      }
      return `발바닥 열기와 피로를 줄이기 위해 그늘이 많고 경사가 완만한 평지 위주의 코스로 골랐어요.`;
    }
    if (kind === 'light') {
      return `현재 ${tempDisplay}°C의 쾌적한 날씨에 ${estimatedMinutes}분 가볍게 기분 전환하기 좋은 가장 가까운 산책 스팟이에요.`;
    }
    if (kind === 'energetic') {
      return `산책하기 좋은 ${tempDisplay}°C 날씨에 충분히 냄새 맡고 활기차게 걸을 수 있는 넉넉한 산책로예요.`;
    }
    return `오늘 기온(${tempDisplay}°C)에 맞춰 완만하고 쾌적한 길 위주로 여유롭게 걷기 좋은 힐링 코스예요.`;
  }

  const name = dog.name;
  const breed = dog.breed;
  const ageInfo = calculateDogAgeInfo(dog.birthDate, dog.ageYears ?? 3);
  const ageYears = ageInfo.exactAgeYears;
  const ageText = ageInfo.ageLabel;
  const coat: CoatLength = dog.coatLength ?? '장모';
  const isColdSensitive = coat === '단모' || dog.size === '소형견';
  const isSeniorOrPuppy = ageInfo.lifeStage !== 'adult';

  if (needsMask) {
    if (kind === 'light') {
      return `미세먼지 '${weather.dustLevel}'(${tempDisplay}°C) 날이라 ${coat}종 ${breed} ${name}(${ageText})의 호흡기 보호를 위해 ${estimatedMinutes}분 내외로 짧게 다녀오는 가까운 코스예요.`;
    }
    if (kind === 'energetic') {
      return `미세먼지(${weather.dustLevel}, ${tempDisplay}°C)를 고려해 가급적 풀숲과 먼지가 적은 정비된 산책로로 골랐어요. 귀가 후 눈·코 세척을 꼭 해주세요.`;
    }
    return `현재 ${tempDisplay}°C · 미세먼지 '${weather.dustLevel}' 날씨에 맞춰 ${ageText} ${coat}종 ${breed} ${name}가 쉬엄쉬엄 짧게 걷기 좋은 쾌적한 코스예요.`;
  }

  if (needsUmbrella) {
    if (kind === 'light') {
      return `강수 확률 ${weather.rainProb}%(${tempDisplay}°C) 날씨라 ${coat}종인 ${name}(${breed}, ${ageText})가 비 맞기 전에 ${estimatedMinutes}분 내외로 빠르게 다녀오기 좋아요.`;
    }
    if (kind === 'energetic') {
      return `비 소식(${tempDisplay}°C)이 있어 배수가 잘되는 포장·데크 산책로 위주로 추천했어요. ${ageText} ${breed} ${name}에게 우비를 꼭 챙겨주세요.`;
    }
    return `${weather.conditionLabel}(${tempDisplay}°C) 날씨에 ${coat}종 ${breed} ${name}(${ageText})가 미끄러지지 않도록 평탄하고 안전한 길 위주로 골랐어요.`;
  }

  if (apparentTempC <= 7 || weather.tempC <= 7) {
    if (isColdSensitive) {
      if (kind === 'light') {
        return `현재 ${tempDisplay}°C로 쌀쌀해 ${coat}종인 ${name}(${breed}, ${ageText})에게는 체온 유지가 중요해요. 바람이 덜 불고 ${estimatedMinutes}분 내외로 짧게 다녀올 수 있는 가까운 코스예요.`;
      }
      if (kind === 'energetic') {
        return `현재 ${tempDisplay}°C로 쌀쌀하지만 활동적인 ${ageText} ${breed} ${name}(${coat})가 따뜻하게 옷을 입고 활기차게 걷기 좋은 넉넉한 코스예요.`;
      }
      return `기온이 ${tempDisplay}°C로 서늘해 ${coat}종 ${name}(${breed}, ${ageText})가 무리하지 않도록 바람이 덜 드는 완만한 동네 코스로 골랐어요.`;
    }
    if (kind === 'light') {
      return `현재 ${tempDisplay}°C의 선선한 날씨에 ${coat}종 ${breed} ${name}(${ageText})가 가볍게 몸을 풀고 ${estimatedMinutes}분 다녀오기 좋은 가까운 코스예요.`;
    }
    if (kind === 'energetic') {
      return `현재 ${tempDisplay}°C로 서늘해 ${coat}종인 ${name}(${breed}, ${ageText})가 지치지 않고 에너지를 발산하기 딱 좋은 넉넉한 산책로예요.`;
    }
    return `현재 ${tempDisplay}°C 기온에서 ${ageText} ${coat}종 ${breed} ${name}의 컨디션에 맞춰 편안하게 걸을 수 있는 힐링 산책 코스예요.`;
  }

  if (apparentTempC >= 24 || weather.tempC >= 25) {
    if (kind === 'light') {
      return `기온이 ${tempDisplay}°C로 높아 ${coat}종 ${name}(${breed}, ${ageText})의 발바닥 열기를 피하고 ${estimatedMinutes}분 내외로 짧게 도는 가까운 코스예요.`;
    }
    if (kind === 'energetic') {
      return `${tempDisplay}°C의 더운 날씨지만 활동량 많은 ${ageText} ${coat}종 ${breed} ${name}를 위해 중간 급수하며 그늘 위주로 걸을 수 있는 산책로예요.`;
    }
    return `발바닥 열기와 관절 부담을 줄이기 위해 그늘이 많고 경사가 완만한 평지 위주의 코스로 골랐어요. ${tempDisplay}°C 날씨와 ${ageText} ${coat}종 ${breed} ${name} 컨디션에 딱 맞아요.`;
  }

  if (isSeniorOrPuppy) {
    const stageDesc = ageYears < 1 ? '성장기 퍼피' : '시니어';
    if (kind === 'light') {
      return `쾌적한 ${tempDisplay}°C 날씨에 ${ageText} ${stageDesc} ${coat}종 ${breed} ${name}가 관절 무리 없이 ${estimatedMinutes}분 가볍게 노즈워크하기 좋은 가까운 코스예요.`;
    }
    if (kind === 'energetic') {
      return `산책하기 좋은 ${tempDisplay}°C 날씨에 ${ageText} ${coat}종 ${breed} ${name}가 자신의 속도로 천천히 탐색하며 길게 즐길 수 있는 완만한 산책로예요.`;
    }
    return `발바닥 열기와 관절 부담을 줄이기 위해 그늘이 많고 경사가 완만한 평지 위주의 코스로 골랐어요. ${tempDisplay}°C 날씨와 ${ageText} ${coat}종 ${breed} ${name}에게 안성맞춤이에요.`;
  }

  // Pleasant weather (8 ~ 23°C) + adult dog
  if (kind === 'light') {
    return `산책하기 좋은 ${tempDisplay}°C 날씨에 ${ageText} ${coat}종 ${breed} ${name}와 ${estimatedMinutes}분 내외로 가볍게 기분 전환하기 좋은 가까운 공원이에요.`;
  }
  if (kind === 'energetic') {
    return `산책하기 딱 좋은 ${tempDisplay}°C 날씨예요! 에너지가 넘치는 ${ageText} ${coat}종 ${breed} ${name}가 충분히 냄새 맡고 뛰어놀 수 있는 넉넉한 산책로예요.`;
  }
  return `쾌적한 ${tempDisplay}°C 날씨에 ${coat}종 ${name}(${breed}, ${ageText})의 컨디션과 관절을 배려해 그늘과 평지가 조화로운 힐링 코스로 골랐어요.`;
}

export function buildDynamicWalkCourses(
  dog: DogProfile | null,
  weather: WeatherCondition,
  liveSpots: DiscoveredPlace[],
  fallbackSpots: DiscoveredPlace[],
): DynamicWalkCourse[] {
  const apparentTempC =
    weather.apparentTempC !== undefined
      ? Math.round(weather.apparentTempC * 10) / 10
      : calculateApparentTemp(weather.tempC, weather.windSpeedMs);
  const ageInfo = dog ? calculateDogAgeInfo(dog.birthDate, dog.ageYears ?? 3) : null;
  const ageYears = ageInfo?.exactAgeYears ?? 3;
  const size: DogSize = dog?.size ?? '소형견';
  const breed = dog?.breed ?? '반려견';
  const coatLength: CoatLength = dog?.coatLength ?? '장모';
  const needsMask = weather.dustLevel === '나쁨' || weather.dustLevel === '매우나쁨';
  const needsUmbrella = weather.rainProb >= 60;

  const liveIdSet = new Set(liveSpots.map((s) => s.id));
  const pool: DiscoveredPlace[] = [...liveSpots];
  fallbackSpots.forEach((fb) => {
    if (!pool.some((p) => p.id === fb.id || p.name === fb.name)) {
      pool.push(fb);
    }
  });

  const usedIds = new Set<string>();
  const pickSpot = (predicate: (s: DiscoveredPlace) => boolean): DiscoveredPlace => {
    const matched = pool.find((s) => !usedIds.has(s.id) && predicate(s));
    const fallback = pool.find((s) => !usedIds.has(s.id)) ?? pool[0];
    const chosen = matched ?? fallback;
    usedIds.add(chosen.id);
    return chosen;
  };

  // 1. Course 1 (가벼운 컨디션 산책): Closest real park/green space (~15-20분 / ~1km)
  const lightSpot = pickSpot((s) => s.distanceMeters <= 1200);

  // 2. Course 2 (활력 에너지 발산 코스): Trail / waterfront / larger park (~30-40분 / ~2.2km)
  const energeticSpot = pickSpot(
    (s) =>
      (isTrailOrWaterfrontSpot(s) && s.distanceMeters >= 350) ||
      s.distanceMeters >= 700,
  );

  // 3. Course 3 (쾌적·힐링 맞춤 코스): Weather & dog-condition matched shaded/calm spot
  const preferShaded = apparentTempC >= 22 || ageYears >= 7;
  const healingSpot = pickSpot((s) =>
    preferShaded
      ? isForestOrShadedSpot(s)
      : isForestOrShadedSpot(s) || s.distanceMeters <= 1800,
  );

  // Compute best-fit course among the 3 based on weather + dog profile
  const isHighEnergy =
    HIGH_ENERGY_BREEDS.some((b) => breed.includes(b)) || size === '대형견';
  let bestKind: WalkCourseKind = 'healing';

  if (
    apparentTempC >= 26 ||
    apparentTempC <= 0 ||
    needsMask ||
    needsUmbrella ||
    ageYears < 1 ||
    (apparentTempC <= 7 && (coatLength === '단모' || size === '소형견'))
  ) {
    bestKind = 'light';
  } else if (
    ageYears >= 7 ||
    apparentTempC >= 22 ||
    ((coatLength === '장모' || coatLength === '이중모' || coatLength === '곱슬모') &&
      apparentTempC >= 18)
  ) {
    bestKind = 'healing';
  } else if (isHighEnergy || (ageYears >= 1 && ageYears < 7 && apparentTempC >= 8)) {
    bestKind = 'energetic';
  }

  const lightMinutes = apparentTempC <= 0 || apparentTempC >= 28 ? 15 : 18;
  const lightKm = apparentTempC <= 0 || apparentTempC >= 28 ? 0.9 : 1.1;

  const energeticMinutes =
    size === '대형견' || isHighEnergy ? 38 : size === '중형견' ? 35 : 30;
  const energeticKm =
    size === '대형견' || isHighEnergy ? 2.4 : size === '중형견' ? 2.2 : 2.0;

  const healingMinutes = ageYears >= 7 ? 22 : 25;
  const healingKm = ageYears >= 7 ? 1.3 : 1.5;

  const specs: Array<{
    kind: WalkCourseKind;
    courseNumber: 1 | 2 | 3;
    badgeLabel: string;
    shortTabLabel: string;
    spot: DiscoveredPlace;
    courseDistanceKm: number;
    estimatedMinutes: number;
    intensityLabel: WalkIntensityLabel;
  }> = [
    {
      kind: 'light',
      courseNumber: 1,
      badgeLabel: '코스 1 · 가벼운 컨디션 산책',
      shortTabLabel: '코스 1 · 가벼운 산책',
      spot: lightSpot,
      courseDistanceKm: lightKm,
      estimatedMinutes: lightMinutes,
      intensityLabel: '가벼운 산책',
    },
    {
      kind: 'energetic',
      courseNumber: 2,
      badgeLabel: '코스 2 · 활력 에너지 발산',
      shortTabLabel: '코스 2 · 활력 발산',
      spot: energeticSpot,
      courseDistanceKm: energeticKm,
      estimatedMinutes: energeticMinutes,
      intensityLabel: '활발한 산책',
    },
    {
      kind: 'healing',
      courseNumber: 3,
      badgeLabel: '코스 3 · 쾌적·힐링 맞춤',
      shortTabLabel: '코스 3 · 쾌적·힐링',
      spot: healingSpot,
      courseDistanceKm: healingKm,
      estimatedMinutes: healingMinutes,
      intensityLabel: '보통 산책',
    },
  ];

  return specs.map((spec) => ({
    id: `course-${spec.kind}-${spec.spot.id}`,
    kind: spec.kind,
    courseNumber: spec.courseNumber,
    badgeLabel: spec.badgeLabel,
    shortTabLabel: spec.shortTabLabel,
    isBestMatch: spec.kind === bestKind,
    title: formatDynamicCourseTitle(spec.spot.name, spec.kind),
    place: spec.spot,
    distanceFromUserLabel: spec.spot.distanceLabel,
    courseDistanceKm: spec.courseDistanceKm,
    estimatedMinutes: spec.estimatedMinutes,
    featureTags: pickFeatureTagsForCourse(
      spec.spot,
      spec.kind,
      weather,
      apparentTempC,
      ageYears,
    ),
    aiReason: buildTailoredCourseReason(
      spec.kind,
      spec.estimatedMinutes,
      weather,
      apparentTempC,
      dog,
    ),
    intensityLabel: spec.intensityLabel,
    isFallbackSpot: !liveIdSet.has(spec.spot.id),
  }));
}

export interface OutfitProductRecommendation {
  id: AffiliateProductKey;
  storeCategory: StoreProductCategory;
  searchKeyword: string;
  badge: string;
  title: string;
  description: string;
  tags: string[];
  affiliateHref: string;
}

export interface DogOutfitDetailGuide {
  recommendation: WalkRecommendation;
  ageLabel: string;
  lifeStageLabel: string;
  coatLabel: CoatLength;
  dailyWaterMl: number;
  recommendedWalkMinutes: number;
  outfitMaterialGuide: {
    title: string;
    headline: string;
    materialAdvice: string;
    layeringTip: string;
  };
  pawAndWalkCareGuide: {
    title: string;
    headline: string;
    surfaceWarning: string;
    postWalkCare: string;
  };
  durationAndHydrationGuide: {
    title: string;
    durationBadge: string;
    waterBadge: string;
    paceAdvice: string;
    hydrationTip: string;
  };
  weatherTierLabel: string;
  recommendedProducts: OutfitProductRecommendation[];
}

export function buildDogOutfitDetailGuide(
  weather: WeatherCondition,
  dog: DogProfile,
  logs: WalkLog[] = [],
): DogOutfitDetailGuide {
  const recommendation = getWalkRecommendation(weather, dog);
  const ageInfo = calculateDogAgeInfo(dog.birthDate, dog.ageYears ?? 3);
  const vetStats = calculateDogVetHealthStats(dog, logs, weather);
  const coatLabel: CoatLength = dog.coatLength ?? '장모';
  const tempC = Math.round(weather.tempC * 10) / 10;
  const apparentC = recommendation.apparentTempC;
  const isDoubleCoat =
    coatLabel === '이중모' || DOUBLE_COAT_BREEDS.some((b) => dog.breed.includes(b));

  // 1. 👕 오늘의 추천 옷차림 & 소재 가이드
  let outfitHeadline = recommendation.dogOutfit.headline;
  let materialAdvice = '';
  let layeringTip = '';

  if (recommendation.needsUmbrella) {
    outfitHeadline =
      apparentC <= 10 && (coatLabel === '단모' || dog.size === '소형견')
        ? '얇은 기모 이너 + 전신 방수 우비'
        : '통기성 메쉬 안감 방수 우비';
    materialAdvice =
      coatLabel === '단모' || dog.size === '소형견'
        ? `비 예보(강수확률 ${weather.rainProb}%)와 체감 ${apparentC}°C를 함께 고려해 비바람이 배와 가슴 털에 스며들지 않는 발수·방수 코팅 우비가 좋아요. 추위를 잘 타는 ${coatLabel}종이라면 우비 안에 얇은 면 티셔츠를 먼저 입혀 체온을 지켜주세요.`
        : `강수확률 ${weather.rainProb}% 날씨에는 배와 다리까지 덮는 가벼운 생활 방수 우비를 추천해요. ${coatLabel}종은 젖은 털이 뭉치기 쉬워 통풍이 되는 메쉬 안감 제품이 쾌적합니다.`;
    layeringTip =
      '목둘레와 배 부위 밸크로가 여유 있게 조절되는 우비를 고르고, 하네스는 우비 위 또는 전용 리드줄 홀로 연결해 주세요.';
  } else if (tempC <= 10 || apparentC <= 8) {
    if (coatLabel === '단모' || dog.size === '소형견') {
      materialAdvice = `체감온도 ${apparentC}°C의 쌀쌀한 날씨에는 피하지방과 털 보호막이 얇은 ${dog.size} · ${coatLabel}종 ${dog.name}의 체열 손실이 빨라요. 안감이 부드러운 기모 플리스나 경량 패딩 올인원 소재로 등·배·가슴을 감싸주는 것이 좋습니다.`;
      layeringTip =
        apparentC <= 0
          ? '찬바람이 강한 날에는 넥워머를 추가하고, 정전기가 적은 순면 이너 위에 패딩 조끼를 겹쳐 입히면 보온력이 훨씬 높아져요.'
          : '목과 겨드랑이 끼임이 없는 신축성 좋은 플리스나 가벼운 패딩 조끼가 활동하기 편해요.';
    } else if (isDoubleCoat) {
      materialAdvice = `${dog.breed}처럼 촘촘한 속털을 가진 이중모는 두꺼운 패딩을 입히면 오히려 내부 열기가 갇혀 땀과 피부 트러블을 유발할 수 있어요. 체감 ${apparentC}°C에서는 얇은 방풍 바람막이 조끼나 맨몸 산책이 가장 적합합니다.`;
      layeringTip =
        '하네스 착용 시 마찰로 털이 엉키지 않도록 매끄러운 나일론·네오프렌 소재의 가벼운 Y형 하네스를 선택해 주세요.';
    } else {
      materialAdvice = `${coatLabel}종 ${dog.name}(${dog.weightKg.toFixed(1)}kg)에게는 체온을 일정하게 지켜주면서 털 눌림이 적은 가벼운 플리스 베스트나 안감 매끄러운 바람막이 소재가 좋아요.`;
      layeringTip =
        '모직이나 거친 니트는 장모·곱슬모 털 엉킴의 원인이 되니 매끈한 폴리에스터 겉감 제품을 우선 고려하세요.';
    }
  } else if (tempC <= 22 && apparentC <= 21) {
    materialAdvice = `체감 ${apparentC}°C는 강아지가 옷 없이 피부를 숨 쉬며 걷기 가장 쾌적한 기온이에요. 별도 방한복 없이 맨몸에 통기성 좋은 하네스만 착용해도 충분합니다.`;
    layeringTip = recommendation.hasLargeTempSwing
      ? `일교차가 ${recommendation.maxTempGap}°C로 큰 편이에요. 해가 진 뒤 산책하거나 그늘 바람이 불 때는 얇은 순면 실내복 티셔츠를 가볍게 걸쳐주세요.`
      : dog.size === '소형견' && apparentC <= 13
        ? '체중이 가벼운 소형견은 그늘진 강변이나 바람이 부는 구간에서 얇은 면 티셔츠 한 장을 챙기면 체온 유지에 도움이 돼요.'
        : '털이 길거나 곱슬모라면 하네스 끈 아래 털이 뭉치지 않도록 부드러운 쿠션 패드 하네스를 추천해요.';
  } else {
    materialAdvice = `기온 ${tempC}°C(체감 ${apparentC}°C) 이상의 따뜻한 날에는 두꺼운 의류가 열사병 위험을 높일 수 있어요. 기본적으로 맨몸 산책을 권장하며, 햇볕이 강한 날에는 물에 적셔 기화열로 체온을 내려주는 메쉬 냉감 쿨조끼나 쿨스카프가 효과적입니다.`;
    layeringTip =
      isDoubleCoat || coatLabel === '장모'
        ? '이중모·장모종은 햇빛을 직접 받으면 등 표면 온도가 빠르게 올라가요. 통풍이 잘되는 밝은 색상의 냉감 쿨조끼를 활용하면 체열 발산에 큰 도움이 됩니다.'
        : '목 주변 큰 혈관을 시원하게 식혀주는 가벼운 쿨링 넥 스카프만 둘러주어도 헐떡임을 줄일 수 있어요.';
  }

  // 2. 🐾 발바닥 & 산책 전후 주의사항
  let pawHeadline = '산책 전 지면 온도와 귀가 후 발바닥 케어를 확인하세요';
  let surfaceWarning = '';
  let postWalkCare = '';

  if (tempC >= 25 || apparentC >= 24) {
    pawHeadline = '아스팔트 지열 화상 주의 · 손등 5초 테스트 필수!';
    surfaceWarning = `기온이 ${tempC}°C 이상 올라가면 아스팔트 표면은 45~55°C까지 달궈져 발바닥 패드 화상 위험이 높아요. 산책 출발 전 보호자 손등을 땅에 5초간 대보고 뜨겁다면 해가 진 뒤로 미루고, 가급적 흙길·잔디밭·그늘진 보행로를 이용해 주세요.`;
    postWalkCare =
      '귀가 후 미지근하거나 시원한 물로 발바닥 열기를 식혀주고, 패드가 붉어지거나 벗겨진 곳이 없는지 꼼꼼히 살펴주세요.';
  } else if (tempC <= 7 || apparentC <= 7) {
    pawHeadline = '찬 지면 · 제설제(염화칼슘) 자극 예방 케어';
    surfaceWarning = `찬 공기와 차가운 보도블록으로 발바닥 패드가 쉽게 건조해지고 갈라질 수 있어요. 비·눈이 온 뒤 도로에 뿌려진 염화칼슘은 발바닥 피부염과 중독(핥음)을 유발하므로 하얀 가루가 남은 구간은 피해서 걸어주세요.`;
    postWalkCare =
      '산책 전 발바닥 보호 밤(왁스)을 얇게 발라 보호막을 만들고, 산책 후에는 미온수로 발가락 사이까지 깨끗이 씻은 뒤 수건으로 물기를 완전히 말려주세요.';
  } else if (recommendation.needsUmbrella) {
    pawHeadline = '빗물 습진 · 지간염 예방을 위한 철저한 건조';
    surfaceWarning =
      '젖은 아스팔트와 맨홀 뚜껑, 데크 계단은 평소보다 훨씬 미끄러워 슬개골·고관절에 무리를 줄 수 있어요. 웅덩이 물은 세균 번식 위험이 있으니 마시지 않도록 리드줄을 짧게 유지해 주세요.';
    postWalkCare =
      '귀가 직후 수건으로 발가락 사이, 발목, 배 털의 물기를 먼저 닦아낸 뒤 드라이기 약풍(미지근한 바람)으로 완전히 말려 지간염을 예방하세요.';
  } else {
    pawHeadline = '진드기 · 이물질 및 발바닥 패드 상태 점검';
    surfaceWarning =
      '산책하기 쾌적한 노면 상태이지만 풀숲이나 낙엽 아래 진드기·가시·작은 유리 조각이 숨어 있을 수 있어요. 풀밭 출입 전 진드기 기피 체크와 리드줄 시야 확보를 권장합니다.';
    postWalkCare =
      '귀가 후에는 빗질로 털 사이 이물질을 털어내고, 물티슈나 미온수로 발을 닦아준 뒤 건조해 보이면 소량의 발바닥 보습 밤을 발라주세요.';
  }

  if (recommendation.needsMask) {
    postWalkCare += ` 오늘은 미세먼지가 '${weather.dustLevel}' 단계이므로 산책 후 눈가·코 주변을 깨끗한 물티슈나 반려견 전용 세정제로 가볍게 닦아 호흡기 자극을 줄여주세요.`;
  }

  // 3. ⏱️ 오늘의 적정 산책 시간 및 수분 보충 팁
  const waterCupsText = `${(Math.max(0.3, Math.round((vetStats.dailyWaterMl / 180) * 10) / 10)).toFixed(1)}컵`;
  let paceAdvice = '';
  if (ageInfo.lifeStage === 'puppy') {
    paceAdvice = `${dog.name}(${ageInfo.ageLabel})은 성장판이 자라는 퍼피 시기예요. 한 번에 오래 걷기보다 오늘 권장 산책 시간(${recommendation.recommendedDuration}) 안에서 짧게 나누어 노즈워크 위주로 걷고, 주저앉으려 하면 즉시 안아주거나 휴식해 주세요.`;
  } else if (ageInfo.lifeStage === 'senior') {
    paceAdvice = `7세 이상 시니어(${ageInfo.ageLabel})인 ${dog.name}는 관절과 심폐 부담을 줄이기 위해 오늘 권장 시간(${recommendation.recommendedDuration}) 동안 평지 위주로 천천히 걸어주세요. 10~15분마다 벤치나 그늘에서 숨을 고르는 시간을 가지는 것이 좋습니다.`;
  } else {
    paceAdvice = `활동적인 성견기(${ageInfo.ageLabel})인 ${dog.name}에게는 오늘 날씨 기준 ${recommendation.recommendedDuration} 산책이 알맞아요. 10분 정도는 냄새 맡기(노즈워크), 나머지 시간은 일정한 보폭의 걷기로 에너지를 균형 있게 발산해 주세요.`;
  }

  const hydrationTip =
    tempC >= 23
      ? `하루 권장 음수량은 약 ${vetStats.dailyWaterMl}ml(종이컵 약 ${waterCupsText})예요. 날씨가 더운 만큼 산책 중 10~15분마다 그늘에 멈춰 휴대용 물병으로 시원한 물을 조금씩 자주 급수해 주세요.`
      : `하루 권장 음수량은 약 ${vetStats.dailyWaterMl}ml(종이컵 약 ${waterCupsText})예요. 선선한 날에도 걸으면서 수분이 꾸준히 소모되므로 산책용 물병을 챙겨 중간·귀가 직후 신선한 물을 마실 수 있게 해주세요.`;

  // 4. 🛍️ 오늘 날씨에 딱 맞는 산책 의류 & 필수 용품 (기온·체구별 동적 상품 추천)
  let weatherTierLabel = '산책 최적 시즌 맞춤';
  const recommendedProducts: OutfitProductRecommendation[] = [];

  if (tempC <= 10) {
    weatherTierLabel = `쌀쌀·추운 날 (${tempC}°C 이하) 보온 맞춤`;
    const paddingKeyword = `강아지 ${dog.size} 기모 올인원 패딩`;
    const balmKeyword = '강아지 발바닥 보호 보습 밤';
    recommendedProducts.push(
      {
        id: 'winter_fleece_padding',
        storeCategory: 'clothing',
        searchKeyword: paddingKeyword,
        badge: `${dog.size} 보온 추천`,
        title: `${dog.size} 맞춤 기모 플리스 올인원 패딩`,
        description: `체감 ${apparentC}°C 바람을 막아주는 방풍 겉감과 부드러운 기모 안감으로 ${dog.name}의 체온을 포근하게 지켜줘요.`,
        tags: ['#기모올인원', '#방풍패딩', `#${dog.size}`],
        affiliateHref: resolveAffiliateLink('winter_fleece_padding', paddingKeyword),
      },
      {
        id: 'winter_paw_balm',
        storeCategory: 'gear',
        searchKeyword: balmKeyword,
        badge: '발바닥 보호 필수',
        title: '강아지 발바닥 보호 & 보습 밤',
        description:
          '찬 지면과 겨울철 제설제(염화칼슘) 자극으로부터 갈라지기 쉬운 발바닥 패드를 촉촉하게 코팅해 줘요.',
        tags: ['#발바닥보습밤', '#염화칼슘예방', '#천연성분'],
        affiliateHref: resolveAffiliateLink('winter_paw_balm', balmKeyword),
      },
    );
  } else if (tempC <= 22) {
    weatherTierLabel = `선선한 날 (11~22°C) 활동 맞춤`;
    const windbreakerKeyword = `강아지 ${dog.size} 경량 방풍 바람막이`;
    const ledKeyword = '강아지 야간 산책 LED 안전 라이트';
    recommendedProducts.push(
      {
        id: 'mild_windbreaker',
        storeCategory: 'clothing',
        searchKeyword: windbreakerKeyword,
        badge: `${dog.size} 활동성 추천`,
        title: `${dog.size} 경량 방풍 산책 바람막이`,
        description: `가벼운 무게감으로 ${coatLabel}종 털 눌림은 줄이면서 일교차·그늘 바람과 가벼운 이슬을 깔끔하게 막아줘요.`,
        tags: ['#경량바람막이', '#생활발수', '#털엉킴방지'],
        affiliateHref: resolveAffiliateLink('mild_windbreaker', windbreakerKeyword),
      },
      {
        id: 'night_led_light',
        storeCategory: 'gear',
        searchKeyword: ledKeyword,
        badge: '저녁 산책 안전',
        title: '야간 산책 LED 안전 하네스 라이트',
        description:
          '해 질 녘이나 어두운 공원 길에서도 보호자와 차량·자전거 눈에 잘 띄게 해주는 초경량 클립형 안전등이에요.',
        tags: ['#야간산책LED', '#초경량클립', '#안전산책'],
        affiliateHref: resolveAffiliateLink('night_led_light', ledKeyword),
      },
    );
  } else {
    weatherTierLabel = `더운 날 (23°C 이상) 쿨링 맞춤`;
    const coolingKeyword = `강아지 ${dog.size} 쿨링 조끼 쿨스카프`;
    const bottleKeyword = '강아지 휴대용 원터치 산책 물병';
    recommendedProducts.push(
      {
        id: 'summer_cooling_vest',
        storeCategory: 'clothing',
        searchKeyword: coolingKeyword,
        badge: `${dog.size} 쿨링 케어`,
        title: `${dog.size} 순간 냉감 쿨링 조끼 & 쿨스카프`,
        description: `찬물에 적셔 꼭 짜서 입히기만 하면 기화열 효과로 ${dog.name}의 체열과 헐떡임을 빠르게 낮춰줘요.`,
        tags: ['#쿨링조끼', '#아이스스카프', '#열사병예방'],
        affiliateHref: resolveAffiliateLink('summer_cooling_vest', coolingKeyword),
      },
      {
        id: 'portable_water_bottle',
        storeCategory: 'gear',
        searchKeyword: bottleKeyword,
        badge: '수분 보충 필수',
        title: '휴대용 원터치 산책 급수 물병',
        description:
          '산책 중 한 손으로 간편하게 물을 따르고 남은 물은 바로 회수할 수 있어 위생적인 급수가 가능해요.',
        tags: ['#원터치물병', '#산책급수통', '#휴대용물통'],
        affiliateHref: resolveAffiliateLink('portable_water_bottle', bottleKeyword),
      },
    );
  }

  if (recommendation.needsUmbrella && recommendedProducts.length < 3) {
    const rainKeyword = `강아지 ${dog.size} 전신 방수 우비`;
    recommendedProducts.push({
      id: 'rain_waterproof_coat',
      storeCategory: 'clothing',
      searchKeyword: rainKeyword,
      badge: `강수 ${weather.rainProb}% 대비`,
      title: `${dog.size} 전신 방수 산책 우비`,
      description:
        '빗물과 진흙 튐을 막아 산책 후 목욕·건조 부담을 줄여주는 리드줄 홀 내장형 방수 우비예요.',
      tags: ['#강아지우비', '#전신방수', '#배젖음방지'],
      affiliateHref: resolveAffiliateLink('rain_waterproof_coat', rainKeyword),
    });
  } else if (recommendation.needsMask && recommendedProducts.length < 3) {
    const wipesKeyword = '강아지 저자극 산책 발세정 물티슈';
    recommendedProducts.push({
      id: 'dust_care_wipes',
      storeCategory: 'gear',
      searchKeyword: wipesKeyword,
      badge: `미세먼지 '${weather.dustLevel}' 대비`,
      title: '무향 저자극 눈·코·발바닥 산책 케어티슈',
      description:
        '미세먼지가 나쁜 날 산책 후 눈곱·콧등·발바닥에 붙은 먼지를 부드럽게 닦아내는 순한 반려견 전용 티슈예요.',
      tags: ['#눈코세정', '#저자극티슈', '#미세먼지케어'],
      affiliateHref: resolveAffiliateLink('dust_care_wipes', wipesKeyword),
    });
  }

  return {
    recommendation,
    ageLabel: ageInfo.ageLabel,
    lifeStageLabel: ageInfo.lifeStageLabel,
    coatLabel,
    dailyWaterMl: vetStats.dailyWaterMl,
    recommendedWalkMinutes: vetStats.recommendedWalkMinutes,
    outfitMaterialGuide: {
      title: '오늘의 추천 옷차림 & 소재 가이드',
      headline: outfitHeadline,
      materialAdvice,
      layeringTip,
    },
    pawAndWalkCareGuide: {
      title: '발바닥 & 산책 전후 주의사항',
      headline: pawHeadline,
      surfaceWarning,
      postWalkCare,
    },
    durationAndHydrationGuide: {
      title: '오늘의 적정 산책 시간 및 수분 보충 팁',
      durationBadge: `권장 ${recommendation.recommendedDuration}`,
      waterBadge: `하루 약 ${vetStats.dailyWaterMl}ml`,
      paceAdvice,
      hydrationTip,
    },
    weatherTierLabel,
    recommendedProducts,
  };
}



