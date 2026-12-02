import {Award, Clock, Flame, Footprints, Route, Sparkles, Trophy} from 'lucide-react';
import {DogProfile, WalkLog} from '../types';
import {buildWeeklyLeaderboard} from '../utils/walkRanking';
import {WeeklyRankingCard} from './WeeklyRankingCard';

interface LeagueTabProps {
  logs: WalkLog[];
  dogs: DogProfile[];
  streakDays: number;
  nickname: string;
  onUpdateNickname: (next: string) => void;
}

function getLeagueTier(score: number): {
  name: string;
  subtitle: string;
  bg: string;
  border: string;
  text: string;
  nextTierName: string | null;
  nextTierScore: number;
} {
  if (score >= 900) {
    return {
      name: '다이아몬드 포우 리그',
      subtitle: '우리 동네 최상위 산책 파트너예요!',
      bg: 'bg-[#EEF5FB]',
      border: 'border-[#C7DDF0]',
      text: 'text-[#2D5E88]',
      nextTierName: null,
      nextTierScore: 900,
    };
  }
  if (score >= 600) {
    return {
      name: '골드 포우 리그',
      subtitle: '꾸준한 산책으로 상위권을 달리고 있어요.',
      bg: 'bg-[#FEF7E4]',
      border: 'border-[#EED8A1]',
      text: 'text-[#8C5B12]',
      nextTierName: '다이아몬드 포우',
      nextTierScore: 900,
    };
  }
  if (score >= 300) {
    return {
      name: '실버 포우 리그',
      subtitle: '좋은 리듬으로 산책 점수를 쌓고 있어요.',
      bg: 'bg-[#F3F5F7]',
      border: 'border-[#D9DFE6]',
      text: 'text-[#4B5563]',
      nextTierName: '골드 포우',
      nextTierScore: 600,
    };
  }
  return {
    name: '브론즈 포우 리그',
    subtitle: '이번 주 산책 일지를 기록해 승급해 보세요!',
    bg: 'bg-[#FFF3EB]',
    border: 'border-[#F2D5C2]',
    text: 'text-[#A45B37]',
    nextTierName: '실버 포우',
    nextTierScore: 300,
  };
}

export function LeagueTab({
  logs,
  dogs,
  streakDays,
  nickname,
  onUpdateNickname,
}: LeagueTabProps) {
  const {myBreakdown, myEntry} = buildWeeklyLeaderboard(
    logs,
    dogs,
    streakDays,
    nickname,
  );
  const tier = getLeagueTier(myBreakdown.totalScore);
  const tierProgressPct = tier.nextTierName
    ? Math.min(100, Math.round((myBreakdown.totalScore / tier.nextTierScore) * 100))
    : 100;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Rail: My League Tier + Scoring Guide */}
      <div className="lg:col-span-5 space-y-5">
        <section
          aria-label="내 산책 리그 등급"
          className={`rounded-3xl border p-5 sm:p-6 space-y-4 ${tier.bg} ${tier.border}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#EFE7DD] flex items-center justify-center text-[#E87A54] shrink-0">
                <Trophy size={24} aria-hidden="true" />
              </div>
              <div>
                <p className={`text-xs font-semibold ${tier.text}`}>이번 주 소속 리그</p>
                <h2 className="text-lg sm:text-xl font-bold text-[#2D2622] mt-0.5">
                  {tier.name}
                </h2>
              </div>
            </div>
            <span className="text-sm font-bold text-[#2D2622] bg-white/85 border border-[#EFE7DD] rounded-xl px-3 py-1.5 tabular-nums whitespace-nowrap">
              전체 {myEntry.rank}위
            </span>
          </div>

          <p className="text-sm text-[#4A4039] leading-relaxed">{tier.subtitle}</p>

          <div className="bg-white/85 rounded-2xl p-4 border border-[#EFE7DD] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#6B6058]">
                {tier.nextTierName ? `다음 승급 (${tier.nextTierName})` : '최고 리그 도달'}
              </span>
              <span className="font-bold text-[#2D2622] tabular-nums">
                {myBreakdown.totalScore} / {tier.nextTierScore}점
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#EFE7DD] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#E87A54] transition-all duration-300"
                style={{width: `${tierProgressPct}%`}}
              />
            </div>
          </div>
        </section>

        {/* How Walk Points Work */}
        <section
          aria-label="산책 점수 산정 기준"
          className="bg-white rounded-3xl border border-[#EFE7DD] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <Sparkles size={18} className="text-[#E87A54]" aria-hidden="true" />
            <h3 className="text-base font-bold text-[#2D2622]">산책 점수 획득 방법</h3>
          </div>

          <div className="space-y-2.5">
            <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#3A302A]">
                <Award size={15} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                산책 일지 1회 완료
              </span>
              <span className="text-xs sm:text-sm font-bold text-[#C85A32] tabular-nums">+50점</span>
            </div>
            <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#3A302A]">
                <Clock size={15} className="text-[#356F4B] shrink-0" aria-hidden="true" />
                산책 시간 1분당
              </span>
              <span className="text-xs sm:text-sm font-bold text-[#356F4B] tabular-nums">+2점</span>
            </div>
            <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#3A302A]">
                <Footprints size={15} className="text-[#2D5E88] shrink-0" aria-hidden="true" />
                산책 경로 거리 1km당
              </span>
              <span className="text-xs sm:text-sm font-bold text-[#2D5E88] tabular-nums">+20점</span>
            </div>
            <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#3A302A]">
                <Flame size={15} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                연속 산책 보너스 (일당)
              </span>
              <span className="text-xs sm:text-sm font-bold text-[#C85A32] tabular-nums">
                +10점 (최대 100)
              </span>
            </div>
          </div>

          <p className="text-xs text-[#7A6F67] leading-relaxed flex items-start gap-1.5">
            <Route size={14} className="text-[#E87A54] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              산책 일지에 경로와 거리(km)를 함께 기록하면 거리 점수가 추가되어 더 빠르게 상위 리그로 올라갈 수 있어요.
            </span>
          </p>
        </section>
      </div>

      {/* Right Column: Weekly Ranking Leaderboard */}
      <div className="lg:col-span-7">
        <WeeklyRankingCard
          logs={logs}
          dogs={dogs}
          streakDays={streakDays}
          nickname={nickname}
          onUpdateNickname={onUpdateNickname}
        />
      </div>
    </div>
  );
}
