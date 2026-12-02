import {WalkLog} from '../types';

export type BadgeIconKey =
  | 'award'
  | 'sun'
  | 'moon'
  | 'compass'
  | 'clock'
  | 'footprints'
  | 'flame'
  | 'users';

export interface ChallengeBadge {
  id: string;
  title: string;
  categoryLabel: string;
  description: string;
  icon: BadgeIconKey;
  unlocked: boolean;
  progressText: string;
  progressPct: number;
  accentBg: string;
  accentText: string;
}

function parseHour(walkTime?: string): number | null {
  if (!walkTime || !/^\d{2}:\d{2}$/.test(walkTime)) return null;
  const h = Number(walkTime.split(':')[0]);
  return Number.isFinite(h) ? h : null;
}

export function evaluateBadges(logs: WalkLog[], totalStreak: number): ChallengeBadge[] {
  const totalWalks = logs.length;

  const morningWalks = logs.filter((l) => {
    const h = parseHour(l.walkTime);
    return h !== null && h >= 5 && h < 9;
  }).length;

  const eveningWalks = logs.filter((l) => {
    const h = parseHour(l.walkTime);
    return h !== null && h >= 17 && h <= 23;
  }).length;

  const uniqueRoutes = new Set(
    logs.map((l) => l.routeName?.trim()).filter((r): r is string => Boolean(r)),
  );

  const maxDuration = logs.reduce((max, l) => Math.max(max, l.durationMinutes), 0);
  const totalDistanceKm =
    Math.round(logs.reduce((sum, l) => sum + (l.routeDistanceKm ?? 0), 0) * 10) / 10;

  const multiDogWalks = logs.filter((l) => l.dogIds.length >= 2).length;

  const pct = (val: number, target: number) =>
    Math.min(100, Math.round((val / Math.max(1, target)) * 100));

  return [
    {
      id: 'diligent-walker',
      title: '성실한 산책러',
      categoryLabel: '산책 횟수',
      description: '산책 일지 5회 이상 기록하기',
      icon: 'award',
      unlocked: totalWalks >= 5,
      progressText: totalWalks >= 5 ? '달성 완료' : `${totalWalks} / 5회`,
      progressPct: pct(totalWalks, 5),
      accentBg: 'bg-[#FFF3EB]',
      accentText: 'text-[#C85A32]',
    },
    {
      id: 'explorer',
      title: '탐험가',
      categoryLabel: '산책 장소',
      description: '서로 다른 산책 경로 3곳 이상 걷기',
      icon: 'compass',
      unlocked: uniqueRoutes.size >= 3,
      progressText: uniqueRoutes.size >= 3 ? '달성 완료' : `${uniqueRoutes.size} / 3곳`,
      progressPct: pct(uniqueRoutes.size, 3),
      accentBg: 'bg-[#EEF6F0]',
      accentText: 'text-[#2E6A47]',
    },
    {
      id: 'early-bird',
      title: '아침형 인간',
      categoryLabel: '산책 시간대',
      description: '오전 5시~9시 사이 상쾌한 산책 2회',
      icon: 'sun',
      unlocked: morningWalks >= 2,
      progressText: morningWalks >= 2 ? '달성 완료' : `${morningWalks} / 2회`,
      progressPct: pct(morningWalks, 2),
      accentBg: 'bg-[#FEF7E4]',
      accentText: 'text-[#8C5B12]',
    },
    {
      id: 'sunset-walker',
      title: '달빛 산책가',
      categoryLabel: '산책 시간대',
      description: '오후 5시 이후 저녁·야간 산책 2회',
      icon: 'moon',
      unlocked: eveningWalks >= 2,
      progressText: eveningWalks >= 2 ? '달성 완료' : `${eveningWalks} / 2회`,
      progressPct: pct(eveningWalks, 2),
      accentBg: 'bg-[#EEF5FB]',
      accentText: 'text-[#2D5E88]',
    },
    {
      id: 'long-walk',
      title: '지치지 않는 체력',
      categoryLabel: '산책 시간',
      description: '한 번에 50분 이상 넉넉하게 산책하기',
      icon: 'clock',
      unlocked: maxDuration >= 50,
      progressText: maxDuration >= 50 ? '달성 완료' : `최고 ${maxDuration} / 50분`,
      progressPct: pct(maxDuration, 50),
      accentBg: 'bg-[#FFF3EB]',
      accentText: 'text-[#C85A32]',
    },
    {
      id: 'distance-10k',
      title: '10km 발자국',
      categoryLabel: '산책 거리',
      description: '누적 산책 거리 10km 달성하기',
      icon: 'footprints',
      unlocked: totalDistanceKm >= 10,
      progressText: totalDistanceKm >= 10 ? '달성 완료' : `${totalDistanceKm.toFixed(1)} / 10.0km`,
      progressPct: pct(totalDistanceKm, 10),
      accentBg: 'bg-[#EEF6F0]',
      accentText: 'text-[#2E6A47]',
    },
    {
      id: 'streak-10',
      title: '10일 연속 챔피언',
      categoryLabel: '연속 기록',
      description: '10일 연속 산책 기록 이어가기',
      icon: 'flame',
      unlocked: totalStreak >= 10,
      progressText: totalStreak >= 10 ? '달성 완료' : `${totalStreak} / 10일`,
      progressPct: pct(totalStreak, 10),
      accentBg: 'bg-[#FFF0EB]',
      accentText: 'text-[#B54120]',
    },
    {
      id: 'pack-walk',
      title: '함께 걷는 기쁨',
      categoryLabel: '동반 산책',
      description: '반려견 2마리 이상과 함께 산책하기',
      icon: 'users',
      unlocked: multiDogWalks >= 1,
      progressText: multiDogWalks >= 1 ? '달성 완료' : '0 / 1회',
      progressPct: pct(multiDogWalks, 1),
      accentBg: 'bg-[#FEF7E4]',
      accentText: 'text-[#8C5B12]',
    },
  ];
}
