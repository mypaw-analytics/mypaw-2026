/**
 * 홈 화면 추가(앱 설치) 관련 도우미
 * - 안드로이드 크롬: beforeinstallprompt 이벤트를 잡아두었다가 버튼으로 설치 창을 띄워요.
 * - 아이폰: 자동 설치 창이 없어서 사파리 공유 버튼 → "홈 화면에 추가" 안내를 보여줘요.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'}>;
}

export type InstallPlatform =
  | 'ios-safari'
  | 'ios-other' // 아이폰의 카카오톡·인스타 등 앱 내 브라우저, 크롬 등
  | 'android'
  | 'desktop';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((fn) => fn());
}

/** main.tsx에서 앱 시작 시 한 번 호출 (이벤트가 화면보다 먼저 올 수 있어서) */
export function initInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });
}

export function subscribeInstallPrompt(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function canShowNativeInstall(): boolean {
  return deferredPrompt !== null;
}

export async function showNativeInstall(): Promise<boolean> {
  if (!deferredPrompt) return false;
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notify();
  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    return choice.outcome === 'accepted';
  } catch {
    return false;
  }
}

/** 이미 홈 화면 앱으로 실행 중인지 */
export function isRunningAsInstalledApp(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone = (navigator as Navigator & {standalone?: boolean}).standalone === true;
  const displayStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return iosStandalone || displayStandalone;
}

export function detectInstallPlatform(): InstallPlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  const isIPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  const isIOS = /iPhone|iPad|iPod/.test(ua) || isIPadOS;
  if (isIOS) {
    const isInApp = /KAKAOTALK|Instagram|FBAN|FBAV|NAVER|Line\//i.test(ua);
    const isOtherBrowser = /CriOS|FxiOS|EdgiOS|Whale/i.test(ua);
    return isInApp || isOtherBrowser ? 'ios-other' : 'ios-safari';
  }
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}
