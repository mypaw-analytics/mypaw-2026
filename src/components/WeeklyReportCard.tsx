import {BarChart3, ChevronLeft, ChevronRight, MapPin} from 'lucide-react';
import {useState} from 'react';
import {DogProfile, WalkGoal, WalkLog} from '../types';
import {getWeeklyReport} from '../utils/walkAnalytics';

interface WeeklyReportCardProps {
  logs: WalkLog[];
  dogs: DogProfile[];
  walkGoal: WalkGoal;
}

export function WeeklyReportCard({logs, dogs, walkGoal}: WeeklyReportCardProps) {
  const [weekOffset, setWeekOffset] = useState(0);
  const report = getWeeklyReport(logs, dogs, weekOffset, walkGoal);
  const maxDailyMin = Math.max(30, ...report.dailyBars.map((b) => b.minutes));

  const weekTitle =
    weekOffset === 0
      ? '이번 주 산책 리포트'
      : weekOffset === -1
        ? '지난 주 산책 리포트'
        : `${Math.abs(weekOffset)}주 전 산책 리포트`;

  return (
    <section
      aria-label="주간 산책 리포트"
      className="bg-white rounded-3xl border border-[#EFE7DD] p-5 sm:p-6 space-y-5"
    >
      {/* Header with Week Switcher */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#EEF6F0] text-[#356F4B] flex items-center justify-center shrink-0">
            <BarChart3 size={21} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#2D2622] truncate">{weekTitle}</h3>
            <p className="text-xs text-[#7A6F67] tabular-nums">{report.rangeLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="이전 주 리포트"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-[#574D46] hover:bg-[#FFF3EB] transition-colors"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
            disabled={weekOffset >= 0}
            aria-label="다음 주 리포트"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-[#574D46] hover:bg-[#FFF3EB] disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 4 Key Weekly Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3">
          <p className="text-[11px] text-[#7A6F67]">산책 횟수</p>
          <p className="text-lg font-bold text-[#2D2622] tabular-nums mt-0.5">
            {report.totalWalks}회
          </p>
        </div>
        <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3">
          <p className="text-[11px] text-[#7A6F67]">총 시간</p>
          <p className="text-lg font-bold text-[#2D2622] tabular-nums mt-0.5">
            {report.totalMinutes}분
          </p>
        </div>
        <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3">
          <p className="text-[11px] text-[#7A6F67]">누적 거리</p>
          <p className="text-lg font-bold text-[#2D2622] tabular-nums mt-0.5">
            {report.totalDistanceKm.toFixed(1)}km
          </p>
        </div>
        <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3">
          <p className="text-[11px] text-[#7A6F67]">목표 달성</p>
          <p className="text-lg font-bold text-[#356F4B] tabular-nums mt-0.5">
            {report.goalCompletionPct}%
          </p>
        </div>
      </div>

      {/* Mon-Sun Daily Activity Bar Chart */}
      <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-4">
        <div className="flex items-center justify-between text-xs text-[#7A6F67] mb-3">
          <span>요일별 산책 시간 (분)</span>
          <span className="tabular-nums">평균 {report.avgMinutes}분/회</span>
        </div>
        <div className="grid grid-cols-7 gap-2 items-end h-28 pt-4">
          {report.dailyBars.map((bar) => {
            const heightPct =
              bar.minutes > 0 ? Math.max(16, Math.round((bar.minutes / maxDailyMin) * 100)) : 6;
            return (
              <div key={bar.date} className="flex flex-col items-center justify-end h-full gap-1.5">
                <span className="text-[10px] font-medium text-[#7A6F67] tabular-nums">
                  {bar.minutes > 0 ? `${bar.minutes}` : ''}
                </span>
                <div className="w-full max-w-[26px] flex-1 flex items-end justify-center">
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      bar.minutes > 0 ? 'bg-[#E87A54]' : 'bg-[#E8DFD3]'
                    }`}
                    style={{height: `${heightPct}%`}}
                    title={`${bar.date} · ${bar.minutes}분`}
                  />
                </div>
                <span className="text-[11px] font-semibold text-[#574D46]">{bar.dayLabel}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Route & Weekly Summary */}
      <div className="space-y-2">
        {report.topRoute && (
          <div className="flex items-center justify-between gap-2 text-xs bg-[#FFF6EE] border border-[#F3DEC9] rounded-2xl px-3.5 py-2.5">
            <span className="flex items-center gap-1.5 text-[#8C5B3F] font-medium min-w-0">
              <MapPin size={14} className="text-[#E87A54] shrink-0" aria-hidden="true" />
              <span className="truncate">가장 자주 걸은 경로: {report.topRoute}</span>
            </span>
            <span className="font-semibold text-[#C85A32] tabular-nums shrink-0">
              {report.topRouteCount}회
            </span>
          </div>
        )}
        <p className="text-xs sm:text-sm text-[#4A4039] leading-relaxed">
          {report.summarySentence}
        </p>
      </div>
    </section>
  );
}
