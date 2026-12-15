import {Download, Share, Smartphone, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  canShowNativeInstall,
  detectInstallPlatform,
  isRunningAsInstalledApp,
  showNativeInstall,
  subscribeInstallPrompt,
} from '../utils/installPrompt';

const DISMISSED_KEY = 'mypaw_install_card_dismissed_v1';

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * 홈 화면에 추가 안내 카드
 * - 첫 산책을 기록한 뒤부터 보여줘요 (처음 들어온 사람에게는 부담을 주지 않기 위해).
 * - 이미 홈 화면 앱으로 실행 중이거나, 컴퓨터에서 보거나, 닫기를 누르면 보이지 않아요.
 */
export function InstallAppCard({hasWalkLogs}: {hasWalkLogs: boolean}) {
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed());
  const [nativeAvailable, setNativeAvailable] = useState<boolean>(() => canShowNativeInstall());
  const [installed, setInstalled] = useState<boolean>(() => isRunningAsInstalledApp());
  const platform = detectInstallPlatform();

  useEffect(
    () =>
      subscribeInstallPrompt(() => {
        setNativeAvailable(canShowNativeInstall());
      }),
    [],
  );

  if (!hasWalkLogs || dismissed || installed || platform === 'desktop') return null;

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
    setDismissed(true);
  };

  const handleInstall = async () => {
    const accepted = await showNativeInstall();
    if (accepted) setInstalled(true);
  };

  return (
    <section className="relative rounded-2xl bg-white/85 border border-[#F2DFCD] p-4 shadow-sm">
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="안내 닫기"
        className="absolute top-2.5 right-2.5 p-1.5 rounded-lg text-[#A3968C] hover:bg-[#F6EFE8] transition-colors"
      >
        <X size={16} aria-hidden="true" />
      </button>

      <div className="flex items-start gap-3 pr-6">
        <div className="shrink-0 w-10 h-10 rounded-xl bg-[#FFF1E8] flex items-center justify-center">
          <Smartphone size={20} className="text-[#E87A54]" aria-hidden="true" />
        </div>
        <div className="min-w-0 space-y-1.5">
          <p className="text-sm font-bold text-[#2D2622]">마이포우를 홈 화면에 추가해 보세요</p>
          <p className="text-xs text-[#6B6058] leading-relaxed">
            앱처럼 바로 열 수 있고, 산책 기록도 더 안전하게 보관돼요.
          </p>

          {platform === 'ios-safari' && (
            <p className="text-xs text-[#5C3E34] leading-relaxed bg-[#FFF8F2] rounded-lg px-2.5 py-2">
              아래쪽 <Share size={12} className="inline -mt-0.5 text-[#E87A54]" aria-label="공유" />{' '}
              공유 버튼 → <b>홈 화면에 추가</b>를 눌러주세요.
            </p>
          )}

          {platform === 'ios-other' && (
            <p className="text-xs text-[#5C3E34] leading-relaxed bg-[#FFF8F2] rounded-lg px-2.5 py-2">
              <b>사파리</b>로 이 페이지를 연 다음, 공유 버튼 → <b>홈 화면에 추가</b>를 눌러주세요.
            </p>
          )}

          {platform === 'android' &&
            (nativeAvailable ? (
              <button
                type="button"
                onClick={handleInstall}
                className="mt-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#E87A54] hover:bg-[#D96B45] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Download size={14} aria-hidden="true" />
                <span>홈 화면에 추가</span>
              </button>
            ) : (
              <p className="text-xs text-[#5C3E34] leading-relaxed bg-[#FFF8F2] rounded-lg px-2.5 py-2">
                브라우저 메뉴(⋮) → <b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 눌러주세요.
              </p>
            ))}
        </div>
      </div>
    </section>
  );
}
