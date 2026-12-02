import {
  CoatLength,
  DogCareTaskId,
  DogProfile,
  WalkLog,
  WeatherCondition,
} from '../types';
import {
  AFFILIATE_LINKS,
  AffiliateProductKey,
  resolveAffiliateLink,
} from './affiliateLinks';
import {StoreProductCategory} from './storeProducts';

export {AFFILIATE_LINKS};

export type DogLifeStage = 'puppy' | 'adult' | 'senior';

export interface DogAgeInfo {
  years: number;
  months: number;
  totalMonths: number;
  exactAgeYears: number;
  ageLabel: string;
  shortAgeLabel: string;
  lifeStage: DogLifeStage;
  lifeStageLabel: string;
  isFutureDate: boolean;
}

export interface DogVetHealthStats {
  rerKcal: number;
  derKcal: number;
  derFactor: number;
  derConditionLabel: string;
  recommendedWalkCalories: number;
  recommendedWalkMinutes: number;
  todayWalkMinutes: number;
  todayBurnedCalories: number;
  dailyWaterMl: number;
  weeklyWalkCount: number;
  weeklyWalkMinutes: number;
  weeklyDistanceKm: number;
}

export type CareStatusKind = 'unset' | 'upcoming' | 'due_today' | 'overdue';

export interface DogCareItem {
  id: DogCareTaskId;
  title: string;
  subtitle: string;
  cycleDays: number;
  defaultCycleDays: number;
  isCustomCycle: boolean;
  cycleLabel: string;
  lastCompletedDate: string | null;
  nextDueDate: string | null;
  remainingDays: number | null;
  status: CareStatusKind;
  badgeText: string;
}

export interface DogCareSchedule {
  careProfileType: 'grooming' | 'shedding';
  careProfileLabel: string;
  items: DogCareItem[];
}

export function formatLocalYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateYMD(ymd?: string): Date | null {
  if (!ymd) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const parsed = new Date(y, m - 1, d);
  if (
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  return parsed;
}

export function addDaysToYMD(ymd: string, days: number): string {
  const base = parseLocalDateYMD(ymd) ?? new Date();
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return formatLocalYMD(next);
}

export function diffDaysYMD(fromYmd: string, toYmd: string): number {
  const a = parseLocalDateYMD(fromYmd);
  const b = parseLocalDateYMD(toYmd);
  if (!a || !b) return 0;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / (24 * 60 * 60 * 1000));
}

export function estimateBirthDateFromAge(
  ageYears: number,
  refDate: Date = new Date(),
): string {
  const totalMonths = Math.max(1, Math.round(ageYears * 12));
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const targetYear = refDate.getFullYear() - years;
  const targetMonth = refDate.getMonth() - months;
  const candidate = new Date(targetYear, targetMonth, 1);
  const lastDayOfTargetMonth = new Date(
    candidate.getFullYear(),
    candidate.getMonth() + 1,
    0,
  ).getDate();
  const day = Math.min(refDate.getDate(), lastDayOfTargetMonth);
  return formatLocalYMD(
    new Date(candidate.getFullYear(), candidate.getMonth(), day),
  );
}

export function calculateDogAgeInfo(
  birthDate?: string,
  fallbackAgeYears = 3,
  refDate: Date = new Date(),
): DogAgeInfo {
  const todayLocal = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate(),
  );
  const parsedBirth = parseLocalDateYMD(birthDate);

  let totalMonths: number;
  let isFutureDate = false;

  if (parsedBirth) {
    if (parsedBirth.getTime() > todayLocal.getTime()) {
      isFutureDate = true;
      totalMonths = 0;
    } else {
      let monthsDiff =
        (todayLocal.getFullYear() - parsedBirth.getFullYear()) * 12 +
        (todayLocal.getMonth() - parsedBirth.getMonth());
      if (todayLocal.getDate() < parsedBirth.getDate()) {
        monthsDiff -= 1;
      }
      totalMonths = Math.max(0, monthsDiff);
    }
  } else {
    totalMonths = Math.max(1, Math.round(fallbackAgeYears * 12));
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const exactAgeYears = Math.max(0.1, Math.round((totalMonths / 12) * 10) / 10);

  if (years < 1) {
    const monthText = totalMonths === 0 ? '1개월 미만' : `${totalMonths}개월`;
    return {
      years,
      months,
      totalMonths,
      exactAgeYears,
      ageLabel: `${monthText} 퍼피`,
      shortAgeLabel: monthText,
      lifeStage: 'puppy',
      lifeStageLabel: '퍼피(1세 미만)',
      isFutureDate,
    };
  }

  const ageText = months === 0 ? `만 ${years}세` : `만 ${years}세 ${months}개월`;
  if (years < 7) {
    return {
      years,
      months,
      totalMonths,
      exactAgeYears,
      ageLabel: ageText,
      shortAgeLabel: ageText,
      lifeStage: 'adult',
      lifeStageLabel: '성견(1~7세)',
      isFutureDate,
    };
  }

  return {
    years,
    months,
    totalMonths,
    exactAgeYears,
    ageLabel: ageText,
    shortAgeLabel: ageText,
    lifeStage: 'senior',
    lifeStageLabel: '시니어 노령견(7세 이상)',
    isFutureDate,
  };
}

