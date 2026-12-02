import {WalkLog} from '../types';
import {formatLocalDate} from './storage';

export interface StreakInfo {
  baseStreak: number;
  totalStreak: number;
  milestoneHit: 10 | 20 | 30 | null;
  activeTier: 10 | 20 | 30 | null;
  nextMilestone: number;
  progressPercent: number;
}

export function calculateBaseStreak(logs: WalkLog[]): number {
  if (logs.length === 0) return 0;

  const uniqueDates = new Set(logs.map((log) => log.date));
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayStr = formatLocalDate(today);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayStr = formatLocalDate(yesterday);

  // Streak counts consecutive days ending today or yesterday
  const cursor = new Date(today);
  if (uniqueDates.has(todayStr)) {
    // Start counting from today backwards
  } else if (uniqueDates.has(yesterdayStr)) {
    cursor.setDate(today.getDate() - 1);
  } else {
    return 0;
  }

  let streak = 0;
  while (uniqueDates.has(formatLocalDate(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getStreakInfo(logs: WalkLog[], debugOffset: number): StreakInfo {
  const baseStreak = calculateBaseStreak(logs);
  const totalStreak = Math.max(0, baseStreak + debugOffset);

  const milestoneHit: 10 | 20 | 30 | null =
    totalStreak === 30 ? 30 : totalStreak === 20 ? 20 : totalStreak === 10 ? 10 : null;

  const activeTier: 10 | 20 | 30 | null =
    totalStreak >= 30 ? 30 : totalStreak >= 20 ? 20 : totalStreak >= 10 ? 10 : null;

  let nextMilestone = 10;
  if (totalStreak >= 30) {
    nextMilestone = Math.ceil((totalStreak + 1) / 10) * 10;
  } else if (totalStreak >= 20) {
    nextMilestone = 30;
  } else if (totalStreak >= 10) {
    nextMilestone = 20;
  }

  const prevFloor = nextMilestone - 10;
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round(((totalStreak - prevFloor) / 10) * 100)),
  );

  return {
    baseStreak,
    totalStreak,
    milestoneHit,
    activeTier,
    nextMilestone,
    progressPercent,
  };
}
