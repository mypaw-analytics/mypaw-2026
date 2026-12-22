import {RefreshCw} from 'lucide-react';
import {useEffect, useState} from 'react';

/**
 * 새 버전 알림
 * 앱(웹)을 오래 켜두면 업데이트가 배포돼도 예전 화면이 그대로 남아 있어요.
 * 앱으로 돌아올 때와 15분마다 최신 index.html을 확인해서, 바뀌었으면 새로고침 안내를 띄워요.
 * 산책 기록 중에는 끊기지 않도록 자동 새로고침은 하지 않아요.
 */
function currentEntryScript(): string | null {
  const el = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
  return el ? new URL(el.src, window.location.href).pathname : null;
}

async function latestEntryScript(): Promise<string | null> {
  try {
    const res = await fetch(`/index.html?v=${Date.now()}`, {cache: 'no-store'});
    if (!res.ok) return null;
    const html = await res.text();
    const m = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/);
    return m ? new URL(m[1], window.location.href).pathname : null;
  } catch {
    return null;
  }
}

export function UpdateAvailableBanner() {
  const [hasUpdate, setHasUpdate] = useState(false);

  useEffect(() => {
    const current = currentEntryScript();
    // 개발 모드(소스 직접 실행)에서는 확인하지 않아요
    if (!current || !current.includes('/assets/')) return;

    let stopped = false;
    const check = async () => {
      const latest = await latestEntryScript();
      if (!stopped && latest && latest !== current) setHasUpdate(true);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(() => void check(), 15 * 60 * 1000);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, []);

  if (!hasUpdate) return null;

  return (
    <div
      className="fixed inset-x-3 z-[55] flex justify-center pointer-events-none"
      style={{bottom: 'calc(88px + env(safe-area-inset-bottom, 0px))'}}
    >
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="pointer-events-auto inline-flex items-center gap-2 px-4 min-h-[44px] rounded-full bg-[#2D2622] text-white text-sm font-bold shadow-lg"
      >
        <RefreshCw size={15} aria-hidden="true" />
        새 버전이 있어요 · 눌러서 새로고침
      </button>
    </div>
  );
}