function calculateApparentTempQuick(tempC: number, windSpeedMs: number): number {
  const safeWind = Math.max(0, windSpeedMs);
  if (tempC <= 10 && safeWind >= 1.3) {
    const vPow = Math.pow(safeWind * 3.6, 0.16);
    return Math.round((13.12 + 0.6215 * tempC - 11.37 * vPow + 0.3965 * tempC * vPow) * 10) / 10;
  }
  if (safeWind >= 2) {
    return Math.round((tempC - (safeWind - 1.5) * 0.4) * 10) / 10;
  }
  return tempC;
}

export function calculateDogVetHealthStats(
  dog: DogProfile,
  logs: WalkLog[],
  weather: WeatherCondition,
): DogVetHealthStats {
  const ageInfo = calculateDogAgeInfo(dog.birthDate, dog.ageYears ?? 3);
  const weightKg = Math.max(0.5, dog.weightKg);

  // Veterinary Resting Energy Requirement: RER = 70 * (weightKg ^ 0.75)
  const rerKcal = Math.round(70 * Math.pow(weightKg, 0.75));

  // Daily Energy Requirement (DER) multiplier based on life stage & neutering status
  let derFactor = 1.6;
  let derConditionLabel = '성견 · 기본 유지';

  if (ageInfo.lifeStage === 'puppy') {
    if (ageInfo.totalMonths < 4) {
      derFactor = 2.5;
      derConditionLabel = '퍼피 급성장기 (4개월 미만)';
    } else {
      derFactor = 2.0;
      derConditionLabel = '퍼피 성장기 (4~12개월)';
    }
  } else if (ageInfo.lifeStage === 'senior') {
    if (dog.isNeutered === false) {
      derFactor = 1.4;
      derConditionLabel = '시니어 · 중성화 전';
    } else if (dog.isNeutered === true) {
      derFactor = 1.25;
      derConditionLabel = '시니어 · 중성화 완료';
    } else {
      derFactor = 1.3;
      derConditionLabel = '시니어 노령견';
    }
  } else {
    if (dog.isNeutered === false) {
      derFactor = 1.8;
      derConditionLabel = '성견 · 중성화 전';
    } else if (dog.isNeutered === true) {
      derFactor = 1.6;
      derConditionLabel = '성견 · 중성화 완료';
    } else {
      derFactor = 1.6;
      derConditionLabel = '성견 표준 활동';
    }
  }

  const derKcal = Math.round(rerKcal * derFactor);

  // Weather-adjusted daily recommended walk duration
  const apparentTempC =
    weather.apparentTempC !== undefined
      ? Math.round(weather.apparentTempC * 10) / 10
      : calculateApparentTempQuick(weather.tempC, weather.windSpeedMs);
  const needsMask = weather.dustLevel === '나쁨' || weather.dustLevel === '매우나쁨';
  const needsUmbrella = weather.rainProb >= 60;

  let baseMinutes = 35;
  if (ageInfo.lifeStage === 'puppy') {
    baseMinutes = dog.size === '소형견' ? 15 : 20;
  } else if (ageInfo.lifeStage === 'senior') {
    baseMinutes = dog.size === '소형견' ? 20 : 25;
  } else if (dog.size === '소형견') {
    baseMinutes = weightKg >= 7 ? 30 : 35;
  } else if (dog.size === '중형견') {
    baseMinutes = weightKg >= 20 ? 40 : 45;
  } else {
    baseMinutes = weightKg >= 35 ? 40 : 50;
  }

  let recommendedWalkMinutes = baseMinutes;
  if (apparentTempC >= 28 || apparentTempC <= -2 || needsMask) {
    recommendedWalkMinutes = Math.max(15, Math.round((baseMinutes * 0.6) / 5) * 5);
  } else if (apparentTempC >= 22 || needsUmbrella) {
    recommendedWalkMinutes = Math.max(20, Math.round((baseMinutes * 0.8) / 5) * 5);
  }

  const walkFactor =
    ageInfo.lifeStage === 'puppy'
      ? 0.22
      : ageInfo.lifeStage === 'senior'
        ? 0.16
        : dog.size === '대형견'
          ? 0.26
          : 0.22;
  const recommendedWalkCalories = Math.max(25, Math.round(rerKcal * walkFactor));

  const ageMetabolicRate =
    ageInfo.lifeStage === 'puppy' ? 1.12 : ageInfo.lifeStage === 'senior' ? 0.86 : 1.0;
  const kcalPerMinute = Math.max(0.8, rerKcal * 0.0052 * ageMetabolicRate);

  const todayStr = formatLocalYMD(new Date());
  const sevenDaysAgoStr = addDaysToYMD(todayStr, -6);

  const dogLogs = logs.filter((l) => l.dogIds.includes(dog.id));
  const todayWalkMinutes = dogLogs
    .filter((l) => l.date === todayStr)
    .reduce((sum, l) => sum + l.durationMinutes, 0);
  const todayBurnedCalories = Math.round(todayWalkMinutes * kcalPerMinute);

  const weeklyLogs = dogLogs.filter((l) => l.date >= sevenDaysAgoStr);
  const weeklyWalkCount = weeklyLogs.length;
  const weeklyWalkMinutes = weeklyLogs.reduce((sum, l) => sum + l.durationMinutes, 0);
  const weeklyDistanceKm =
    Math.round(
      weeklyLogs.reduce(
        (sum, l) => sum + (l.routeDistanceKm ?? Math.max(0.4, l.durationMinutes * 0.06)),
        0,
      ) * 10,
    ) / 10;

  const dailyWaterMl = Math.round(weightKg * (apparentTempC >= 24 ? 65 : 55));

  return {
    rerKcal,
    derKcal,
    derFactor,
    derConditionLabel,
    recommendedWalkCalories,
    recommendedWalkMinutes,
    todayWalkMinutes,
    todayBurnedCalories,
    dailyWaterMl,
    weeklyWalkCount,
    weeklyWalkMinutes,
    weeklyDistanceKm,
  };
}

