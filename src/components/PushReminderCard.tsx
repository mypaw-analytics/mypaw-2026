import {Bell, BellRing, Clock, Sparkles} from 'lucide-react';
import {useState} from 'react';
import {PushNotificationSettings, WalkLog} from '../types';
import {detectPreferredWalkTime} from '../utils/walkAnalytics';

interface PushReminderCardProps {
  logs: WalkLog[];
  settings: PushNotificationSettings;
  onUpdateSettings: (next: PushNotificationSettings) => void;
  onTriggerTestNotification: (targetTime: string, timeWindowLabel: string) => void;
}

export function PushReminderCard({
  logs,
  settings,
  onUpdateSettings,
  onTriggerTestNotification,
}: PushReminderCardProps) {
  const analysis = detectPreferredWalkTime(logs);
  const [permissionNote, setPermissionNote] = useState<string>('');

  const effectiveTime = settings.useAutoDetectedTime
    ? analysis.recommendedTime
    : settings.customTime;

  const handleToggle = async () => {
    const nextEnabled = !settings.enabled;
    setPermissionNote('');

    if (nextEnabled && typeof window !== 'undefined' && 'Notification' in window) {
      try {
        if (Notification.permission === 'default') {
          const result = await Notification.requestPermission();
          if (result === 'denied') {
            setPermissionNote(
              '브라우저 알림 권한이 차단되어 있어 앱 내 상단 푸쉬 배너로 알려드릴게요.',
            );
          }
        } else if (Notification.permission === 'denied') {
          setPermissionNote(
            '브라우저 알림 권한이 차단되어 있어 앱 내 상단 푸쉬 배너로 알려드릴게요.',
          );
        }
      } catch {
        setPermissionNote('앱 내 푸쉬 알림 배너로 산책 시간을 알려드릴게요.');
      }
    }

    onUpdateSettings({
      ...settings,
      enabled: nextEnabled,
    });
  };

  return (
    <section
      aria-label="주 산책 시간대 푸쉬 알림"
      className="bg-white rounded-3xl border border-[#EFE7DD] p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              settings.enabled
                ? 'bg-[#FFF3EB] text-[#E87A54]'
                : 'bg-[#F5EFE8] text-[#7A6F67]'
            }`}
          >
            {settings.enabled ? (
              <BellRing size={21} aria-hidden="true" />
            ) : (
              <Bell size={21} aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#2D2622]">맞춤 산책 푸쉬 알림</h3>
            <p className="text-xs text-[#7A6F67] tabular-nums">
              {settings.enabled
                ? `매일 ${effectiveTime}에 산책 알림 예정`
                : '내 산책 시간대 알림 꺼짐'}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          onClick={handleToggle}
          className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            settings.enabled
              ? 'bg-[#E87A54] text-white hover:bg-[#D96943]'
              : 'bg-[#FBF8F4] border border-[#E5D9CB] text-[#574D46] hover:bg-[#FFF3EB]'
          }`}
        >
          {settings.enabled ? '알림 켜짐' : '알림 켜기'}
        </button>
      </div>

      {/* Detected Preferred Walk Time Analysis */}
      <div className="rounded-2xl bg-[#FFF6EE] border border-[#F3DEC9] p-4 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#A45B37]">
          <span className="flex items-center gap-1.5">
            <Sparkles size={14} aria-hidden="true" />
            일지 기반 주 산책 시간대 분석
          </span>
          <span className="tabular-nums">{analysis.timeWindowLabel}</span>
        </div>
        <p className="text-xs sm:text-sm text-[#4A4039] leading-relaxed">
          {analysis.summaryText}
        </p>
      </div>

      {/* Time Mode Selection & Test Button */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                useAutoDetectedTime: true,
              })
            }
            className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors tabular-nums ${
              settings.useAutoDetectedTime
                ? 'bg-[#2D2622] text-white border-[#2D2622]'
                : 'bg-[#FBF8F4] text-[#574D46] border-[#EFE7DD]'
            }`}
          >
            분석 시간 ({analysis.recommendedTime})
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                useAutoDetectedTime: false,
              })
            }
            className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              !settings.useAutoDetectedTime
                ? 'bg-[#2D2622] text-white border-[#2D2622]'
                : 'bg-[#FBF8F4] text-[#574D46] border-[#EFE7DD]'
            }`}
          >
            직접 시간 지정
          </button>
        </div>

        {!settings.useAutoDetectedTime && (
          <div className="flex items-center justify-between gap-3 bg-[#FBF8F4] rounded-2xl border border-[#EFE7DD] px-3.5 py-2.5">
            <label htmlFor="push-custom-time" className="text-xs font-medium text-[#6B6058] flex items-center gap-1.5">
              <Clock size={14} className="text-[#E87A54]" aria-hidden="true" />
              <span>알림 시각</span>
            </label>
            <input
              id="push-custom-time"
              type="time"
              value={settings.customTime}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  customTime: e.target.value || '08:30',
                })
              }
              className="min-h-[38px] px-2.5 py-1 rounded-xl bg-white border border-[#E5D9CB] text-sm font-semibold text-[#2D2622] tabular-nums focus:outline-none focus:border-[#E87A54]"
            />
          </div>
        )}

        {permissionNote && <p className="text-xs text-[#8C5B3F]">{permissionNote}</p>}

        <button
          type="button"
          onClick={() => onTriggerTestNotification(effectiveTime, analysis.timeWindowLabel)}
          className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-xs font-semibold text-[#574D46] hover:bg-[#FFF3EB] hover:border-[#E87A54] transition-colors flex items-center justify-center gap-1.5"
        >
          <BellRing size={14} className="text-[#E87A54]" aria-hidden="true" />
          <span>지금 푸쉬 알림 미리보기 테스트</span>
        </button>
      </div>
    </section>
  );
}
