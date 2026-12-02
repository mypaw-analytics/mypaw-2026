import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Route,
  X,
} from 'lucide-react';
import {useState} from 'react';
import {DogProfile, WalkLog} from '../types';
import {formatLocalDate} from '../utils/storage';

interface WalkCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: WalkLog[];
  dogs: DogProfile[];
  totalStreak: number;
}

const WEEKDAY_HEADERS = ['일', '월', '화', '수', '목', '금', '토'];

export function WalkCalendarModal({
  isOpen,
  onClose,
  logs,
  dogs,
  totalStreak,
}: WalkCalendarModalProps) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0..11
  const [selectedDate, setSelectedDate] = useState<string>(formatLocalDate(today));

  if (!isOpen) return null;

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  const startWeekday = firstDayOfMonth.getDay(); // 0=Sun
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const logsByDate = new Map<string, WalkLog[]>();
  for (const log of logs) {
    const existing = logsByDate.get(log.date) ?? [];
    existing.push(log);
    logsByDate.set(log.date, existing);
  }

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const walkedDaysThisMonth = Array.from(logsByDate.keys()).filter((d) =>
    d.startsWith(monthPrefix),
  ).length;

  const cells: (number | null)[] = [
    ...Array.from({length: startWeekday}, () => null),
    ...Array.from({length: daysInMonth}, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const todayStr = formatLocalDate(today);
  const selectedDayLogs = logsByDate.get(selectedDate) ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="월간 산책 달력"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl border border-[#EFE7DD] shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden w-10 h-1.5 bg-[#E0D5C8] rounded-full mx-auto mt-3" />

        {/* Modal Header */}
        <div className="p-5 sm:p-6 pb-4 border-b border-[#F4ECE3] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FFF3EB] text-[#E87A54] flex items-center justify-center shrink-0">
              <Calendar size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#2D2622]">산책 달력</h2>
              <p className="text-xs text-[#7A6F67] tabular-nums">
                현재 {totalStreak}일 연속 · 이번 달 {walkedDaysThisMonth}일 산책 완료
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="달력 닫기"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#7A6F67] hover:bg-[#FBF8F4]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Month Navigation */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="이전 달"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-[#574D46] hover:bg-[#FFF3EB]"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-base font-bold text-[#2D2622] tabular-nums">
              {viewYear}년 {viewMonth + 1}월
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="다음 달"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-[#574D46] hover:bg-[#FFF3EB]"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Calendar Grid */}
          <div className="space-y-2">
            <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-[#8E8279]">
              {WEEKDAY_HEADERS.map((d, idx) => (
                <div
                  key={d}
                  className={`py-1 ${
                    idx === 0 ? 'text-[#C85A32]' : idx === 6 ? 'text-[#4B7FA8]' : ''
                  }`}
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((dayNum, index) => {
                if (dayNum === null) {
                  return <div key={`empty-${index}`} className="h-12" />;
                }
                const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
                  dayNum,
                ).padStart(2, '0')}`;
                const dayLogs = logsByDate.get(dateStr) ?? [];
                const walked = dayLogs.length > 0;
                const isToday = dateStr === todayStr;
                const isSelected = dateStr === selectedDate;

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setSelectedDate(dateStr)}
                    aria-label={`${dateStr} ${walked ? '산책 완료' : '산책 기록 없음'}`}
                    className={`h-12 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all border ${
                      isSelected
                        ? 'border-[#E87A54] bg-[#FFF5EE]'
                        : walked
                          ? 'border-[#F2DFCD] bg-[#FFF9F4]'
                          : 'border-transparent bg-[#FBF8F4] hover:bg-[#F3ECE4]'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-semibold tabular-nums leading-none ${
                        isToday ? 'text-[#E87A54]' : walked ? 'text-[#2D2622]' : 'text-[#8E8279]'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {walked ? (
                      <Heart
                        size={14}
                        fill="currentColor"
                        className="text-[#E87A54]"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className="w-2 h-2 rounded-full border border-[#D9CEC1] mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-5 text-xs text-[#6B6058]">
            <span className="flex items-center gap-1.5">
              <Heart size={14} fill="currentColor" className="text-[#E87A54]" aria-hidden="true" />
              <span>산책한 날</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border border-[#CBBFB1] inline-block" />
              <span>쉬어간 날</span>
            </span>
          </div>

          {/* Selected Date Details */}
          <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#2D2622] tabular-nums">{selectedDate} 기록</span>
              <span className="text-[#7A6F67] tabular-nums">
                {selectedDayLogs.length > 0
                  ? `${selectedDayLogs.length}회 산책`
                  : '기록 없음'}
              </span>
            </div>

            {selectedDayLogs.length === 0 ? (
              <p className="text-xs text-[#8E8279]">
                이 날에는 저장된 산책 일지가 없어요.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDayLogs.map((log) => {
                  const walkDogs = dogs
                    .filter((d) => log.dogIds.includes(d.id))
                    .map((d) => d.name)
                    .join(', ');
                  return (
                    <div
                      key={log.id}
                      className="bg-white rounded-xl border border-[#EFE7DD] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[#574D46] tabular-nums">
                        <span className="font-semibold text-[#2D2622]">
                          {walkDogs || '반려견 산책'}
                        </span>
                        <span className="flex items-center gap-1 text-[#7A6F67]">
                          <Clock size={12} aria-hidden="true" />
                          {log.walkTime ? `${log.walkTime} · ` : ''}
                          {log.durationMinutes}분
                        </span>
                      </div>
                      {log.routeName && (
                        <p className="text-[#356F4B] font-medium flex items-center gap-1">
                          <Route size={12} aria-hidden="true" />
                          <span>
                            {log.routeName}
                            {log.routeDistanceKm !== undefined
                              ? ` (${log.routeDistanceKm.toFixed(1)}km)`
                              : ''}
                          </span>
                        </p>
                      )}
                      {log.memo && <p className="text-[#574D46]">{log.memo}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
