import {
  Award,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Flame,
  MapPin,
  Plus,
  RotateCcw,
  Route,
  Trash2,
  Trophy,
  Undo2,
  X,
} from 'lucide-react';
import {FormEvent, MouseEvent, useState} from 'react';
import {
  DogProfile,
  MapSpot,
  PushNotificationSettings,
  RoutePoint,
  WalkFeedPost,
  WalkGoal,
  WalkLog,
} from '../types';
import {ChallengeBadge, evaluateBadges} from '../utils/badges';
import {
  PRESET_ROUTE_PATHS,
  buildSvgRoutePath,
  estimateRouteDistanceKm,
  getRoutePathForLog,
} from '../utils/routePath';
import {getTodayDateString} from '../utils/storage';
import {useBackHandler} from '../utils/backHistory';
import {getStreakInfo} from '../utils/streak';
import {BadgesCard} from './BadgesCard';
import {DogAvatar} from './DogAvatar';
import {LeagueTab} from './LeagueTab';
import {
  LiveWalkSavePayload,
  LiveWalkTrackerModal,
} from './LiveWalkTrackerModal';
import {PushReminderCard} from './PushReminderCard';
import {
  WalkCelebrationEffect,
  WalkCelebrationPayload,
} from './WalkCelebrationEffect';
import {WalkGoalCard} from './WalkGoalCard';
import {WalkRouteDetailModal} from './WalkRouteDetailModal';
import {WeeklyReportCard} from './WeeklyReportCard';
import {buildWalkShareData} from '../utils/walkShareCard';

export type LogSubTab = 'records' | 'league';

interface LogTabProps {
  dogs: DogProfile[];
  logs: WalkLog[];
  mapSpots: MapSpot[];
  walkGoal: WalkGoal;
  onUpdateWalkGoal: (goal: WalkGoal) => void;
  pushSettings: PushNotificationSettings;
  onUpdatePushSettings: (settings: PushNotificationSettings) => void;
  onTriggerTestNotification: (targetTime: string, timeWindowLabel: string) => void;
  debugStreakOffset: number;
  nickname: string;
  onUpdateNickname: (next: string) => void;
  subTab?: LogSubTab;
  onChangeSubTab?: (tab: LogSubTab) => void;
  onAddLog: (log: Omit<WalkLog, 'id' | 'createdAt'>) => void;
  onUpdateLog: (id: string, updates: Partial<WalkLog>) => void;
  onDeleteLog: (id: string) => void;
  onAddFeedPost: (post: Omit<WalkFeedPost, 'id' | 'createdAt' | 'likes' | 'likedByMe'>) => void;
  onNavigateToFeed: () => void;
  onIncrementDebugStreak: () => void;
  onResetDebugStreak: () => void;
}

const DURATION_PRESETS = [15, 30, 45, 60];
const QUICK_ROUTES = [
  {name: '햇살 공원 둘레길', km: 2.1},
  {name: '천변 나무데크 산책로', km: 2.6},
  {name: '동네 작은 숲길 코스', km: 1.4},
];