const GROOMING_BREED_PATTERN = /푸들|비숑|말티|시츄|요크|꼬똥/;
const DOUBLE_OR_SHORT_BREED_PATTERN =
  /포메|스피츠|진도|리트리버|코기|시바|사모예드|허스키|보더콜리|치와와|비글|불독|닥스|퍼그/;

export function getDogCareSchedule(
  dog: DogProfile,
  todayYmd: string = formatLocalYMD(new Date()),
): DogCareSchedule {
  const coat: CoatLength = dog.coatLength ?? '장모';
  const breed = dog.breed ?? '';

  const isExplicitDoubleOrShort = DOUBLE_OR_SHORT_BREED_PATTERN.test(breed);
  const isExplicitGrooming = GROOMING_BREED_PATTERN.test(breed);

  const isSheddingType =
    coat === '이중모' ||
    coat === '단모' ||
    coat === '중모' ||
    (isExplicitDoubleOrShort && !isExplicitGrooming && coat !== '곱슬모');

  const careProfileType: 'grooming' | 'shedding' = isSheddingType ? 'shedding' : 'grooming';
  const careProfileLabel =
    careProfileType === 'grooming'
      ? `미용 특화 (${breed} · ${coat})`
      : `이중모·단모 케어 (${breed} · ${coat})`;

  const specs: Array<{
    id: DogCareTaskId;
    title: string;
    subtitle: string;
    cycleDays: number;
    cycleLabel: string;
  }> =
    careProfileType === 'grooming'
      ? [
          {
            id: 'bath',
            title: '목욕',
            subtitle: '피부 보습 · 모질 엉킴 예방 샴푸',
            cycleDays: 14,
            cycleLabel: '2주 주기',
          },
          {
            id: 'hygiene',
            title: '위생미용 (발바닥·항문·눈가)',
            subtitle: '미끄럼 방지 발바닥 털 & 눈가 정리',
            cycleDays: 21,
            cycleLabel: '3주 주기',
          },
          {
            id: 'full_grooming',
            title: '전체미용',
            subtitle: '얼굴·전신 컷 & 모발 컨디션 관리',
            cycleDays: 42,
            cycleLabel: '6주 주기',
          },
        ]
      : [
          {
            id: 'bath',
            title: '목욕',
            subtitle:
              coat === '단모'
                ? '피지 조절 · 저자극 피부 보호 목욕'
                : '속털까지 완벽 건조 · 피부 장벽 보호',
            cycleDays: coat === '단모' ? 21 : 28,
            cycleLabel: coat === '단모' ? '3주 주기' : '3~4주 주기',
          },
          {
            id: 'hygiene',
            title: '위생미용 · 발톱/브러싱 집중 케어',
            subtitle: '발바닥 패드 · 발톱 · 귀 세정 관리',
            cycleDays: 21,
            cycleLabel: '3주 주기',
          },
          {
            id: 'full_grooming',
            title: '털갈이·죽은털 집중 관리',
            subtitle:
              coat === '단모'
                ? '러버 브러시로 죽은털·각질 깔끔 정리'
                : '언더코트 빗질로 속털 통풍 & 뭉침 예방',
            cycleDays: 21,
            cycleLabel: '3주 주기',
          },
        ];

  const records = dog.careRecords ?? {};
  const cycleOverrides = dog.careCycleOverrides ?? {};
  const items: DogCareItem[] = specs.map((spec) => {
    const rawOverride = cycleOverrides[spec.id];
    const hasValidOverride =
      typeof rawOverride === 'number' &&
      Number.isFinite(rawOverride) &&
      rawOverride >= 1 &&
      rawOverride <= 180;
    const effectiveCycleDays = hasValidOverride ? Math.round(rawOverride) : spec.cycleDays;
    const isCustomCycle = hasValidOverride && effectiveCycleDays !== spec.cycleDays;
    const effectiveCycleLabel = isCustomCycle
      ? `${effectiveCycleDays}일마다 (맞춤)`
      : `${effectiveCycleDays}일마다`;

    const rawLast = records[spec.id];
    const validLast = parseLocalDateYMD(rawLast) ? rawLast! : null;

    if (!validLast) {
      return {
        ...spec,
        cycleDays: effectiveCycleDays,
        defaultCycleDays: spec.cycleDays,
        isCustomCycle,
        cycleLabel: effectiveCycleLabel,
        lastCompletedDate: null,
        nextDueDate: null,
        remainingDays: null,
        status: 'unset',
        badgeText: '기록 전',
      };
    }

    const nextDueDate = addDaysToYMD(validLast, effectiveCycleDays);
    const remainingDays = diffDaysYMD(todayYmd, nextDueDate);

    if (remainingDays > 0) {
      return {
        ...spec,
        cycleDays: effectiveCycleDays,
        defaultCycleDays: spec.cycleDays,
        isCustomCycle,
        cycleLabel: effectiveCycleLabel,
        lastCompletedDate: validLast,
        nextDueDate,
        remainingDays,
        status: 'upcoming',
        badgeText: `D-${remainingDays}`,
      };
    }
    if (remainingDays === 0) {
      return {
        ...spec,
        cycleDays: effectiveCycleDays,
        defaultCycleDays: spec.cycleDays,
        isCustomCycle,
        cycleLabel: effectiveCycleLabel,
        lastCompletedDate: validLast,
        nextDueDate,
        remainingDays: 0,
        status: 'due_today',
        badgeText: 'D-Day (오늘!)',
      };
    }
    return {
      ...spec,
      cycleDays: effectiveCycleDays,
      defaultCycleDays: spec.cycleDays,
      isCustomCycle,
      cycleLabel: effectiveCycleLabel,
      lastCompletedDate: validLast,
      nextDueDate,
      remainingDays,
      status: 'overdue',
      badgeText: `D+${Math.abs(remainingDays)} (케어 필요)`,
    };
  });

  return {
    careProfileType,
    careProfileLabel,
    items,
  };
}

