import {
  Award,
  Check,
  Clock,
  Compass,
  Flame,
  Footprints,
  Lock,
  Moon,
  Sun,
  Trophy,
  Users,
} from 'lucide-react';
import {useState} from 'react';
import {BadgeIconKey, ChallengeBadge} from '../utils/badges';

interface BadgesCardProps {
  badges: ChallengeBadge[];
}

function renderBadgeIcon(key: BadgeIconKey, size = 20) {
  switch (key) {
    case 'award':
      return <Award size={size} aria-hidden="true" />;
    case 'sun':
      return <Sun size={size} aria-hidden="true" />;
    case 'moon':
      return <Moon size={size} aria-hidden="true" />;
    case 'compass':
      return <Compass size={size} aria-hidden="true" />;
    case 'clock':
      return <Clock size={size} aria-hidden="true" />;
    case 'footprints':
      return <Footprints size={size} aria-hidden="true" />;
    case 'flame':
      return <Flame size={size} aria-hidden="true" />;
    case 'users':
      return <Users size={size} aria-hidden="true" />;
  }
}

export function BadgesCard({badges}: BadgesCardProps) {
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const visibleBadges = badges.filter((b) => {
    if (filter === 'unlocked') return b.unlocked;
    if (filter === 'locked') return !b.unlocked;
    return true;
  });

  return (
    <section
      aria-label="도전 과제 배지"
      className="bg-white rounded-3xl border border-[#EFE7DD] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FEF7E4] text-[#8C5B12] flex items-center justify-center shrink-0">
            <Trophy size={21} aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#2D2622]">도전 과제 배지</h3>
            <p className="text-xs text-[#7A6F67] tabular-nums">
              {unlockedCount} / {badges.length}개 획득 · 시간·거리·장소별 챌린지
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 p-1 bg-[#F5EFE8] rounded-xl w-full sm:w-auto">
          {(
            [
              {id: 'all', label: '전체'},
              {id: 'unlocked', label: '획득'},
              {id: 'locked', label: '도전 중'},
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filter === item.id
                  ? 'bg-white text-[#2D2622] shadow-sm'
                  : 'text-[#6B6058] hover:text-[#2D2622]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {visibleBadges.length === 0 ? (
        <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-6 text-center text-xs text-[#7A6F67]">
          해당 조건의 배지가 아직 없습니다.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {visibleBadges.map((badge) => (
            <article
              key={badge.id}
              className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                badge.unlocked
                  ? 'bg-[#FFFDF9] border-[#EFE1CE]'
                  : 'bg-[#FBF8F4] border-[#EFE7DD] opacity-85'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    badge.unlocked
                      ? `${badge.accentBg} ${badge.accentText}`
                      : 'bg-[#EFE7DD] text-[#8E8279]'
                  }`}
                >
                  {renderBadgeIcon(badge.icon)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#2D2622] truncate">{badge.title}</h4>
                    {badge.unlocked ? (
                      <Check size={14} className="text-[#356F4B] shrink-0" aria-label="획득 완료" />
                    ) : (
                      <Lock size={13} className="text-[#9E9086] shrink-0" aria-label="잠김" />
                    )}
                  </div>
                  <p className="text-[11px] text-[#7A6F67] mt-0.5">
                    {badge.categoryLabel} · {badge.description}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="w-full h-1.5 rounded-full bg-[#EFE7DD] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      badge.unlocked ? 'bg-[#356F4B]' : 'bg-[#E87A54]'
                    }`}
                    style={{width: `${badge.progressPct}%`}}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span
                    className={
                      badge.unlocked ? 'font-semibold text-[#356F4B]' : 'text-[#7A6F67]'
                    }
                  >
                    {badge.progressText}
                  </span>
                  <span className="text-[#8E8279]">{badge.progressPct}%</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
