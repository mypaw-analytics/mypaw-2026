import {CheckCircle2, SlidersHorizontal, Target, X} from 'lucide-react';
import {FormEvent, useState} from 'react';
import {WalkGoal, WalkLog} from '../types';
import {formatLocalDate, getTodayDateString} from '../utils/storage';

interface WalkGoalCardProps {
  goal: WalkGoal;
  logs: WalkLog[];
  onUpdateGoal: (nextGoal: WalkGoal) => void;
}

const DAILY_MINUTE_PRESETS = [20, 30, 45, 60];
const WEEKLY_WALK_PRESETS = [3, 5, 7];

function getWeekBounds(): {start: string; end: string} {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const day = now.getDay(); // 0 = Sun, 1 = Mon...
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

export function WalkGoalCard({goal, logs, onUpdateGoal}: WalkGoalCardProps) {
  const [editing, setEditing] = useState(false);
  const [dailyInput, setDailyInput] = useState(String(goal.dailyMinutes));
  const [weeklyInput, setWeeklyInput] = useState(String(goal.weeklyWalks));
  const [error, setError] = useState('');

  const todayStr = getTodayDateString();
  const todayMinutes = logs
    .filter((l) => l.date === todayStr)
    .reduce((sum, l) => sum + l.durationMinutes, 0);

  const {start, end} = getWeekBounds();
  const weeklyWalksDone = logs.filter((l) => l.date >= start && l.date <= end).length;

  const dailyPct = Math.min(100, Math.round((todayMinutes / Math.max(1, goal.dailyMinutes)) * 100));
  const weeklyPct = Math.min(
    100,
    Math.round((weeklyWalksDone / Math.max(1, goal.weeklyWalks)) * 100),
  );
  const dailyAchieved = todayMinutes >= goal.dailyMinutes;

  const openEditor = () => {
    setDailyInput(String(goal.dailyMinutes));
    setWeeklyInput(String(goal.weeklyWalks));
    setError('');
    setEditing(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const parsedDaily = Number(dailyInput);
    const parsedWeekly = Number(weeklyInput);
    if (!Number.isFinite(parsedDaily) || parsedDaily < 5 || parsedDaily > 300) {
      setError('하루 목표 시간은 5~300분 사이로 입력해주세요.');
      return;
    }
    if (!Number.isFinite(parsedWeekly) || parsedWeekly < 1 || parsedWeekly > 21) {
      setError('주간 목표 횟수는 1~21회 사이로 입력해주세요.');
      return;
    }
    onUpdateGoal({
      dailyMinutes: Math.round(parsedDaily),
      weeklyWalks: Math.round(parsedWeekly),
    });
    setEditing(false);
  };

  return (
    <section
      aria-label="산책 목표 설정"
      className="bg-white rounded-3xl border border-[#EFE7DD] p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FFF3EB] text-[#E87A54] flex items-center justify-center shrink-0">
            <Target size={21} aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#2D2622]">나의 산책 목표</h3>
            <p className="text-xs text-[#7A6F67] tabular-nums">
              하루 {goal.dailyMinutes}분 · 주간 {goal.weeklyWalks}회
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={editing ? () => setEditing(false) : openEditor}
          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FBF8F4] border border-[#E6DACB] text-xs font-semibold text-[#574D46] hover:bg-[#FFF3EB] hover:border-[#E87A54] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          {editing ? <X size={14} aria-hidden="true" /> : <SlidersHorizontal size={14} aria-hidden="true" />}
          <span>{editing ? '닫기' : '목표 설정'}</span>
        </button>
      </div>

      {editing ? (
        <form
          onSubmit={handleSave}
          className="bg-[#FBF8F4] rounded-2xl border border-[#EFE7DD] p-4 space-y-4"
        >
          <div>
            <label htmlFor="goal-daily-min" className="block text-xs font-medium text-[#6B6058] mb-1.5">
              하루 목표 산책 시간 (분)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {DAILY_MINUTE_PRESETS.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setDailyInput(String(min))}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                    Number(dailyInput) === min
                      ? 'bg-[#E87A54] text-white'
                      : 'bg-white border border-[#E5D9CB] text-[#574D46]'
                  }`}
                >
                  {min}분
                </button>
              ))}
              <input
                id="goal-daily-min"
                type="number"
                min={5}
                max={300}
                inputMode="numeric"
                value={dailyInput}
                onChange={(e) => setDailyInput(e.target.value)}
                className="w-20 min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-[#E5D9CB] text-xs font-semibold text-[#2D2622] tabular-nums focus:outline-none focus:border-[#E87A54]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="goal-weekly-walks" className="block text-xs font-medium text-[#6B6058] mb-1.5">
              주간 목표 산책 횟수 (회)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {WEEKLY_WALK_PRESETS.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setWeeklyInput(String(cnt))}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                    Number(weeklyInput) === cnt
                      ? 'bg-[#2D2622] text-white'
                      : 'bg-white border border-[#E5D9CB] text-[#574D46]'
                  }`}
                >
                  주 {cnt}회
                </button>
              ))}
              <input
                id="goal-weekly-walks"
                type="number"
                min={1}
                max={21}
                inputMode="numeric"
                value={weeklyInput}
                onChange={(e) => setWeeklyInput(e.target.value)}
                className="w-20 min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-[#E5D9CB] text-xs font-semibold text-[#2D2622] tabular-nums focus:outline-none focus:border-[#E87A54]"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-[#C04224]">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-[#E5D9CB] text-xs font-medium text-[#574D46]"
            >
              취소
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#E87A54] text-white text-xs font-semibold hover:bg-[#D96943] transition-colors"
            >
              목표 저장
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Today's Duration Progress */}
          <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#6B6058]">오늘 산책 시간</span>
              <span className="font-bold text-[#2D2622] tabular-nums">
                {todayMinutes} / {goal.dailyMinutes}분
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#EFE7DD] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  dailyAchieved ? 'bg-[#356F4B]' : 'bg-[#E87A54]'
                }`}
                style={{width: `${dailyPct}%`}}
              />
            </div>
            <p className="text-[11px] text-[#7A6F67] flex items-center gap-1 tabular-nums">
              {dailyAchieved ? (
                <>
                  <CheckCircle2 size={12} className="text-[#356F4B]" aria-hidden="true" />
                  <span className="text-[#356F4B] font-semibold">오늘 목표 달성 완료!</span>
                </>
              ) : (
                <span>목표까지 {Math.max(0, goal.dailyMinutes - todayMinutes)}분 남았어요</span>
              )}
            </p>
          </div>

          {/* Weekly Walk Count Progress */}
          <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#6B6058]">이번 주 산책 횟수</span>
              <span className="font-bold text-[#2D2622] tabular-nums">
                {weeklyWalksDone} / {goal.weeklyWalks}회
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#EFE7DD] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#689F7D] transition-all duration-300"
                style={{width: `${weeklyPct}%`}}
              />
            </div>
            <p className="text-[11px] text-[#7A6F67] tabular-nums">
              {weeklyWalksDone >= goal.weeklyWalks
                ? '이번 주 산책 목표를 달성했어요!'
                : `이번 주 ${Math.max(0, goal.weeklyWalks - weeklyWalksDone)}회 더 걸어보세요`}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
