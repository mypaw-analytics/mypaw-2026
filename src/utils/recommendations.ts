import {DogProfile, DogSize, RoutePoint, WalkLog, WeatherCondition} from '../types';
import {RECOMMENDED_TRAIL_PRESETS, RecommendedTrailPreset} from './routePath';
import {getTodayDateString} from './storage';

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

function getSizeSensitivityOffset(size: DogSize, weightKg: number): number {
  if (size === '소형견') {
    return weightKg < 4.5 ? -4 : -3;
  }
  if (size === '중형견') {
    return -1;
  }
  return 2;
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
  const isDoubleCoat = DOUBLE_COAT_BREEDS.some((b) => breed.includes(b));

  const coldOffset = getSizeSensitivityOffset(size, weightKg);
  const coatOffset =
    coatLength === '단모'
      ? -2
      : coatLength === '장모'
        ? 1.5
        : 0;
  // Match temperature bands using live Open-Meteo apparent temperature (체감온도)
  const matchedTemp = apparentTempC;
  const dogPerceivedTemp =
    matchedTemp + coldOffset + coatOffset + (isDoubleCoat && matchedTemp <= 12 ? 2 : 0);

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

  if (matchedTemp <= -2) {
    tempBandLabel = '한파 · 체감 저온 주의';
    tempBadgeBg = 'bg-[#EEF5FB]';
    tempBadgeText = 'text-[#2D5E88]';
    summaryTitle =
      size === '소형견' ? '체감온도가 낮아 보온이 최우선이에요' : '든든하게 보온하고 짧게 다녀오세요';
    recommendedDuration = size === '소형견' ? '10~15분' : '15~25분';

    if (size === '소형견') {
      dogOutfit = {
        headline: '두꺼운 패딩 올인원 + 방한 워머',
        items: ['기모/패딩 올인원', '목도리 또는 귀 워머', '발바닥 보습 밤'],
        caution: `${dog?.name ?? '소형견'}(${weightKg.toFixed(1)}kg)은 체감온도 ${apparentTempC}°C 환경에서 체온이 빠르게 떨어져요. 떨림이 보이면 즉시 실내로 들어가세요.`,
        keyCaution: '저체온 위험 · 떨림 보이면 즉시 귀가',
        cautionSeverity: 'danger',
        sensitivityLevel: '주의',
      };
    } else if (size === '중형견') {
      dogOutfit = {
        headline: '보온 패딩 조끼 & 발바닥 보호',
        items: ['방풍 패딩 조끼', '하네스 위 아우터 착용', '산책 후 발 닦기'],
        caution: '찬 바람이 강할 땐 체감온도가 더 내려가요. 눈·염화칼슘이 묻은 발을 꼭 닦아주세요.',
        keyCaution: '찬바람·염화칼슘 주의 · 귀가 후 발 세척',
        cautionSeverity: 'warning',
        sensitivityLevel: '주의',
      };
    } else {
      dogOutfit = {
        headline: isDoubleCoat ? '방풍 조끼 또는 맨몸 + 발 보호' : '보온 플리스 조끼',
        items: [isDoubleCoat ? '방풍 바람막이' : '기모 조끼', '발바닥 보습제'],
        caution: '대형견은 추위에 비교적 강하지만 강풍이 부는 날엔 체온 손실과 빙판길 미끄럼을 주의하세요.',
        keyCaution: '강풍·빙판길 미끄럼 및 체온 손실 주의',
        cautionSeverity: 'warning',
        sensitivityLevel: '보통',
      };
    }
  } else if (matchedTemp <= 9) {
    tempBandLabel = '쌀쌀한 체감 기온';
    tempBadgeBg = 'bg-[#EEF5FB]';
    tempBadgeText = 'text-[#31638C]';
    summaryTitle =
      size === '소형견' ? '바람까지 감안해 따뜻하게 입혀주세요' : '상쾌하고 공기가 선선한 산책 날씨';
    recommendedDuration = size === '소형견' ? '20~30분' : '30~45분';

    if (dogPerceivedTemp <= 4 || size === '소형견') {
      dogOutfit = {
        headline: '따뜻한 패딩 조끼 또는 기모 후드',
        items: ['경량 패딩 조끼', '기모 티셔츠 이너', '체온 유지용 넥워머(선택)'],
        caution: `${size}(${weightKg.toFixed(1)}kg)은 체감온도 ${apparentTempC}°C에서 꽤 춥게 느껴요. 등 부분 보온 조끼를 입혀주세요.`,
        keyCaution: `체감 ${apparentTempC}°C 추위 · 등 보온 필수`,
        cautionSeverity: 'warning',
        sensitivityLevel: '높음',
      };
    } else if (size === '중형견') {
      dogOutfit = {
        headline: '얇은 플리스 또는 바람막이 조끼',
        items: ['가벼운 플리스 베스트', '편안한 Y형 하네스'],
        caution: '바람을 막아주는 얇은 조끼를 입히면 걷는 동안 체온이 일정하게 유지돼요.',
        keyCaution: '찬바람 차단 · 얇은 조끼로 체온 유지',
        cautionSeverity: 'caution',
        sensitivityLevel: '보통',
      };
    } else {
      dogOutfit = {
        headline: isDoubleCoat ? '맨몸 산책 권장' : '가벼운 면 티셔츠 또는 맨몸',
        items: ['편안한 하네스', '가벼운 산책용 리드줄'],
        caution: '대형견은 활동량이 많아 체감온도 5°C 전후에서는 맨몸 산책이 쾌적해요.',
        keyCaution: '활동량 유지 · 바람 강한 날 컨디션 체크',
        cautionSeverity: 'normal',
        sensitivityLevel: '보통',
      };
    }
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
  const ageYears = dog?.ageYears ?? 3;
  const weightKg = dog?.weightKg ?? 5.0;
  const size: DogSize = dog?.size ?? '소형견';

  const apparentTempC =
    weather.apparentTempC !== undefined
      ? Math.round(weather.apparentTempC * 10) / 10
      : calculateApparentTemp(weather.tempC, weather.windSpeedMs);
  const needsMask = weather.dustLevel === '나쁨' || weather.dustLevel === '매우나쁨';
  const needsUmbrella = weather.rainProb >= 60;

  // 1. Analyze age life stage & weight baseline
  let lifeStageLabel = '성견기';
  let baseMinutes = 35;
  let intensityLevel: 1 | 2 | 3 = 2;
  let stageReason = '';

  if (ageYears < 1) {
    lifeStageLabel = '퍼피 (1살 미만)';
    baseMinutes = size === '소형견' ? 15 : 20;
    intensityLevel = 1;
    stageReason = `${ageYears}살 성장기 퍼피라 관절 부담이 적은 짧은 탐색 산책이 좋아요.`;
  } else if (ageYears >= 8) {
    lifeStageLabel = '시니어 (8살 이상)';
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
  } else if (ageYears >= 8) {
    walkFactor = 0.16;
  } else if (intensityLevel === 3) {
    walkFactor = 0.28;
  } else if (intensityLevel === 1) {
    walkFactor = 0.18;
  }

  const recommendedWalkCalories = Math.max(25, Math.round(rerKcal * walkFactor));

  // Burn rate per minute of walking tailored by weight & metabolic life stage
  const ageMultiplier = ageYears < 1 ? 1.12 : ageYears >= 8 ? 0.86 : 1.0;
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


