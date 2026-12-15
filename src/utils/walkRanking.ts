import {DogAvatarMode, DogCharacterConfig, DogProfile, DogSize, WalkLog} from '../types';
import {formatLocalDate} from './storage';

export interface ScoreBreakdown {
  walkCount: number;
  totalMinutes: number;
  totalDistanceKm: number;
  streakDays: number;
  walkPoints: number;
  minutePoints: number;
  distancePoints: number;
  streakPoints: number;
  totalScore: number;
}

export interface WeeklyRankEntry {
  id: string;
  rank: number;
  nickname: string;
  dogLabel: string;
  avatarUrl?: string;
  dogBreed?: string;
  dogSize?: DogSize;
  dogCharacter?: DogCharacterConfig;
  dogAvatarMode?: DogAvatarMode;
  walkCount: number;
  totalMinutes: number;
  totalDistanceKm: number;
  score: number;
  isMe: boolean;
  /** 실제 사용자가 아닌 예시 이웃 */
  isSample?: boolean;
}

function getCurrentWeekBounds(): {start: string; end: string} {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return {
    start: formatLocalDate(monday),
    end: formatLocalDate(sunday),
  };
}

export function computeWeeklyScore(logs: WalkLog[], streakDays: number): ScoreBreakdown {
  const {start, end} = getCurrentWeekBounds();
  const weekLogs = logs.filter((l) => l.date >= start && l.date <= end);

  const walkCount = weekLogs.length;
  const totalMinutes = weekLogs.reduce((sum, l) => sum + l.durationMinutes, 0);
  const totalDistanceKm =
    Math.round(weekLogs.reduce((sum, l) => sum + (l.routeDistanceKm ?? 0), 0) * 10) / 10;

  const walkPoints = walkCount * 50;
  const minutePoints = totalMinutes * 2;
  const distancePoints = Math.round(totalDistanceKm * 20);
  const streakPoints = Math.min(100, Math.max(0, streakDays) * 10);

  return {
    walkCount,
    totalMinutes,
    totalDistanceKm,
    streakDays,
    walkPoints,
    minutePoints,
    distancePoints,
    streakPoints,
    totalScore: walkPoints + minutePoints + distancePoints + streakPoints,
  };
}

const NEIGHBOR_PEERS: Omit<WeeklyRankEntry, 'rank' | 'isMe'>[] = [
  {
    id: 'peer-1',
    nickname: '코기아빠',
    dogLabel: '밤비 · 웰시코기',
    avatarUrl: '/src/assets/images/feed_walk_corgi_1795806701726.jpg',
    walkCount: 6,
    totalMinutes: 235,
    totalDistanceKm: 13.4,
    score: 6 * 50 + 235 * 2 + Math.round(13.4 * 20) + 60, // 1098 -> let's calibrate nicely
  },
  {
    id: 'peer-2',
    nickname: '두부언니',
    dogLabel: '두부 · 말티즈',
    avatarUrl: '/src/assets/images/feed_walk_maltese_1795806702417.jpg',
    walkCount: 5,
    totalMinutes: 170,
    totalDistanceKm: 9.2,
    score: 5 * 50 + 170 * 2 + Math.round(9.2 * 20) + 50, // 824
  },
  {
    id: 'peer-3',
    nickname: '시바친구',
    dogLabel: '하루 · 시바견',
    avatarUrl: '/src/assets/images/feed_walk_shiba_1795806702256.jpg',
    walkCount: 4,
    totalMinutes: 140,
    totalDistanceKm: 7.5,
    score: 4 * 50 + 140 * 2 + Math.round(7.5 * 20) + 40, // 670
  },
  {
    id: 'peer-4',
    nickname: '초코맘',
    dogLabel: '초코 · 푸들',
    avatarUrl: '/src/assets/images/dog_maltese_pastel_1795804531957.jpg',
    walkCount: 3,
    totalMinutes: 95,
    totalDistanceKm: 4.8,
    score: 3 * 50 + 95 * 2 + Math.round(4.8 * 20) + 30, // 466
  },
  {
    id: 'peer-5',
    nickname: '망고형아',
    dogLabel: '망고 · 골든리트리버',
    avatarUrl: '/src/assets/images/dog_retriever_pastel_1795804533048.jpg',
    walkCount: 2,
    totalMinutes: 75,
    totalDistanceKm: 4.2,
    score: 2 * 50 + 75 * 2 + Math.round(4.2 * 20) + 20, // 354
  },
];

export function buildWeeklyLeaderboard(
  logs: WalkLog[],
  dogs: DogProfile[],
  streakDays: number,
  myNickname: string,
): {
  myBreakdown: ScoreBreakdown;
  entries: WeeklyRankEntry[];
  myEntry: WeeklyRankEntry;
  pointsToNextRank: number;
  nextTargetNickname: string | null;
} {
  const myBreakdown = computeWeeklyScore(logs, streakDays);

  const dogLabel =
    dogs.length > 0
      ? dogs.length === 1
        ? `${dogs[0].name} · ${dogs[0].breed}`
        : `${dogs[0].name} 외 ${dogs.length - 1}마리`
      : '반려견 산책 메이트';

  const rawEntries: Omit<WeeklyRankEntry, 'rank'>[] = [
    ...NEIGHBOR_PEERS.map((p) => ({...p, isMe: false, isSample: true})),
    {
      id: 'me',
      nickname: myNickname.trim() || '우리집 견주',
      dogLabel,
      avatarUrl: dogs[0]?.photoUrl,
      dogBreed: dogs[0]?.breed,
      dogSize: dogs[0]?.size,
      dogCharacter: dogs[0]?.character,
      dogAvatarMode: dogs[0]?.avatarMode,
      walkCount: myBreakdown.walkCount,
      totalMinutes: myBreakdown.totalMinutes,
      totalDistanceKm: myBreakdown.totalDistanceKm,
      score: myBreakdown.totalScore,
      isMe: true,
    },
  ];

  rawEntries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.isMe ? -1 : 1;
  });

  const entries: WeeklyRankEntry[] = rawEntries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));

  const myIndex = entries.findIndex((e) => e.isMe);
  const myEntry = entries[myIndex];
  const aboveEntry = myIndex > 0 ? entries[myIndex - 1] : null;
  const pointsToNextRank = aboveEntry ? Math.max(1, aboveEntry.score - myEntry.score + 1) : 0;

  return {
    myBreakdown,
    entries,
    myEntry,
    pointsToNextRank,
    nextTargetNickname: aboveEntry ? aboveEntry.nickname : null,
  };
}
