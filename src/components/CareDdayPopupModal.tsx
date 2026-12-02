import {Bell, BellRing, Calendar, Check, ChevronRight, Sparkles, X} from 'lucide-react';
import {useState} from 'react';
import {DogCareTaskId} from '../types';
import {useBackHandler} from '../utils/backHistory';
import {CareMilestoneKind, DogCareReminderAlert} from '../utils/dogCare';
import {DogAvatar} from './DogAvatar';

interface CareDdayPopupModalProps {
  isOpen: boolean;
  alerts: DogCareReminderAlert[];
  onClose: () => void;
  onCompleteCare: (dogId: string, taskId: DogCareTaskId) => void;
  onGoToCareTab: () => void;
}

const MILESTONE_BADGE_CLASS: Record<CareMilestoneKind, string> = {
  'D-day': 'bg-[#E87A54] text-white border-[#D96943]',
  'D-1': 'bg-[#FFF3EB] text-[#C85A32] border-[#F0BEA2]',
  'D-3': 'bg-[#EEF6F0] text-[#225536] border-[#C1E2C9]',
  'D-7': 'bg-[#EEF5FD] text-[#1D4ED8] border-[#C9DDF8]',
};

export function CareDdayPopupModal({
  isOpen,
  alerts,
  onClose,
  onCompleteCare,
  onGoToCareTab,
}: CareDdayPopupModalProps) {
  useBackHandler(isOpen && alerts.length > 0, onClose, 'care-dday-popup');

  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  if (!isOpen || alerts.length === 0) return null;

  const handleRequestPushPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const next = await Notification.requestPermission();
      setPermissionState(next);
      if (next === 'granted' && alerts[0]) {
        new Notification(alerts[0].title, {body: alerts[0].message});
      }
    } catch {
      // Ignore permission request failure in restricted webviews
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="케어 D-Day 홈 알림 팝업"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#EFE7DD] shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden w-10 h-1.5 bg-[#E0D5C8] rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="px-5 pt-4 pb-3.5 border-b border-[#F4ECE3] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FFF3EB] text-[#E87A54] flex items-center justify-center shrink-0">
              <BellRing size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-base font-bold text-[#2D2622]">케어 D-Day 알림</h2>
                <span className="px-2 py-0.5 rounded-full bg-[#E87A54] text-white text-[10px] font-bold tabular-nums">
                  {alerts.length}건
                </span>
              </div>
              <p className="text-[11px] text-[#7A6F67] truncate">
                D-7 · D-3 · D-1 · D-day 일정에 맞춰 알려드려요
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="알림 팝업 닫기"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#7A6F67] hover:bg-[#FBF8F4] shrink-0"
          >
            <X size={19} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {permissionState === 'default' && (
            <div className="rounded-2xl bg-[#FFF8F2] border border-[#F2DFCD] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Bell size={14} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-medium text-[#574D46]">
                  어플 푸쉬 알림을 켜면 기기 알림으로도 받을 수 있어요
                </span>
              </div>
              <button
                type="button"
                onClick={handleRequestPushPermission}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#E87A54] text-white text-[11px] font-bold hover:bg-[#D96943] whitespace-nowrap shrink-0"
              >
                알림 허용
              </button>
            </div>
          )}

          {permissionState === 'granted' && (
            <div className="rounded-xl bg-[#EEF6F0] border border-[#C1E2C9] px-3 py-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#225536]">
              <Sparkles size={12} aria-hidden="true" />
              <span>푸쉬 알림이 활성화되어 D-7 / D-3 / D-1 / D-day에 맞춰 알려드리고 있어요.</span>
            </div>
          )}

          <div className="space-y-2.5">
            {alerts.map((alert) => (
              <div
                key={alert.alertKey}
                className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <DogAvatar
                      name={alert.dog.name}
                      size={alert.dog.size}
                      breed={alert.dog.breed}
                      character={alert.dog.character}
                      avatarMode={alert.dog.avatarMode}
                      photoUrl={alert.dog.photoUrl}
                      dimension="sm"
                      active={alert.daysLeft === 0}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[#2D2622]">
                          {alert.dog.name}
                        </span>
                        <span className="text-[11px] font-semibold text-[#574D46]">
                          · {alert.item.title}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-[#7A6F67] flex items-center gap-1 tabular-nums mt-0.5">
                        <Calendar size={10} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                        <span>
                          예정일 {alert.item.nextDueDate} ({alert.item.cycleLabel})
                        </span>
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-lg border text-[11px] font-extrabold whitespace-nowrap shrink-0 tabular-nums ${MILESTONE_BADGE_CLASS[alert.milestone]}`}
                  >
                    {alert.milestone}
                  </span>
                </div>

                <p className="text-xs text-[#3F3630] leading-relaxed font-medium">
                  {alert.message}
                </p>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onCompleteCare(alert.dog.id, alert.item.id)}
                    className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#2D2622] text-white text-[11px] font-semibold hover:bg-[#433933] transition-colors inline-flex items-center gap-1"
                  >
                    <Check size={12} aria-hidden="true" />
                    <span>오늘 완료 처리</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:px-5 border-t border-[#F4ECE3] bg-[#FBF8F4]/70 flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onGoToCareTab}
            className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E5D9CB] text-xs font-bold text-[#2D2622] hover:bg-[#FFF3EB] transition-colors inline-flex items-center justify-center gap-1"
          >
            <span>내 강아지 케어 관리</span>
            <ChevronRight size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E87A54] text-white text-xs font-bold hover:bg-[#D96943] transition-colors whitespace-nowrap"
          >
            오늘 그만 보기
          </button>
        </div>
      </div>
    </div>
  );
}
