import {DogProfile, WalkGoal, WalkLog} from '../types';
import {formatLocalDate} from './storage';

export interface DailyReportBar {
  date: string;
  dayLabel: string;
  minutes: number;
  count: number;
}

export interface WeeklyReport {
  weekOffset: number;
  rangeLabel: string;
  totalWalks: number;
  totalMinutes: number;
  avgMinutes: number;
  totalDistanceKm: number;
  goalCompletionPct: number;
  topRoute: string | null;
  topRouteCount: number;
  dailyBars: DailyReportBar[];
  summarySentence: string;
}

export interface PreferredWalkTimeAnalysis {
  hasEnoughData: boolean;
  sampleCount: number;
  recommendedTime: string; // HH:mm
  timeWindowLabel: string; // e.g. "오전 8시경"
  frequencyCount: number;
  summaryText: string;
}

const DAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'];

export function getWeeklyReport(
  logs: WalkLog[],
  _dogs: DogProfile[],
  weekOffset: number,
  goal: WalkGoal,
): WeeklyReport {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const day = now.getDay(); // 0 = Sun
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday + weekOffset * 7);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const startStr = formatLocalDate(monday);
  const endStr = formatLocalDate(sunday);

  const rangeLabel = `${monday.getMonth() + 1}.${monday.getDate()} ~ ${sunday.getMonth() + 1}.${sunday.getDate()}`;

  const weekLogs = logs.filter((l) => l.date >= startStr && l.date <= endStr);

  const dailyBars: DailyReportBar[] = DAY_LABELS.map((dayLabel, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const dStr = formatLocalDate(d);
    const dayLogs = weekLogs.filter((l) => l.date === dStr);
    return {
      date: dStr,
      dayLabel,
      minutes: dayLogs.reduce((s, l) => s + l.durationMinutes, 0),
      count: dayLogs.length,
    };
  });

  const totalWalks = weekLogs.length;
  const totalMinutes = weekLogs.reduce((s, l) => s + l.durationMinutes, 0);
  const avgMinutes = totalWalks > 0 ? Math.round(totalMinutes / totalWalks) : 0;
  const totalDistanceKm =
    Math.round(
      weekLogs.reduce((s, l) => s + (l.routeDistanceKm ?? 0), 0) * 10,
    ) / 10;

  const goalCompletionPct = Math.min(
    100,
    Math.round((totalWalks / Math.max(1, goal.weeklyWalks)) * 100),
  );

  const routeCounts = new Map<string, number>();
  for (const l of weekLogs) {
    const r = l.routeName?.trim();
    if (r) {
      routeCounts.set(r, (routeCounts.get(r) ?? 0) + 1);
    }
  }
  let topRoute: string | null = null;
  let topRouteCount = 0;
  for (const [name, count] of routeCounts.entries()) {
    if (count > topRouteCount) {
      topRoute = name;
      topRouteCount = count;
    }
  }

  let summarySentence = '이번 주 첫 산책을 기록하고 주간 리포트를 채워보세요.';
  if (totalWalks > 0) {
    if (totalWalks >= goal.weeklyWalks) {
      summarySentence = `주간 목표 ${goal.weeklyWalks}회를 100% 달성했어요! 총 ${totalMinutes}분 동안 행복한 발걸음을 남겼습니다.`;
    } else {
      const remaining = goal.weeklyWalks - totalWalks;
      summarySentence = `지금까지 ${totalWalks}회(${totalMinutes}분) 걸었어요. 주간 목표까지 ${remaining}회 남았습니다.`;
    }
  }

  return {
    weekOffset,
    rangeLabel,
    totalWalks,
    totalMinutes,
    avgMinutes,
    totalDistanceKm,
    goalCompletionPct,
    topRoute,
    topRouteCount,
    dailyBars,
    summarySentence,
  };
}

function formatHourLabel(hour: number): string {
  if (hour === 0) return '자정 무렵 (오전 12시경)';
  if (hour < 12) return `오전 ${hour}시경`;
  if (hour === 12) return '낮 12시경';
  return `오후 ${hour - 12}시경`;
}

export function detectPreferredWalkTime(logs: WalkLog[]): PreferredWalkTimeAnalysis {
  const timedLogs = logs.filter((l) => Boolean(l.walkTime && /^\d{2}:\d{2}$/.test(l.walkTime)));
  if (timedLogs.length === 0) {
    return {
      hasEnoughData: false,
      sampleCount: 0,
      recommendedTime: '08:30',
      timeWindowLabel: '오전 8시경',
      frequencyCount: 0,
      summaryText: '산책 시작 시각이 담긴 일지가 쌓이면 주로 산책하는 시간대를 자동으로 분석해 드려요.',
    };
  }

  // Bucket by hour (0..23)
  const buckets = new Map<number, number[]>();
  for (const log of timedLogs) {
    const [hStr, mStr] = (log.walkTime as string).split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (!Number.isFinite(h) || !Number.isFinite(m)) continue;
    const list = buckets.get(h) ?? [];
    list.push(h * 60 + m);
    buckets.set(h, list);
  }

  let bestHour = 8;
  let bestMinutesList: number[] = [];
  for (const [hour, minutesList] of buckets.entries()) {
    if (minutesList.length > bestMinutesList.length) {
      bestHour = hour;
      bestMinutesList = minutesList;
    }
  }

  const avgTotalMin =
    bestMinutesList.length > 0
      ? Math.round(bestMinutesList.reduce((a, b) => a + b, 0) / bestMinutesList.length)
      : 8 * 60 + 30;
  const recHour = String(Math.floor(avgTotalMin / 60) % 24).padStart(2, '0');
  const recMin = String(avgTotalMin % 60).padStart(2, '0');
  const recommendedTime = `${recHour}:${recMin}`;
  const timeWindowLabel = formatHourLabel(bestHour);

  return {
    hasEnoughData: true,
    sampleCount: timedLogs.length,
    recommendedTime,
    timeWindowLabel,
    frequencyCount: bestMinutesList.length,
    summaryText: `최근 산책 기록 ${timedLogs.length}건 중 ${bestMinutesList.length}회를 ${timeWindowLabel}(평균 ${recommendedTime})에 다녀오셨어요.`,
  };
}