function getCurrentTimeString(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function LogTab({
  dogs,
  logs,
  mapSpots,
  walkGoal,
  onUpdateWalkGoal,
  pushSettings,
  onUpdatePushSettings,
  onTriggerTestNotification,
  debugStreakOffset,
  nickname,
  onUpdateNickname,
  subTab,
  onChangeSubTab,
  onAddLog,
  onUpdateLog,
  onDeleteLog,
  onAddFeedPost,
  onNavigateToFeed,
  onIncrementDebugStreak,
  onResetDebugStreak,
}: LogTabProps) {
  const [internalSubTab, setInternalSubTab] = useState<LogSubTab>('records');
  const activeSubTab = subTab ?? internalSubTab;
  const handleSelectSubTab = (next: LogSubTab) => {
    if (onChangeSubTab) {
      onChangeSubTab(next);
    } else {
      setInternalSubTab(next);
    }
  };
  const [showForm, setShowForm] = useState(false);
  const [date, setDate] = useState(getTodayDateString());
  const [walkTime, setWalkTime] = useState(getCurrentTimeString());
  const [durationMinutes, setDurationMinutes] = useState<string>('30');
  const [routeName, setRouteName] = useState('');
  const [routeDistanceKm, setRouteDistanceKm] = useState('');
  const [draftRoutePath, setDraftRoutePath] = useState<RoutePoint[]>([]);
  const [showRouteDrawer, setShowRouteDrawer] = useState(false);
  const [selectedDogIds, setSelectedDogIds] = useState<string[]>(() =>
    dogs.length > 0 ? [dogs[0].id] : [],
  );
  const [memo, setMemo] = useState('');
  const [formError, setFormError] = useState('');
  const [newlyUnlocked, setNewlyUnlocked] = useState<ChallengeBadge[]>([]);
  const [insightTab, setInsightTab] = useState<'report' | 'badges'>('report');
  const [selectedDetailLogId, setSelectedDetailLogId] = useState<string | null>(null);
  const [walkCelebration, setWalkCelebration] = useState<WalkCelebrationPayload | null>(null);
  const [liveTrackerOpen, setLiveTrackerOpen] = useState(false);

  useBackHandler(showForm, () => setShowForm(false), 'log-form');

  const selectedDetailLog = selectedDetailLogId
    ? logs.find((l) => l.id === selectedDetailLogId) ?? null
    : null;

  const streak = getStreakInfo(logs, debugStreakOffset);
  const badges = evaluateBadges(logs, streak.totalStreak);
  const savedTrails = mapSpots.filter((s) => s.category === 'trail');

  const toggleDogSelection = (dogId: string) => {
    setSelectedDogIds((prev) =>
      prev.includes(dogId) ? prev.filter((id) => id !== dogId) : [...prev, dogId],
    );
  };

  const openForm = () => {
    setDate(getTodayDateString());
    setWalkTime(getCurrentTimeString());
    setDurationMinutes('30');
    setRouteName('');
    setRouteDistanceKm('');
    setDraftRoutePath([]);
    setShowRouteDrawer(false);
    setSelectedDogIds(dogs.length > 0 ? [dogs[0].id] : []);
    setMemo('');
    setFormError('');
    setShowForm(true);
  };

  const handleMiniMapClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(92, Math.max(8, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.min(88, Math.max(12, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    setDraftRoutePath((prev) => {
      const next = [...prev, {x, y}];
      if (next.length >= 2 && !routeDistanceKm.trim()) {
        setRouteDistanceKm(String(estimateRouteDistanceKm(next)));
      }
      return next;
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsedMinutes = Number(durationMinutes);
    const parsedDistance = routeDistanceKm.trim()
      ? parseFloat(routeDistanceKm.replace(',', '.'))
      : undefined;

    if (!date) {
      setFormError('산책 날짜를 선택해주세요.');
      return;
    }
    if (!Number.isFinite(parsedMinutes) || parsedMinutes <= 0) {
      setFormError('산책 시간은 1분 이상으로 입력해주세요.');
      return;
    }
    if (
      parsedDistance !== undefined &&
      (!Number.isFinite(parsedDistance) || parsedDistance < 0 || parsedDistance > 100)
    ) {
      setFormError('산책 거리는 올바른 km 숫자로 입력해주세요.');
      return;
    }
    if (dogs.length > 0 && selectedDogIds.length === 0) {
      setFormError('함께 산책한 반려견을 1마리 이상 선택해주세요.');
      return;
    }

    const trimmedRoute = routeName.trim() || undefined;
    const resolvedRoutePath =
      draftRoutePath.length >= 2
        ? draftRoutePath
        : getRoutePathForLog({
            id: `draft-${Date.now()}`,
            date,
            routeName: trimmedRoute,
          });

    const newEntryPayload: Omit<WalkLog, 'id' | 'createdAt'> = {
      date,
      walkTime: walkTime || getCurrentTimeString(),
      durationMinutes: Math.round(parsedMinutes),
      dogIds: selectedDogIds,
      routeName: trimmedRoute,
      routeDistanceKm:
        parsedDistance !== undefined ? Math.round(parsedDistance * 10) / 10 : undefined,
      routePath: resolvedRoutePath,
      memo: memo.trim(),
    };

    const previewNextLogs: WalkLog[] = [
      {
        ...newEntryPayload,
        id: 'preview',
        createdAt: new Date().toISOString(),
      },
      ...logs,
    ];
    const nextStreak = getStreakInfo(previewNextLogs, debugStreakOffset);
    const nextBadges = evaluateBadges(previewNextLogs, nextStreak.totalStreak);
    const unlockedNow = nextBadges.filter((nb) => {
      const prev = badges.find((pb) => pb.id === nb.id);
      return nb.unlocked && !prev?.unlocked;
    });
    if (unlockedNow.length > 0) {
      setNewlyUnlocked(unlockedNow);
    }

    onAddLog(newEntryPayload);
    setShowForm(false);
    setWalkCelebration({
      id: Date.now(),
      durationMinutes: newEntryPayload.durationMinutes,
      routeName: newEntryPayload.routeName,
      streakDays: nextStreak.totalStreak,
      share: buildWalkShareData(newEntryPayload, dogs, nextStreak.totalStreak),
    });
  };

  const handleSaveLiveWalk = (payload: LiveWalkSavePayload) => {
    const previewNextLogs: WalkLog[] = [
      {
        ...payload,
        id: 'preview-live',
        createdAt: new Date().toISOString(),
      },
      ...logs,
    ];
    const nextStreak = getStreakInfo(previewNextLogs, debugStreakOffset);
    const nextBadges = evaluateBadges(previewNextLogs, nextStreak.totalStreak);
    const unlockedNow = nextBadges.filter((nb) => {
      const prev = badges.find((pb) => pb.id === nb.id);
      return nb.unlocked && !prev?.unlocked;
    });
    if (unlockedNow.length > 0) {
      setNewlyUnlocked(unlockedNow);
    }

    onAddLog(payload);
    setLiveTrackerOpen(false);
    setWalkCelebration({
      id: Date.now(),
      durationMinutes: payload.durationMinutes,
      routeName: payload.routeName,
      streakDays: nextStreak.totalStreak,
      share: buildWalkShareData(payload, dogs, nextStreak.totalStreak),
    });
  };

  const sortedLogs = [...logs].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.localeCompare(a.createdAt);
  });

  const totalMinutes = logs.reduce((sum, l) => sum + l.durationMinutes, 0);

  const getCelebrationContent = () => {
    if (streak.activeTier === 30) {
      return {
        bg: 'bg-gradient-to-br from-[#FFF1DF] via-[#FFE9D6] to-[#FDE2E4] border-[#F0BEA2]',
        headline: '최고예요! 30일 연속 산책 달성!',
        subtext:
          streak.totalStreak === 30
            ? '한 달 동안 하루도 빠짐없이 반려견과 발맞춰 걸었어요. 정말 존경스러워요!'
            : `${streak.totalStreak}일째 흔들리지 않는 산책 루틴을 이어가고 있어요.`,
        badgeLabel: '30일 연속 달성',
      };
    }
    if (streak.activeTier === 20) {
      return {
        bg: 'bg-gradient-to-br from-[#EAF6EE] via-[#F2F9E9] to-[#FFF4DF] border-[#BDDDC6]',
        headline: '정말 대단해요! 20일 연속 산책 달성!',
        subtext:
          streak.totalStreak === 20
            ? '20일 연속 산책 성공! 이제 반려견에게 산책은 가장 기다려지는 행복한 습관이에요.'
            : `${streak.totalStreak}일 연속 기록 중! 30일 목표까지 얼마 남지 않았어요.`,
        badgeLabel: '20일 연속 달성',
      };
    }
    if (streak.activeTier === 10) {
      return {
        bg: 'bg-gradient-to-br from-[#FFF4E4] via-[#FFF8EC] to-[#EEF6F0] border-[#F1D2AC]',
        headline: '대단해요! 10일 연속 산책 달성!',
        subtext:
          streak.totalStreak === 10
            ? '열흘 연속 산책을 해냈어요! 꾸준한 산책이 반려견의 건강과 행복을 지켜줍니다.'
            : `${streak.totalStreak}일 연속 산책 중이에요. 20일 연속 기록도 멋지게 채워봐요!`,
        badgeLabel: '10일 연속 달성',
      };
    }
    return null;
  };

  const celebration = getCelebrationContent();

  return (
    <div className="space-y-5">
      {/* Segmented Pill Sub-Tabs: [📅 나의 산책 기록] / [🏆 산책 리그] */}
      <div
        role="tablist"
        aria-label="산책일지 및 산책 리그 전환"
        className="grid grid-cols-2 p-1.5 bg-[#EFE7DD]/85 rounded-2xl border border-[#E6DACB]/60"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'records'}
          onClick={() => handleSelectSubTab('records')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center justify-center gap-1.5 ${
            activeSubTab === 'records'
              ? 'bg-white text-[#2D2622] shadow-sm'
              : 'text-[#6B6058] hover:text-[#2D2622]'
          }`}
        >
          <span aria-hidden="true">📅</span>
          <span>나의 산책 기록</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'league'}
          onClick={() => handleSelectSubTab('league')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center justify-center gap-1.5 ${
            activeSubTab === 'league'
              ? 'bg-white text-[#2D2622] shadow-sm'
              : 'text-[#6B6058] hover:text-[#2D2622]'
          }`}
        >
          <span aria-hidden="true">🏆</span>
          <span>산책 리그</span>
        </button>
      </div>

      {activeSubTab === 'league' ? (
        <LeagueTab
          logs={logs}
          dogs={dogs}
          streakDays={streak.totalStreak}
          nickname={nickname}
          onUpdateNickname={onUpdateNickname}
        />
      ) : (
        <div className="space-y-6">
          {/* Live GPS Walk Tracker Launch Banner */}
          <section
            aria-label="실시간 GPS 산책 시작"
            className="rounded-3xl border border-[#F0CFAF] bg-gradient-to-r from-[#FFF4EA] via-[#FFF9F3] to-[#EEF7F0] p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-semibold text-[#B9522F]">
            실시간 GPS 경로 · 주변 스팟 경유 안내
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-[#2D2622] tracking-tight">
            지금 바로 발자국을 기록하며 산책해 보세요
          </h2>
          <p className="text-xs sm:text-sm text-[#6B6058] leading-relaxed">
            이동 경로를 지도에 실시간으로 그리고, 산책 중 애견동반 카페·공원 경로도 바로 이어갈 수 있어요.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setLiveTrackerOpen(true)}
          className="min-h-[48px] px-6 py-3 rounded-2xl bg-[#E87A54] hover:bg-[#D96943] text-white text-sm sm:text-base font-bold shadow-sm transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2"
        >
          <span>🐾 산책 시작하기</span>
        </button>
      </section>

      {/* Special Celebration Banner when reaching 10, 20, 30 days */}
      {celebration && (
        <section
          role="status"
          aria-live="polite"
          className={`rounded-3xl border p-5 sm:p-6 ${celebration.bg} shadow-sm transition-all`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#EFE7DD] flex items-center justify-center text-[#E87A54] shrink-0">
                <Award size={26} aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#B9522F]">{celebration.badgeLabel}</p>
                <h2 className="text-lg sm:text-xl font-bold text-[#2D2622] mt-0.5 text-balance">
                  {celebration.headline}
                </h2>
                <p className="text-sm text-[#574D46] mt-1 leading-relaxed">{celebration.subtext}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center shrink-0 bg-white/80 rounded-2xl px-4 py-2.5 border border-[#EFE7DD]">
              <Flame size={18} className="text-[#E87A54]" aria-hidden="true" />
              <span className="text-lg font-bold text-[#2D2622] tabular-nums">
                {streak.totalStreak}일 연속
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Newly Unlocked Challenge Badge Banner */}
      {newlyUnlocked.length > 0 && (
        <section
          role="status"
          aria-live="polite"
          className="rounded-3xl border border-[#F0CFAF] bg-[#FFF8EE] p-5 flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-white border border-[#F0CFAF] text-[#E87A54] flex items-center justify-center shrink-0">
              <Trophy size={22} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#B9522F]">새로운 도전 과제 배지 획득!</p>
              <h2 className="text-base sm:text-lg font-bold text-[#2D2622] mt-0.5">
                {newlyUnlocked.map((b) => `'${b.title}'`).join(', ')} 배지를 획득했어요!
              </h2>
              <p className="text-xs sm:text-sm text-[#574D46] mt-1">
                {newlyUnlocked[0].description} 조건을 달성했습니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNewlyUnlocked([])}
            aria-label="배지 획득 알림 닫기"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#8E8279] hover:bg-white shrink-0"
          >
            <X size={16} />
          </button>
        </section>
      )}

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Streak + Walk Goal + Push Reminder */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white rounded-3xl border border-[#EFE7DD] p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#7A6F67]">연속 산책 일수</p>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-4xl font-bold text-[#2D2622] tabular-nums">
                    {streak.totalStreak}
                  </span>
                  <span className="text-base font-semibold text-[#7A6F67]">일째</span>
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#FFF3EB] text-[#E87A54] flex items-center justify-center shrink-0">
                <Flame size={24} aria-hidden="true" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#6B6058]">
                <span>다음 축하 배너 목표 ({streak.nextMilestone}일)</span>
                <span className="font-semibold tabular-nums">
                  {streak.totalStreak} / {streak.nextMilestone}일
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#F5EFE8] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#E87A54] transition-all duration-300"
                  style={{width: `${streak.progressPercent}%`}}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#8E8279] pt-1">
                <span>10일 · 20일 · 30일 달성 시 축하 배너 오픈</span>
                <span className="tabular-nums">총 {totalMinutes}분 산책</span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#F4ECE3] flex items-center justify-between gap-2">
              <span className="text-xs text-[#8E8279]">연속 일수 테스트</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onIncrementDebugStreak}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FBF8F4] border border-[#E6DACB] text-xs font-medium text-[#574D46] hover:bg-[#FFF3EB] hover:border-[#E87A54] transition-colors whitespace-nowrap"
                >
                  연속 +1
                </button>
                {debugStreakOffset > 0 && (
                  <button
                    type="button"
                    onClick={onResetDebugStreak}
                    title="테스트 일수 초기화"
                    className="min-h-[36px] px-2 py-1 rounded-lg bg-[#FBF8F4] border border-[#E6DACB] text-xs text-[#7A6F67] hover:text-[#2D2622] transition-colors flex items-center gap-1 whitespace-nowrap"
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    <span>초기화</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          <PushReminderCard
            logs={logs}
            settings={pushSettings}
            onUpdateSettings={onUpdatePushSettings}
            onTriggerTestNotification={onTriggerTestNotification}
          />

          <WalkGoalCard goal={walkGoal} logs={logs} onUpdateGoal={onUpdateWalkGoal} />
        </div>

        {/* Right Column: Segmented Insights (Weekly Report / Badges) + Daily Route History */}
        <div className="lg:col-span-7 space-y-5">
          <div
            role="tablist"
            aria-label="산책 분석 보기"
            className="grid grid-cols-2 p-1 bg-[#EFE7DD]/70 rounded-2xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={insightTab === 'report'}
              onClick={() => setInsightTab('report')}
              className={`min-h-[42px] px-2 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                insightTab === 'report'
                  ? 'bg-white text-[#2D2622] shadow-sm'
                  : 'text-[#6B6058] hover:text-[#2D2622]'
              }`}
            >
              주간 리포트
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={insightTab === 'badges'}
              onClick={() => setInsightTab('badges')}
              className={`min-h-[42px] px-2 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap tabular-nums ${
                insightTab === 'badges'
                  ? 'bg-white text-[#2D2622] shadow-sm'
                  : 'text-[#6B6058] hover:text-[#2D2622]'
              }`}
            >
              도전 배지 ({badges.filter((b) => b.unlocked).length}/{badges.length})
            </button>
          </div>

          {insightTab === 'report' && (
            <WeeklyReportCard logs={logs} dogs={dogs} walkGoal={walkGoal} />
          )}

          {insightTab === 'badges' && <BadgesCard badges={badges} />}

          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-[#2D2622]">일자별 산책 일지 · 경로</h2>
                <p className="text-xs text-[#7A6F67] tabular-nums">
                  총 {logs.length}회의 산책 일지와 경로가 저장되어 있어요
                </p>
              </div>
              <button
                type="button"
                onClick={showForm ? () => setShowForm(false) : openForm}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {showForm ? <X size={16} /> : <Plus size={16} />}
                <span>{showForm ? '닫기' : '일지 작성'}</span>
              </button>
            </div>

            {/* Walk Log Creation Form */}
            {showForm && (
              <form
                onSubmit={handleSubmit}
                className="bg-white rounded-3xl border border-[#EFE7DD] p-5 sm:p-6 space-y-4"
              >
                <h3 className="text-base font-bold text-[#2D2622]">오늘의 산책 · 경로 기록하기</h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label
                      htmlFor="walk-date"
                      className="block text-xs font-medium text-[#6B6058] mb-1.5"
                    >
                      날짜
                    </label>
                    <input
                      id="walk-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="walk-time"
                      className="block text-xs font-medium text-[#6B6058] mb-1.5"
                    >
                      산책 시작 시각
                    </label>
                    <input
                      id="walk-time"
                      type="time"
                      value={walkTime}
                      onChange={(e) => setWalkTime(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] tabular-nums focus:outline-none focus:border-[#E87A54]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="walk-duration"
                      className="block text-xs font-medium text-[#6B6058] mb-1.5"
                    >
                      산책 시간 (분)
                    </label>
                    <input
                      id="walk-duration"
                      type="number"
                      min={1}
                      max={600}
                      inputMode="numeric"
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] tabular-nums focus:outline-none focus:border-[#E87A54]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {DURATION_PRESETS.map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setDurationMinutes(String(min))}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors tabular-nums ${
                        Number(durationMinutes) === min
                          ? 'bg-[#2D2622] text-white'
                          : 'bg-[#FBF8F4] text-[#574D46] border border-[#EFE7DD] hover:bg-[#FFF3EB]'
                      }`}
                    >
                      {min}분
                    </button>
                  ))}
                </div>

                {/* Daily Walk Route Input & Quick Picks */}
                <div className="bg-[#FBF8F4] rounded-2xl border border-[#EFE7DD] p-4 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#574D46]">
                    <Route size={14} className="text-[#E87A54]" aria-hidden="true" />
                    <span>산책 경로 저장</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="walk-route-name"
                        className="block text-[11px] font-medium text-[#7A6F67] mb-1"
                      >
                        경로 이름
                      </label>
                      <input
                        id="walk-route-name"
                        type="text"
                        placeholder="예: 양재천 벚꽃길 ~ 공원 입구"
                        value={routeName}
                        onChange={(e) => setRouteName(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="walk-route-km"
                        className="block text-[11px] font-medium text-[#7A6F67] mb-1"
                      >
                        거리 (km, 선택)
                      </label>
                      <input
                        id="walk-route-km"
                        type="number"
                        step="0.1"
                        min="0"
                        max="50"
                        inputMode="decimal"
                        placeholder="예: 2.3"
                        value={routeDistanceKm}
                        onChange={(e) => setRouteDistanceKm(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#E5D9CB] text-sm text-[#2D2622] tabular-nums focus:outline-none focus:border-[#E87A54]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {savedTrails.map((trail) => (
                      <button
                        key={trail.id}
                        type="button"
                        onClick={() => {
                          setRouteName(trail.name);
                          setDraftRoutePath(
                            getRoutePathForLog({
                              id: trail.id,
                              date,
                              routeName: trail.name,
                            }),
                          );
                        }}
                        className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white border border-[#E5D9CB] text-xs font-medium text-[#574D46] hover:border-[#E87A54]"
                      >
                        + {trail.name}
                      </button>
                    ))}
                    {QUICK_ROUTES.map((qr) => (
                      <button
                        key={qr.name}
                        type="button"
                        onClick={() => {
                          setRouteName(qr.name);
                          setRouteDistanceKm(String(qr.km));
                          setDraftRoutePath(PRESET_ROUTE_PATHS[qr.name] ?? []);
                        }}
                        className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white border border-[#E5D9CB] text-xs font-medium text-[#574D46] hover:border-[#E87A54]"
                      >
                        {qr.name} ({qr.km}km)
                      </button>
                    ))}
                  </div>

                  {/* Interactive Mini Route Drawer */}
                  <div className="pt-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowRouteDrawer((prev) => !prev)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-[#E5D9CB] text-xs font-semibold text-[#C85A32] hover:border-[#E87A54] transition-colors flex items-center gap-1.5"
                      >
                        <MapPin size={13} aria-hidden="true" />
                        <span>
                          {showRouteDrawer
                            ? '경로 지도 접기'
                            : draftRoutePath.length >= 2
                              ? `지도 경로 수정 (${draftRoutePath.length}개 지점)`
                              : '지도에 이동 경로 직접 찍기'}
                        </span>
                      </button>

                      {draftRoutePath.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDraftRoutePath((prev) => prev.slice(0, -1))}
                            className="min-h-[32px] px-2 py-1 rounded-lg bg-white border border-[#EFE7DD] text-[11px] font-medium text-[#574D46] hover:text-[#2D2622] flex items-center gap-1"
                          >
                            <Undo2 size={11} aria-hidden="true" />
                            <span>되돌리기</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDraftRoutePath([])}
                            className="min-h-[32px] px-2 py-1 rounded-lg bg-white border border-[#EFE7DD] text-[11px] font-medium text-[#8E8279] hover:text-[#C04224]"
                          >
                            지우기
                          </button>
                        </div>
                      )}
                    </div>

                    {showRouteDrawer && (
                      <div className="space-y-1.5">
                        <div
                          onClick={handleMiniMapClick}
                          className="relative h-44 rounded-2xl border border-[#E5D9CB] overflow-hidden cursor-crosshair bg-[#F4EFE6]"
                        >
                          <svg
                            viewBox="0 0 800 380"
                            className="w-full h-full block"
                            aria-hidden="true"
                            preserveAspectRatio="xMidYMid slice"
                          >
                            <rect width="800" height="380" fill="#F4EFE6" />
                            <path d="M40,40 Q180,20 260,110 T310,270 Q170,310 50,230 Z" fill="#E3EFE4" />
                            <path d="M520,30 Q690,10 760,130 T670,330 Q530,310 490,190 Z" fill="#E8F1EB" />
                            <path
                              d="M-20,295 C140,250 240,330 410,275 C560,225 680,270 820,200"
                              fill="none"
                              stroke="#D5E7F5"
                              strokeWidth="28"
                              strokeLinecap="round"
                            />
                            <path
                              d="M80,105 L320,150 L520,110 L710,155"
                              fill="none"
                              stroke="#FFFFFF"
                              strokeWidth="12"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M230,20 L290,350"
                              fill="none"
                              stroke="#FFFFFF"
                              strokeWidth="10"
                              strokeLinecap="round"
                            />
                            <path
                              d="M490,30 L450,360"
                              fill="none"
                              stroke="#FFFFFF"
                              strokeWidth="10"
                              strokeLinecap="round"
                            />
                            {draftRoutePath.length >= 2 && (
                              <path
                                d={buildSvgRoutePath(draftRoutePath, 800, 380)}
                                fill="none"
                                stroke="#E87A54"
                                strokeWidth="6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            )}
                            {draftRoutePath.map((pt, idx) => (
                              <circle
                                key={`${pt.x}-${pt.y}-${idx}`}
                                cx={(pt.x / 100) * 800}
                                cy={(pt.y / 100) * 380}
                                r={idx === 0 || idx === draftRoutePath.length - 1 ? 10 : 6}
                                fill={idx === 0 ? '#356F4B' : '#E87A54'}
                                stroke="#FFFFFF"
                                strokeWidth="3"
                              />
                            ))}
                          </svg>
                          <div className="absolute top-2 left-2 bg-white/90 px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#574D46] pointer-events-none">
                            지도를 차례로 클릭해 걸은 경로를 그려보세요 ({draftRoutePath.length}점)
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Companion Dogs Multi-Select */}
                <div>
                  <p className="text-xs font-medium text-[#6B6058] mb-2">함께한 반려견</p>
                  {dogs.length === 0 ? (
                    <p className="text-xs text-[#8E8279] bg-[#FBF8F4] rounded-xl p-3">
                      등록된 반려견이 없어 기본 기록으로 저장됩니다.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {dogs.map((dog) => {
                        const checked = selectedDogIds.includes(dog.id);
                        return (
                          <button
                            key={dog.id}
                            type="button"
                            onClick={() => toggleDogSelection(dog.id)}
                            className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors ${
                              checked
                                ? 'bg-[#FFF3EB] border-[#E87A54] text-[#B9522F]'
                                : 'bg-[#FBF8F4] border-[#EFE7DD] text-[#574D46]'
                            }`}
                          >
                            <DogAvatar
                              name={dog.name}
                              size={dog.size}
                              breed={dog.breed}
                              character={dog.character}
                              avatarMode={dog.avatarMode}
                              photoUrl={dog.photoUrl}
                              dimension="sm"
                            />
                            <span>{dog.name}</span>
                            {checked && <Check size={14} aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="walk-memo" className="block text-xs font-medium text-[#6B6058] mb-1.5">
                    메모
                  </label>
                  <textarea
                    id="walk-memo"
                    rows={3}
                    placeholder="오늘 산책 코스나 아이 컨디션을 간단히 남겨보세요."
                    value={memo}
                    onChange={(e) => setMemo(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] placeholder:text-[#A3968B] focus:outline-none focus:border-[#E87A54] resize-none"
                  />
                </div>

                {formError && <p className="text-xs font-medium text-[#C04224]">{formError}</p>}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FBF8F4] text-sm font-medium text-[#574D46] hover:bg-[#F1EAE1] transition-colors"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    data-sound="none"
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors"
                  >
                    일지 저장하기
                  </button>
                </div>
              </form>
            )}

            {/* Log List with Route Badges */}
            {sortedLogs.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#EFE7DD] p-8 text-center space-y-3">
                <p className="text-base font-semibold text-[#2D2622]">아직 작성된 산책 일지가 없어요</p>
                <p className="text-sm text-[#7A6F67]">
                  오늘 반려견과 함께한 산책 경로와 시간을 기록해 보세요.
                </p>
                <button
                  type="button"
                  onClick={openForm}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors inline-flex items-center gap-1.5"
                >
                  <Plus size={16} />
                  <span>첫 일지 작성하기</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {sortedLogs.map((log) => {
                  const walkDogs = dogs.filter((d) => log.dogIds.includes(d.id));
                  const dogNames =
                    walkDogs.length > 0 ? walkDogs.map((d) => d.name).join(', ') : '반려견 산책';
                  return (
                    <article
                      key={log.id}
                      onClick={() => setSelectedDetailLogId(log.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedDetailLogId(log.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label={`${log.date} ${log.routeName || '산책'} 상세 경로 보기`}
                      className="bg-white rounded-3xl border border-[#EFE7DD] hover:border-[#E87A54] transition-colors p-4 sm:p-5 flex items-start justify-between gap-4 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A54]"
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <div className="w-11 h-11 rounded-2xl bg-[#FFF6EE] text-[#E87A54] flex items-center justify-center shrink-0 mt-0.5">
                          <Calendar size={20} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#7A6F67] tabular-nums">
                            <span className="font-semibold text-[#2D2622]">{log.date}</span>
                            {log.walkTime && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{log.walkTime}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock size={12} aria-hidden="true" />
                              {log.durationMinutes}분
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#B9522F] font-medium">{dogNames}</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {log.routeName && (
                              <div className="flex items-center gap-1.5 text-xs font-medium text-[#356F4B] bg-[#F1F7F3] border border-[#DAE9DF] rounded-xl px-2.5 py-1 w-fit max-w-full">
                                <Route size={13} className="shrink-0" aria-hidden="true" />
                                <span className="truncate">{log.routeName}</span>
                                {log.routeDistanceKm !== undefined && (
                                  <span className="tabular-nums text-[#2E6A47] shrink-0">
                                    ·{' '}
                                    {log.routeDistanceKm < 1
                                      ? `${Math.round(log.routeDistanceKm * 1000)}m`
                                      : `${log.routeDistanceKm.toFixed(2)}km`}
                                  </span>
                                )}
                              </div>
                            )}
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C85A32] group-hover:translate-x-0.5 transition-transform">
                              <MapPin size={12} aria-hidden="true" />
                              <span>
                                {log.pathCoords && log.pathCoords.length > 0
                                  ? '실제 GPS 경로 보기'
                                  : '지도 경로 보기'}
                              </span>
                              <ChevronRight size={12} aria-hidden="true" />
                            </span>
                            {log.photoUrl && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#356F4B] bg-[#EEF6F0] rounded-lg px-2 py-0.5">
                                <Camera size={11} aria-hidden="true" />
                                <span>사진 1장</span>
                              </span>
                            )}
                          </div>

                          <p className="text-sm text-[#3A302A] leading-relaxed break-words">
                            {log.memo || '메모 없이 깔끔하게 산책을 완료했어요.'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteLog(log.id);
                        }}
                        aria-label={`${log.date} 산책 일지 삭제`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9E9086] hover:text-[#C04224] hover:bg-[#FFF0EB] transition-colors shrink-0"
                      >
                        <Trash2 size={17} aria-hidden="true" />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
        </div>
      )}

      {/* Route Map Detail Modal */}
      <WalkRouteDetailModal
        log={selectedDetailLog}
        logs={logs}
        dogs={dogs}
        badges={badges}
        streakDays={streak.totalStreak}
        nickname={nickname}
        onClose={() => setSelectedDetailLogId(null)}
        onUpdateLog={onUpdateLog}
        onAddFeedPost={onAddFeedPost}
        onNavigateToFeed={onNavigateToFeed}
      />

      {/* Warm Pastel Celebration & Heart-Burst Effect on New Log Save */}
      <WalkCelebrationEffect
        celebration={walkCelebration}
        onDismiss={() => setWalkCelebration(null)}
      />

      {/* Full-Screen Live GPS Walk Tracker & Nearby Spot Detour Map */}
      <LiveWalkTrackerModal
        isOpen={liveTrackerOpen}
        dogs={dogs}
        onClose={() => setLiveTrackerOpen(false)}
        onSaveWalk={handleSaveLiveWalk}
      />
    </div>
  );
}
