import {Download, Loader2, MapPin, Share2, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useBackHandler} from '../utils/backHistory';
import {WalkShareCardData, drawWalkShareCard} from '../utils/walkShareCard';

interface WalkShareCardModalProps {
  data: WalkShareCardData | null;
  onClose: () => void;
}

/**
 * 산책 완료 공유 카드 화면
 * - 지원되는 폰에서는 공유 버튼으로 인스타·카톡 등에 바로 보내요.
 * - 공유가 안 되는 환경(일부 앱 안 브라우저 등)에서는 이미지 저장 또는 길게 눌러 저장하도록 안내해요.
 */
export function WalkShareCardModal({data, onClose}: WalkShareCardModalProps) {
  useBackHandler(Boolean(data), onClose, 'walk-share-card');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const [showMap, setShowMap] = useState(true);
  const hasPath = Boolean(data?.pathCoords && data.pathCoords.length > 0);

  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    setImageUrl(null);
    setFile(null);
    setFailed(false);
    setNotice('');
    drawWalkShareCard({...data, showMap})
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
        setFile(new File([blob], 'mypaw-walk.png', {type: 'image/png'}));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [data, showMap]);

  if (!data) return null;

  const canShareFile =
    file !== null &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({files: [file]});

  const handleShare = async () => {
    if (!file) return;
    try {
      await navigator.share({
        files: [file],
        title: '오늘의 산책',
        text: '마이포우로 기록한 오늘의 산책 🐾 https://mypaw-2026.vercel.app',
      });
    } catch (error) {
      // 사용자가 공유 창을 닫은 경우는 조용히 넘어가요
      if ((error as DOMException)?.name !== 'AbortError') {
        setNotice('공유가 안 되는 환경이에요. 이미지를 저장해서 올려주세요.');
      }
    }
  };

  // 앱 안 브라우저(웹뷰)에서는 다운로드 대신 이미지가 새 화면으로 열려버려서, 길게 눌러 저장하도록 안내해요
  const isInAppWebView =
    typeof navigator !== 'undefined' &&
    (/; wv\)/.test(navigator.userAgent) ||
      (/iPhone|iPad|iPod/.test(navigator.userAgent) && !/Safari\//.test(navigator.userAgent)));

  const handleSave = () => {
    if (!imageUrl) return;
    if (isInAppWebView) {
      setNotice('위 이미지를 길게 눌러 "이미지 저장"을 선택해 주세요.');
      return;
    }
    const a = document.createElement('a');
    a.href = imageUrl;
    a.download = `mypaw-walk-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setNotice('저장이 안 되면 위 이미지를 길게 눌러 저장해 주세요.');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="산책 공유 카드"
      className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-[#FBF8F4] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 h-12 shrink-0">
          <p className="text-sm font-bold text-[#2D2622]">오늘의 산책 카드</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#8E8279] hover:bg-white"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 overflow-y-auto">
          <div className="w-full aspect-[4/5] rounded-2xl overflow-hidden bg-[#FFF3EA] border border-[#F2DFCD] flex items-center justify-center">
            {imageUrl ? (
              <img src={imageUrl} alt="오늘의 산책 공유 카드" className="w-full h-full object-contain" />
            ) : failed ? (
              <p className="text-sm text-[#7A6F67] px-6 text-center">
                카드를 만들지 못했어요. 잠시 후 다시 시도해 주세요.
              </p>
            ) : (
              <Loader2 size={28} className="animate-spin text-[#E87A54]" aria-label="카드 만드는 중" />
            )}
          </div>
          {hasPath && (
            <label className="mt-3 flex items-start gap-2 rounded-xl bg-white border border-[#EFE7DD] px-3 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showMap}
                onChange={(e) => setShowMap(e.target.checked)}
                className="mt-0.5 accent-[#E87A54]"
              />
              <span className="text-xs text-[#4A4039] leading-relaxed">
                <span className="font-bold inline-flex items-center gap-1">
                  <MapPin size={12} className="text-[#E87A54]" aria-hidden="true" />
                  실제 지도 보여주기
                </span>
                <br />
                <span className="text-[#8E8279]">
                  사는 곳이 드러나지 않게 출발·도착 지점 주변 200m는 자동으로 가려요. 짧은 산책은 지도 없이 경로 모양만 보여줘요.
                </span>
              </span>
            </label>
          )}
          {notice && <p className="text-xs text-[#7A6F67] text-center mt-2">{notice}</p>}
        </div>

        <div className="p-4 grid gap-2 shrink-0">
          {canShareFile && (
            <button
              type="button"
              onClick={handleShare}
              data-haptic="10"
              className="min-h-[48px] rounded-2xl bg-[#E87A54] hover:bg-[#D96943] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Share2 size={16} aria-hidden="true" />
              <span>인스타·카톡으로 공유하기</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={!imageUrl}
            className={`min-h-[48px] rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 ${
              canShareFile
                ? 'bg-white border border-[#E5D9CB] text-[#4A4039] hover:bg-[#FFF8F2]'
                : 'bg-[#E87A54] hover:bg-[#D96943] text-white'
            }`}
          >
            <Download size={16} aria-hidden="true" />
            <span>이미지 저장하기</span>
          </button>
        </div>
      </div>
    </div>
  );
}
