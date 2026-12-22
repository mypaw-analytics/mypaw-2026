import {Check, Loader2, X} from 'lucide-react';
import {FormEvent, useEffect, useState} from 'react';
import {useBackHandler} from '../utils/backHistory';
import {getOrCreateAnonymousDeviceId, getSupabaseConfig} from '../utils/supabaseAnalytics';

/**
 * 플레이스토어 비공개 테스트 테스터 모집 팝업
 * - 안드로이드 "브라우저"로 웹앱을 연 사람에게만 한 번 보여줘요.
 * - 아이폰·PC, 그리고 이미 앱(웹뷰)으로 쓰는 사람에게는 보이지 않아요.
 * - 테스트 모집이 끝나면 TESTER_RECRUIT_ACTIVE를 false로 바꾸면 사라져요.
 */
export const TESTER_RECRUIT_ACTIVE = true;

const STORAGE_KEY = 'mypaw_tester_popup_v1';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function shouldOfferTesterRecruit(): boolean {
  if (!TESTER_RECRUIT_ACTIVE || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isAndroid = /Android/i.test(ua);
  const isWebView = /; wv\)/.test(ua);
  if (!isAndroid || isWebView) return false;
  try {
    return !localStorage.getItem(STORAGE_KEY);
  } catch {
    return false;
  }
}

function remember(value: 'joined' | 'dismissed') {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // 저장이 막힌 환경
  }
}

async function submitSignup(email: string): Promise<boolean> {
  const config = getSupabaseConfig();
  if (!config) return false;
  try {
    const res = await fetch(`${config.url}/rest/v1/tester_signups`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({email, device_id: getOrCreateAnonymousDeviceId()}),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function TesterRecruitPopup({open, onClose}: {open: boolean; onClose: () => void}) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setStatus('idle');
      setError('');
    }
  }, [open]);

  const dismiss = () => {
    if (status !== 'done') remember('dismissed');
    onClose();
  };
  useBackHandler(open, dismiss, 'tester-recruit');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setError('이메일 주소를 다시 확인해 주세요.');
      return;
    }
    setError('');
    setStatus('sending');
    const ok = await submitSignup(value);
    if (ok) {
      remember('joined');
      setStatus('done');
    } else {
      setStatus('error');
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/45 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="안드로이드 테스터 모집"
      onClick={dismiss}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
        style={{paddingBottom: 'calc(20px + env(safe-area-inset-bottom, 0px))'}}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#C85A32]">안드로이드 테스터 모집</p>
            <h2 className="text-lg font-extrabold text-[#2D2622] leading-snug">
              마이포우 앱 테스트를 도와주실래요? 🐾
            </h2>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="닫기"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#9E9086]"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {status === 'done' ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#EEF6F0] border border-[#BBDAC5] p-4 flex gap-3">
              <Check size={20} className="text-[#356F4B] shrink-0" aria-hidden="true" />
              <p className="text-sm text-[#225536] leading-relaxed">
                고마워요! 테스트 앱이 준비되면 남겨주신 메일로 설치 링크를 보내드릴게요.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] rounded-2xl bg-[#E87A54] text-white text-sm font-bold"
            >
              계속 둘러보기
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <p className="text-sm text-[#574D46] leading-relaxed">
              마이포우를 플레이스토어에 정식으로 올리려면 테스터들이 2주 동안 앱을 써줘야 해요.
              플레이스토어에서 쓰는 구글 계정(지메일)을 남겨주시면 설치 링크를 보내드릴게요.
            </p>
            <div>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@gmail.com"
                aria-label="구글 계정 이메일"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#E5D9CB] bg-[#FBF8F4] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
              />
              {error && <p className="mt-1.5 text-xs font-semibold text-[#B42318]">{error}</p>}
              {status === 'error' && (
                <p className="mt-1.5 text-xs font-semibold text-[#B42318]">
                  전송이 안 됐어요. 잠시 뒤 다시 시도하거나 mypaw.kr@gmail.com으로 메일 주세요.
                </p>
              )}
              <p className="mt-1.5 text-[11px] text-[#9E9086]">
                테스터 초대에만 쓰고, 테스트가 끝나면 삭제해요.
              </p>
            </div>
            <div className="grid grid-cols-[auto_1fr] gap-2">
              <button
                type="button"
                onClick={dismiss}
                className="min-h-[48px] px-4 rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] text-sm font-bold text-[#8E8279]"
              >
                괜찮아요
              </button>
              <button
                type="submit"
                disabled={status === 'sending'}
                className="min-h-[48px] rounded-2xl bg-[#E87A54] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {status === 'sending' && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                참여할게요
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
