import {Check, Crown, Medal, Pencil, TrendingUp, X} from 'lucide-react';
import {FormEvent, useState} from 'react';
import {DogProfile, WalkLog} from '../types';
import {buildWeeklyLeaderboard} from '../utils/walkRanking';
import {DogAvatar} from './DogAvatar';
import SampleBadge from './SampleBadge';

interface WeeklyRankingCardProps {
  logs: WalkLog[];
  dogs: DogProfile[];
  streakDays: number;
  nickname: string;
  onUpdateNickname: (next: string) => void;
}

function RankBadge({rank}: {rank: number}) {
  if (rank === 1) {
    return (
      <div className="w-9 h-9 rounded-xl bg-[#FEF3C7] text-[#9A630A] flex items-center justify-center font-bold text-sm shrink-0">
        <Crown size={18} aria-label="1위" />
      </div>
    );
  }
  if (rank === 2) {
    return (
      <div className="w-9 h-9 rounded-xl bg-[#EDF0F4] text-[#4B5563] flex items-center justify-center font-bold text-sm shrink-0">
        <Medal size={17} aria-label="2위" />
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div className="w-9 h-9 rounded-xl bg-[#F9EAE0] text-[#9A5028] flex items-center justify-center font-bold text-sm shrink-0">
        <Medal size={17} aria-label="3위" />
      </div>
    );
  }
  return (
    <div className="w-9 h-9 rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-[#6B6058] flex items-center justify-center font-bold text-sm tabular-nums shrink-0">
      {rank}
    </div>
  );
}

export function WeeklyRankingCard({
  logs,
  dogs,
  streakDays,
  nickname,
  onUpdateNickname,
}: WeeklyRankingCardProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(nickname);

  const {myBreakdown, entries, myEntry, pointsToNextRank, nextTargetNickname} =
    buildWeeklyLeaderboard(logs, dogs, streakDays, nickname);

  const handleSaveName = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim();
    if (cleaned) {
      onUpdateNickname(cleaned);
    }
    setEditingName(false);
  };

  return (
    <section
      aria-label="주간 산책 랭킹"
      className="bg-white rounded-3xl border border-[#EFE7DD] p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FEF7E4] text-[#9A630A] flex items-center justify-center shrink-0">
            <Crown size={21} aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#2D2622]">우리 동네 주간 산책 랭킹</h3>
            <p className="text-xs text-[#7A6F67]">
              이번 주 산책 점수로 이웃 보호자들과 즐겁게 경쟁해요
            </p>
          </div>
        </div>

        {!editingName ? (
          <button
            type="button"
            onClick={() => {
              setDraftName(nickname);
              setEditingName(true);
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-xs font-medium text-[#574D46] hover:border-[#E87A54] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Pencil size={13} aria-hidden="true" />
            <span>닉네임: {nickname}</span>
          </button>
        ) : (
          <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={14}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              aria-label="내 닉네임 입력"
              className="w-32 min-h-[38px] px-2.5 py-1 rounded-xl bg-[#FBF8F4] border border-[#E87A54] text-xs font-semibold text-[#2D2622] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="닉네임 저장"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#E87A54] text-white"
            >
              <Check size={14} />
            </button>
            <button
              type="button"
              onClick={() => setEditingName(false)}
              aria-label="닉네임 수정 취소"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#FBF8F4] text-[#6B6058]"
            >
              <X size={14} />
            </button>
          </form>
        )}
      </div>

      {/* My Weekly Score & Breakdown */}
      <div className="rounded-2xl bg-[#FFF6EE] border border-[#F3DEC9] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#A45B37]">내 이번 주 성적</p>
            <div className="mt-0.5 flex items-baseline gap-2.5">
              <span className="text-2xl font-bold text-[#2D2622] tabular-nums">
                현재 {myEntry.rank}위
              </span>
              <span className="text-lg font-bold text-[#C85A32] tabular-nums">
                {myBreakdown.totalScore.toLocaleString()}점
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8C5B3F] bg-white/85 border border-[#F2DFCD] rounded-xl px-3 py-2 tabular-nums">
            <TrendingUp size={14} className="text-[#E87A54] shrink-0" aria-hidden="true" />
            {nextTargetNickname ? (
              <span>
                {nextTargetNickname}님 추월까지 +{pointsToNextRank}점
              </span>
            ) : (
              <span>현재 주간 1위 달성 중!</span>
            )}
          </div>
        </div>

        {/* Score Formula Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="bg-white/85 rounded-xl px-3 py-2 border border-[#F2DFCD]">
            <p className="text-[11px] text-[#8C5B3F]">횟수 ({myBreakdown.walkCount}회×50)</p>
            <p className="text-sm font-bold text-[#2D2622] tabular-nums">
              +{myBreakdown.walkPoints}점
            </p>
          </div>
          <div className="bg-white/85 rounded-xl px-3 py-2 border border-[#F2DFCD]">
            <p className="text-[11px] text-[#8C5B3F]">시간 ({myBreakdown.totalMinutes}분×2)</p>
            <p className="text-sm font-bold text-[#2D2622] tabular-nums">
              +{myBreakdown.minutePoints}점
            </p>
          </div>
          <div className="bg-white/85 rounded-xl px-3 py-2 border border-[#F2DFCD]">
            <p className="text-[11px] text-[#8C5B3F]">
              거리 ({myBreakdown.totalDistanceKm.toFixed(1)}km×20)
            </p>
            <p className="text-sm font-bold text-[#2D2622] tabular-nums">
              +{myBreakdown.distancePoints}점
            </p>
          </div>
          <div className="bg-white/85 rounded-xl px-3 py-2 border border-[#F2DFCD]">
            <p className="text-[11px] text-[#8C5B3F]">연속 ({myBreakdown.streakDays}일×10)</p>
            <p className="text-sm font-bold text-[#2D2622] tabular-nums">
              +{myBreakdown.streakPoints}점
            </p>
          </div>
        </div>
      </div>

      {/* Leaderboard List */}
      {entries.some((e) => e.isSample) && (
        <p className="text-[11px] text-[#7A6F67] px-1">
          이웃 순위는 예시예요. 실제 이웃 랭킹은 곧 열릴 예정이에요!
        </p>
      )}
      <div className="space-y-2.5">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
              entry.isMe
                ? 'bg-[#FFF9F4] border-[#E87A54]'
                : 'bg-[#FBF8F4] border-[#EFE7DD]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <RankBadge rank={entry.rank} />
              <DogAvatar
                name={entry.nickname}
                size={entry.dogSize}
                breed={entry.dogBreed}
                character={entry.dogCharacter}
                avatarMode={entry.dogAvatarMode}
                photoUrl={entry.avatarUrl}
                dimension="sm"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-[#2D2622] truncate">
                    {entry.nickname}
                  </span>
                  {entry.isMe && (
                    <span className="text-[11px] font-semibold text-[#C85A32] whitespace-nowrap">
                      · 나
                    </span>
                  )}
                  {entry.isSample && <SampleBadge />}
                </div>
                <p className="text-xs text-[#7A6F67] truncate tabular-nums">
                  {entry.dogLabel} · {entry.walkCount}회 · {entry.totalMinutes}분 ·{' '}
                  {entry.totalDistanceKm.toFixed(1)}km
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-base font-bold text-[#2D2622] tabular-nums">
                {entry.score.toLocaleString()}
              </span>
              <span className="text-xs text-[#7A6F67] ml-0.5">점</span>
            </div>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-[#8E8279] text-center">
        산책 일지를 기록하거나 더 긴 거리·시간을 걸으면 실시간으로 주간 랭킹이 올라가요.
      </p>
    </section>
  );
}
