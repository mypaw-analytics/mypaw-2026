import {ChevronRight, FileText, Trash2} from 'lucide-react';
import {useRef, useState} from 'react';
import {isDevDevice, setDevDevice} from '../utils/devDevice';
import {deleteAllMyData} from '../utils/cloudBackup';

/** 내강아지 탭 맨 아래: 개인정보처리방침 · 내 데이터 모두 삭제 */
export function AppInfoSection() {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [devOn, setDevOn] = useState(() => isDevDevice());
  const tapRef = useRef({count: 0, last: 0});

  // 버전 글자 7번 연속 누르기 → 개발자 기기 켜기/끄기
  const handleVersionTap = () => {
    const now = Date.now();
    const t = tapRef.current;
    t.count = now - t.last < 600 ? t.count + 1 : 1;
    t.last = now;
    if (t.count >= 7) {
      t.count = 0;
      const next = !isDevDevice();
      setDevDevice(next);
      setDevOn(next);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    const ok = await deleteAllMyData();
    if (ok) {
      window.location.reload();
      return;
    }
    setDeleting(false);
    setError('인터넷 연결을 확인하고 다시 시도해 주세요.');
  };

  return (
    <section className="rounded-3xl bg-white border border-[#EFE7DD] divide-y divide-[#F3ECE4]" aria-label="앱 정보">
      <a
        href="/privacy.html"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold text-[#2D2622]"
      >
        <span className="inline-flex items-center gap-2">
          <FileText size={16} className="text-[#8E8279]" aria-hidden="true" />
          개인정보처리방침
        </span>
        <ChevronRight size={16} className="text-[#B8ABA0]" aria-hidden="true" />
      </a>

      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold text-[#B42318] text-left"
        >
          <span className="inline-flex items-center gap-2">
            <Trash2 size={16} aria-hidden="true" />
            내 데이터 모두 삭제
          </span>
          <ChevronRight size={16} className="text-[#E7B4AE]" aria-hidden="true" />
        </button>
      ) : (
        <div className="px-4 py-4 space-y-3">
          <p className="text-sm font-bold text-[#2D2622]">정말 모두 삭제할까요?</p>
          <p className="text-xs text-[#6B6058] leading-relaxed">
            반려견 정보, 산책 기록, 내가 만든 산책로, 백업까지 모두 지워지고 되돌릴 수 없어요.
          </p>
          {error && <p className="text-xs font-semibold text-[#B42318]">{error}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirming(false);
                setError('');
              }}
              disabled={deleting}
              className="min-h-[44px] rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-sm font-bold text-[#6B6058]"
            >
              취소
            </button>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={deleting}
              className="min-h-[44px] rounded-xl bg-[#D92D20] text-white text-sm font-bold disabled:opacity-60"
            >
              {deleting ? '삭제 중...' : '모두 삭제'}
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={handleVersionTap}
        className="w-full px-4 py-3 text-center text-[11px] text-[#B8ABA0] select-none"
        aria-label="앱 버전"
      >
        마이포우 v1.0.0{devOn ? ' · 개발자 기기 (통계 제외)' : ''}
      </button>
    </section>
  );
}
