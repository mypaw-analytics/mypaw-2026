import {Calendar, ChevronRight, Flame, Heart} from 'lucide-react';
import {DogProfile, WalkLog} from '../types';
import {formatLocalDate} from '../utils/storage';
import {DogAvatar} from './DogAvatar';

interface HomeStreakStripProps {
  logs: WalkLog[];
  totalStreak: number;
  activeDog?: DogProfile | null;
  onOpenCalendar: () => void;
}

const SHORT_WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function HomeStreakStrip({
  logs,
  totalStreak,
  activeDog,
  onOpenCalendar,
}: HomeStreakStripProps) {
  const walkedDates = new Set(logs.map((l) => l.date));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = formatLocalDate(today);

  const weekDays = Array.from({length: 7}, (_, idx) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - idx));
    const dateStr = formatLocalDate(d);
    return {
      dateStr,
      dayNum: d.getDate(),
      weekdayLabel: SHORT_WEEKDAYS[d.getDay()],
      walked: walkedDates.has(dateStr),
      isToday: dateStr === todayStr,
    };
  });

  return (
    <button
      type="button"
      onClick={onOpenCalendar}
      aria-label={`연속 산책 ${totalStreak}일째, 눌러서 월간 산책 달력 열기`}
      className="w-full text-left bg-white/68 backdrop-blur-xl rounded-2xl border border-white/85 ring-1 ring-[#EFE7DD]/70 shadow-[0_6px_22px_-10px_rgba(45,38,34,0.09)] hover:border-[#E87A54] transition-colors px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 group"
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {activeDog ? (
            <DogAvatar
              name={activeDog.name}
              size={activeDog.size}
              breed={activeDog.breed}
              character={activeDog.character}
              avatarMode={activeDog.avatarMode}
              photoUrl={activeDog.photoUrl}
              dimension="sm"
              shape="circle"
            />
          ) : (
            <div className="w-8 h-8 rounded-xl bg-[#FFF3EB] text-[#E87A54] flex items-center justify-center shrink-0">
              <Flame size={17} aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0">
            {activeDog && (
              <p className="text-[11px] font-semibold text-[#6B6058] truncate">
                {activeDog.name}와 오늘도 기분 좋게 산책할까요?
              </p>
            )}
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-sm sm:text-base font-bold text-[#2D2622] tabular-nums inline-flex items-center gap-1">
                <Flame size={14} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                <span>{totalStreak}일 연속 산책</span>
              </span>
              <span className="text-[11px] text-[#7A6F67] inline-flex items-center gap-1">
                <Calendar size={11} className="text-[#E87A54]" aria-hidden="true" />
                <span>달력 보기</span>
              </span>
            </div>
          </div>
        </div>
        <ChevronRight
          size={16}
          className="sm:hidden text-[#9E9086] group-hover:text-[#E87A54] shrink-0"
          aria-hidden="true"
        />
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-1 sm:gap-1.5">
        {weekDays.map((day) => (
          <div
            key={day.dateStr}
            className={`flex-1 sm:flex-none sm:w-10 py-1 px-0.5 rounded-xl flex items-center justify-center gap-1 sm:flex-col sm:gap-0.5 border ${
              day.walked
                ? 'bg-[#FFF6EE] border-[#F3DEC9]'
                : day.isToday
                  ? 'bg-[#FBF8F4] border-[#E87A54]/50'
                  : 'bg-[#FBF8F4] border-[#EFE7DD]'
            }`}
          >
            <span
              className={`text-[10px] font-semibold leading-none ${
                day.isToday ? 'text-[#E87A54]' : 'text-[#8E8279]'
              }`}
            >
              {day.isToday ? '오늘' : day.weekdayLabel}
            </span>
            {day.walked ? (
              <span className="text-[#E87A54] flex items-center justify-center">
                <Heart size={12} fill="currentColor" aria-hidden="true" />
              </span>
            ) : (
              <span className="w-2.5 h-2.5 rounded-full border border-[#D4C7B9] inline-block" />
            )}
          </div>
        ))}
        <ChevronRight
          size={16}
          className="hidden sm:block text-[#9E9086] group-hover:text-[#E87A54] ml-0.5 shrink-0"
          aria-hidden="true"
        />
      </div>
    </button>
  );
}