export interface DogAffiliateRecommendation {
  productKey: AffiliateProductKey;
  storeCategory: StoreProductCategory;
  searchKeyword: string;
  badgeText: string;
  headline: string;
  description: string;
  keywords: string[];
  ctaLabel: string;
  href: string;
}

export interface DogDailyGuide {
  kibbleGramsPerDay: number;
  spoonsRangeText: string; // e.g. "9~10스푼"
  perMealSpoonsRangeText: string; // e.g. "4.5~5스푼"
  mealsPerDay: number;
  foodCupsText: string; // e.g. "1.2컵"
  feedingSummarySentence: string;
  waterCupsDecimalText: string; // e.g. "1.7컵"
  waterCupsFriendlyText: string; // e.g. "약 1컵 반(1.7컵)"
  waterSummarySentence: string;
  walkConditionTip: string;
  affiliateBanner: DogAffiliateRecommendation;
}

function formatHalfStep(value: number): string {
  const rounded = Math.round(value * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatFriendlyCupLabel(cupsExact: number): string {
  const decimalText = `${cupsExact.toFixed(1)}컵`;
  if (cupsExact < 0.7) return `약 반 컵(${decimalText})`;
  if (cupsExact < 1.25) return `약 1컵(${decimalText})`;
  if (cupsExact < 1.8) return `약 1컵 반(${decimalText})`;
  if (cupsExact < 2.25) return `약 2컵(${decimalText})`;
  if (cupsExact < 2.8) return `약 2컵 반(${decimalText})`;
  if (cupsExact < 3.3) return `약 3컵(${decimalText})`;
  return `약 ${Math.round(cupsExact)}컵(${decimalText})`;
}

const TEAR_SKIN_GROOMING_PATTERN = /말티|비숑|푸들|포메|시츄|요크|꼬똥/;
const JOINT_ACTIVE_PATTERN = /코기|닥스|리트리버|허스키|사모예드|진도|시바|보더콜리/;

export function buildDogFeedingAndCareGuide(
  dog: DogProfile,
  vetStats: DogVetHealthStats,
  ageInfo: DogAgeInfo,
): DogDailyGuide {
  // Average dry kibble calorie density: ~3.65 kcal/g (3.5~3.8 kcal/g)
  // Average adult tablespoon of dry kibble: ~10~12g (~11g)
  // Standard paper cup (180ml volume) of dry kibble: ~85g
  const kibbleGramsPerDay = Math.max(20, Math.round(vetStats.derKcal / 3.65));
  const rawSpoons = kibbleGramsPerDay / 11;
  const minSpoons = Math.max(1, Math.floor(rawSpoons));
  const maxSpoons = Math.max(minSpoons + 1, Math.ceil(rawSpoons));
  const spoonsRangeText = `${minSpoons}~${maxSpoons}스푼`;

  const mealsPerDay = ageInfo.lifeStage === 'puppy' && ageInfo.totalMonths < 6 ? 3 : 2;
  const perMealMin = Math.max(0.5, minSpoons / mealsPerDay);
  const perMealMax = Math.max(perMealMin + 0.5, maxSpoons / mealsPerDay);
  const perMealSpoonsRangeText = `${formatHalfStep(perMealMin)}~${formatHalfStep(perMealMax)}스푼`;

  const foodCups = Math.max(0.2, Math.round((kibbleGramsPerDay / 85) * 10) / 10);
  const foodCupsText = `${foodCups.toFixed(1)}컵`;

  const feedingSummarySentence = `하루 권장 칼로리는 약 ${vetStats.derKcal}kcal로, 일반 어른 숟가락 기준 약 ${spoonsRangeText}(종이컵 기준 약 ${foodCupsText}, 약 ${kibbleGramsPerDay}g) 분량이에요. 하루 ${mealsPerDay}회 나누어 급여한다면 한 끼에 약 ${perMealSpoonsRangeText}씩 주시면 딱 좋아요!`;

  // Standard Korean paper cup full volume: ~180ml
  const waterCupsExact = Math.max(0.3, Math.round((vetStats.dailyWaterMl / 180) * 10) / 10);
  const waterCupsDecimalText = `${waterCupsExact.toFixed(1)}컵`;
  const waterCupsFriendlyText = formatFriendlyCupLabel(waterCupsExact);
  const waterSummarySentence = `하루 권장 음수량은 약 ${vetStats.dailyWaterMl}ml로, 일반 종이컵 기준 ${waterCupsFriendlyText} 정도예요. 산책 후나 식사 직후에 신선한 물로 자주 갈아주세요!`;

  let walkConditionTip = '';
  if (ageInfo.lifeStage === 'puppy') {
    walkConditionTip =
      '성장판이 자라는 퍼피 시기에는 딱딱한 아스팔트나 잦은 점프보다 잔디·흙길 위주의 짧은 노즈워크 산책과 충분한 휴식이 중요해요.';
  } else if (ageInfo.lifeStage === 'senior') {
    walkConditionTip =
      '7세 이상 시니어 시기에는 계단·경사로를 피하고 평지를 천천히 걸으며, 산책 후 관절 마사지와 음수량 변화를 꼼꼼히 살펴주세요.';
  } else {
    walkConditionTip =
      dog.size === '소형견'
        ? '활발한 성견기에는 매일 규칙적인 산책으로 적정 체중을 유지하고, 귀가 후 발바닥 보습과 슬개골 무리가 없는지 가볍게 확인해 주세요.'
        : '에너지가 넘치는 성견기에는 충분한 냄새 맡기와 빠른 걸음을 섞어 스트레스를 풀고, 산책 직후 시원한 물로 수분을 바로 채워주세요.';
  }

  let affiliateBanner: DogAffiliateRecommendation;
  if (ageInfo.lifeStage === 'puppy') {
    const searchKeyword = '강아지 퍼피 성장기 면역 두뇌 영양제 사료';
    affiliateBanner = {
      productKey: 'puppy_nutrition',
      storeCategory: 'supplement',
      searchKeyword,
      badgeText: `퍼피 맞춤 추천 · ${dog.breed}`,
      headline: `${dog.name}의 튼튼한 성장을 돕는 면역·두뇌 영양제 & 퍼피 사료`,
      description:
        '면역 형성과 두뇌·시력 발달에 도움을 주는 DHA 오메가3, 초유 유산균 및 소화가 편한 퍼피 전용 고영양 사료를 확인해 보세요.',
      keywords: ['#초유면역케어', '#두뇌DHA오메가3', '#퍼피전용사료'],
      ctaLabel: '마포 스토어에서 맞춤 상품 보기',
      href: resolveAffiliateLink('puppy_nutrition', searchKeyword),
    };
  } else if (ageInfo.lifeStage === 'senior') {
    const searchKeyword = '강아지 관절 영양제 노령견 시니어 사료';
    affiliateBanner = {
      productKey: 'senior_joint_care',
      storeCategory: 'supplement',
      searchKeyword,
      badgeText: `시니어 맞춤 추천 · ${dog.breed}`,
      headline: `${dog.name}의 관절·슬개골을 지키는 시니어 집중 케어 영양제`,
      description:
        '7세 이상 노령견을 위한 글루코사민·콘드로이친·초록입홍합 관절 영양제와 치아·소화 부담을 줄인 시니어 맞춤 사료를 추천해요.',
      keywords: ['#관절·슬개골케어', '#초록입홍합', '#시니어저자극사료'],
      ctaLabel: '마포 스토어에서 맞춤 상품 보기',
      href: resolveAffiliateLink('senior_joint_care', searchKeyword),
    };
  } else if (TEAR_SKIN_GROOMING_PATTERN.test(dog.breed)) {
    const searchKeyword = '강아지 눈물자국 피모 건강 가수분해 사료 영양제';
    affiliateBanner = {
      productKey: 'tear_skin_care',
      storeCategory: 'food',
      searchKeyword,
      badgeText: `${dog.breed} 성견 추천`,
      headline: `${dog.name}을 위한 눈물자국·피모 건강 맞춤 사료 & 오메가3`,
      description:
        `${dog.breed}처럼 피모와 눈물 관리가 중요한 아이를 위해 저알러지 가수분해 단백질 사료와 피부 보습 오메가3 영양제를 추천해요.`,
      keywords: ['#눈물자국케어', '#피모윤기오메가3', '#저알러지사료'],
      ctaLabel: '마포 스토어에서 맞춤 상품 보기',
      href: resolveAffiliateLink('tear_skin_care', searchKeyword),
    };
  } else if (JOINT_ACTIVE_PATTERN.test(dog.breed)) {
    const searchKeyword = '강아지 관절 피모 영양제 성견 사료';
    affiliateBanner = {
      productKey: 'active_joint_coat',
      storeCategory: 'supplement',
      searchKeyword,
      badgeText: `${dog.breed} 성견 추천`,
      headline: `${dog.name}의 활기찬 산책을 돕는 관절·속털 피모 케어 사료`,
      description:
        `활동량이 많고 체중 지지가 중요한 ${dog.breed}에 맞춰 관절 보호 성분과 건강한 모질을 유지해 주는 프리미엄 성견 사료·영양제예요.`,
      keywords: ['#관절유지케어', '#피모·털갈이영양', '#활동견밸런스'],
      ctaLabel: '마포 스토어에서 맞춤 상품 보기',
      href: resolveAffiliateLink('active_joint_coat', searchKeyword),
    };
  } else {
    const searchKeyword = '성견 강아지 종합 영양제 유산균 피모 사료';
    affiliateBanner = {
      productKey: 'adult_daily_balance',
      storeCategory: 'supplement',
      searchKeyword,
      badgeText: `${dog.breed} 성견 추천`,
      headline: `${dog.name}의 장 건강·피모 윤기를 채우는 데일리 사료 & 유산균`,
      description:
        '성견기 소화기 건강과 면역 밸런스를 지켜주는 프로바이오틱스 유산균과 기호성 좋은 균형 영양 사료를 모아봤어요.',
      keywords: ['#장건강유산균', '#피모영양밸런스', '#데일리전연령사료'],
      ctaLabel: '마포 스토어에서 맞춤 상품 보기',
      href: resolveAffiliateLink('adult_daily_balance', searchKeyword),
    };
  }

  return {
    kibbleGramsPerDay,
    spoonsRangeText,
    perMealSpoonsRangeText,
    mealsPerDay,
    foodCupsText,
    feedingSummarySentence,
    waterCupsDecimalText,
    waterCupsFriendlyText,
    waterSummarySentence,
    walkConditionTip,
    affiliateBanner,
  };
}

export type CareMilestoneKind = 'D-7' | 'D-3' | 'D-1' | 'D-day';

export interface DogCareReminderAlert {
  alertKey: string;
  dog: DogProfile;
  item: DogCareItem;
  milestone: CareMilestoneKind;
  daysLeft: 7 | 3 | 1 | 0;
  title: string;
  message: string;
}

export function getDogCareMilestoneAlerts(
  dogs: DogProfile[],
  todayYmd: string = formatLocalYMD(new Date()),
): DogCareReminderAlert[] {
  const alerts: DogCareReminderAlert[] = [];

  for (const dog of dogs) {
    const schedule = getDogCareSchedule(dog, todayYmd);
    for (const item of schedule.items) {
      if (
        item.remainingDays !== 0 &&
        item.remainingDays !== 1 &&
        item.remainingDays !== 3 &&
        item.remainingDays !== 7
      ) {
        continue;
      }

      const daysLeft = item.remainingDays;
      const milestone: CareMilestoneKind =
        daysLeft === 0
          ? 'D-day'
          : daysLeft === 1
            ? 'D-1'
            : daysLeft === 3
              ? 'D-3'
              : 'D-7';

      const dueDateText = item.nextDueDate ?? todayYmd;
      const title =
        daysLeft === 0
          ? `[D-day] 오늘 ${dog.name} ${item.title} 날이에요!`
          : daysLeft === 1
            ? `[D-1] 내일 ${dog.name} ${item.title} 예정일이에요`
            : daysLeft === 3
              ? `[D-3] ${dog.name} ${item.title} 3일 전 알림`
              : `[D-7] ${dog.name} ${item.title} 일주일 전 알림`;

      const message =
        daysLeft === 0
          ? `오늘(${dueDateText})은 ${dog.name}의 ${item.title}(${item.cycleDays}일 주기) 예정일이에요. 케어를 마친 뒤 완료를 눌러주세요!`
          : daysLeft === 1
            ? `내일(${dueDateText})이 ${dog.name}의 ${item.title}(${item.cycleDays}일 주기) 예정일이에요. 미리 준비해 주세요!`
            : daysLeft === 3
              ? `3일 뒤(${dueDateText})에 ${dog.name}의 ${item.title}(${item.cycleDays}일 주기) 예정일이 돌아와요.`
              : `일주일 뒤(${dueDateText})에 ${dog.name}의 ${item.title}(${item.cycleDays}일 주기) 예정일이 있어요.`;

      alerts.push({
        alertKey: `${dog.id}:${item.id}:${dueDateText}:${milestone}:${todayYmd}`,
        dog,
        item,
        milestone,
        daysLeft,
        title,
        message,
      });
    }
  }

  return alerts.sort((a, b) => a.daysLeft - b.daysLeft);
}


