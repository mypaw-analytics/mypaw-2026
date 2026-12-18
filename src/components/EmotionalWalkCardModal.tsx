import {
  Award,
  Check,
  Clock,
  Compass,
  Copy,
  Download,
  Flame,
  Footprints,
  Heart,
  Moon,
  Share2,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {BadgeIconKey} from '../utils/badges';
import {buildSvgRoutePath} from '../utils/routePath';
import {
  EmotionalWalkCardData,
  WALK_CARD_THEMES,
  WalkCardThemeId,
  buildEmotionalSummaryText,
  renderWalkCardPngBlob,
  withWa,
} from '../utils/walkCardCanvas';

interface EmotionalWalkCardModalProps {
  open: boolean;
  data: EmotionalWalkCardData;
  onClose: () => void;
}

function renderCardBadgeIcon(key: BadgeIconKey, size = 15) {
  switch (key) {
    case 'award':
      return <Award size={size} aria-hidden="true" />;
    case 'sun':
      return <Sun size={size} aria-hidden="true" />;
    case 'moon':
      return <Moon size={size} aria-hidden="true" />;
    case 'compass':
      return <Compass size={size} aria-hidden="true" />;
    case 'clock':
      return <Clock size={size} aria-hidden="true" />;
    case 'footprints':
      return <Footprints size={size} aria-hidden="true" />;
    case 'flame':
      return <Flame size={size} aria-hidden="true" />;
    case 'users':
      return <Users size={size} aria-hidden="true" />;
  }
}

export function EmotionalWalkCardModal({
  open,
  data,
  onClose,
}: EmotionalWalkCardModalProps) {
  const [themeId, setThemeId] = useState<WalkCardThemeId>('sunset');
  const [busyAction, setBusyAction] = useState<'share' | 'download' | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  // 앱(웹뷰) 안에서는 다운로드가 새 화면으로 열려버려서, 이미지를 띄우고 길게 눌러 저장하게 해요
  const [webviewImageUrl, setWebviewImageUrl] = useState<string | null>(null);
  const isInAppWebView =
    typeof navigator !== 'undefined' &&
    (/; wv\)/.test(navigator.userAgent) ||
      (/iPhone|iPad|iPod/.test(navigator.userAgent) && !/Safari\//.test(navigator.userAgent)));

  useEffect(() => {
    return () => {
      if (webviewImageUrl) URL.revokeObjectURL(webviewImageUrl);
    };
  }, [webviewImageUrl]);

  useEffect(() => {
    if (!open) return;
    setCopiedText(false);
    setFeedbackMessage('');

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const theme = WALK_CARD_THEMES[themeId];
  const svgPath = buildSvgRoutePath(data.routePoints, 800, 380);
  const firstPt = data.routePoints[0];
  const lastPt = data.routePoints[data.routePoints.length - 1];
  const shownBadges = data.unlockedBadges.slice(0, 4);
  const extraBadgeCount = Math.max(0, data.unlockedBadges.length - shownBadges.length);

  const triggerPngDownload = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    if (isInAppWebView) {
      setWebviewImageUrl(url);
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = `mypaw-card-${data.date}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadImage = async () => {
    setBusyAction('download');
    setFeedbackMessage('');
    try {
      const blob = await renderWalkCardPngBlob(data, themeId);
      triggerPngDownload(blob);
      setFeedbackMessage(
        isInAppWebView
          ? '이미지를 길게 눌러 "이미지 저장"을 선택해 주세요.'
          : '감성 산책 카드 이미지가 저장되었어요.',
      );
    } catch {
      setFeedbackMessage('이미지 저장 중 문제가 발생했어요. 다시 시도해 주세요.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopySummary = async () => {
    const text = buildEmotionalSummaryText(data);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setFeedbackMessage('오늘의 산책 요약 문구를 클립보드에 복사했어요.');
      window.setTimeout(() => setCopiedText(false), 2500);
    } catch {
      setFeedbackMessage('클립보드 복사를 사용할 수 없는 환경이에요. 이미지 저장을 이용해 보세요.');
    }
  };

  const handleShareCard = async () => {
    setBusyAction('share');
    setFeedbackMessage('');
    const summaryText = buildEmotionalSummaryText(data);
    try {
      const blob = await renderWalkCardPngBlob(data, themeId);
      const file = new File([blob], `mypaw-card-${data.date}.png`, {
        type: 'image/png',
      });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function'
      ) {
        const canShareFiles =
          typeof navigator.canShare === 'function' &&
          navigator.canShare({files: [file]});

        if (canShareFiles) {
          await navigator.share({
            title: `${data.dogNamesText}의 감성 산책 카드`,
            text: summaryText,
            files: [file],
          });
          setFeedbackMessage('감성 산책 카드를 공유했어요!');
          return;
        }

        await navigator.share({
          title: `${data.dogNamesText}의 감성 산책 카드`,
          text: summaryText,
        });
        triggerPngDownload(blob);
        setFeedbackMessage('요약 내용을 공유하고 카드 이미지도 함께 저장했어요.');
        return;
      }

      // Desktop/unsupported Web Share fallback: download PNG + copy summary
      triggerPngDownload(blob);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText).catch(() => undefined);
      }
      setFeedbackMessage(
        isInAppWebView
          ? '이미지를 길게 눌러 저장하고, 복사된 요약 문구와 함께 올려보세요!'
          : '카드 이미지를 저장하고 요약 문구도 복사했어요. 원하는 곳에 바로 올려보세요!',
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setFeedbackMessage('');
      } else {
        setFeedbackMessage('공유를 완료하지 못했어요. 아래 이미지 저장 버튼을 눌러보세요.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="emotional-card-title"
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-[#2D2622]/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-[#FFFDF9] rounded-t-3xl sm:rounded-3xl border border-[#EFE7DD] shadow-2xl overflow-hidden max-h-[94vh] flex flex-col"
      >
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-[#EFE7DD] bg-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-xs font-medium text-[#A45B37]">하루 마무리 요약</p>
            <h2 id="emotional-card-title" className="text-base sm:text-lg font-bold text-[#2D2622]">
              오늘의 감성 산책 카드
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="감성 산책 카드 닫기"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FBF8F4] text-[#574D46] hover:bg-[#EFE7DD] flex items-center justify-center transition-colors shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Preview & Theme Controls */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Theme Switcher */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B6058]">카드 분위기</span>
            <div
              role="group"
              aria-label="감성 산책 카드 테마 선택"
              className="grid grid-cols-3 p-1 bg-[#EFE7DD]/75 rounded-xl gap-1"
            >
              {(Object.keys(WALK_CARD_THEMES) as WalkCardThemeId[]).map((id) => {
                const t = WALK_CARD_THEMES[id];
                const active = themeId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setThemeId(id)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#2D2622] shadow-sm'
                        : 'text-[#6B6058] hover:text-[#2D2622]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Emotional Postcard Preview */}
          <div
            style={{
              background: `linear-gradient(155deg, ${theme.bgStart}, ${theme.bgEnd})`,
            }}
            className="rounded-3xl p-4 sm:p-5 border border-[#EFE7DD]/60"
          >
            <article
              style={{
                backgroundColor: theme.surfaceBg,
                borderColor: theme.borderColor,
              }}
              className="rounded-2xl border p-4 sm:p-5 space-y-4 shadow-sm"
            >
              {/* Card Metadata Line */}
              <div
                style={{color: theme.textSecondary}}
                className="flex items-center justify-between gap-2 text-[11px] font-medium tabular-nums"
              >
                <span style={{color: theme.accent}} className="font-bold flex items-center gap-1">
                  <Heart size={12} fill="currentColor" aria-hidden="true" />
                  <span>마이포우 · 하루 산책 요약</span>
                </span>
                <span>{data.formattedDate}</span>
              </div>

              {/* Personalized Headline */}
              <div>
                <h3
                  style={{color: theme.textPrimary}}
                  className="text-lg sm:text-xl font-bold tracking-tight text-balance"
                >
                  {withWa(data.dogNamesText)} 걸은 오늘
                </h3>
                <p style={{color: theme.textSecondary}} className="text-xs mt-0.5 truncate">
                  {data.walkCountThatDay > 1
                    ? `${data.routeTitle} 외 오늘 총 ${data.walkCountThatDay}회 산책`
                    : data.routeTitle}
                </p>
              </div>

              {/* Photo / Route Map Visual Centerpiece */}
              <div
                style={{
                  borderColor: theme.borderColor,
                  backgroundColor: theme.isDark ? '#2B231F' : '#F6F1EA',
                }}
                className="relative rounded-2xl border overflow-hidden aspect-[16/10]"
              >
                {data.photoUrl ? (
                  <>
                    <img
                      src={data.photoUrl}
                      alt={`${data.dogNamesText} 오늘의 산책 사진`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                    <div className="absolute bottom-2.5 right-2.5 w-24 h-14 rounded-xl bg-white/92 backdrop-blur-sm border border-white/60 p-1 shadow-sm">
                      <svg viewBox="0 0 800 380" className="w-full h-full" aria-hidden="true">
                        <path
                          d={svgPath}
                          fill="none"
                          stroke={theme.accent}
                          strokeWidth="18"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </>
                ) : (
                  <svg
                    viewBox="0 0 800 380"
                    className="w-full h-full block"
                    aria-label="오늘 걸은 산책 경로 요약"
                    preserveAspectRatio="xMidYMid slice"
                  >
                    <rect
                      width="800"
                      height="380"
                      fill={theme.isDark ? '#2B231F' : '#F5F0E7'}
                    />
                    <path
                      d="M40,55 Q190,25 270,120 T315,280 Q160,320 55,240 Z"
                      fill={theme.isDark ? '#352C27' : '#E5F0E6'}
                    />
                    <path
                      d="M520,30 Q680,15 755,140 T670,330 Q535,310 495,190 Z"
                      fill={theme.isDark ? '#3A302B' : '#EBF3ED'}
                    />
                    <path
                      d={svgPath}
                      fill="none"
                      stroke={theme.accent}
                      strokeOpacity="0.25"
                      strokeWidth="22"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={svgPath}
                      fill="none"
                      stroke={theme.accent}
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {firstPt && (
                      <circle
                        cx={(firstPt.x / 100) * 800}
                        cy={(firstPt.y / 100) * 380}
                        r="11"
                        fill="#356F4B"
                        stroke="#FFFFFF"
                        strokeWidth="3"
                      />
                    )}
                    {lastPt && (
                      <circle
                        cx={(lastPt.x / 100) * 800}
                        cy={(lastPt.y / 100) * 380}
                        r="11"
                        fill={theme.accent}
                        stroke="#FFFFFF"
                        strokeWidth="3"
                      />
                    )}
                  </svg>
                )}
              </div>

              {/* Emotional Quote / Memo */}
              <p
                style={{color: theme.textPrimary}}
                className="text-xs sm:text-sm font-medium leading-relaxed"
              >
                {data.memo?.trim()
                  ? `“${data.memo.trim()}”`
                  : `“오늘도 ${withWa(data.dogNamesText)} 발맞춰 걸으며 행복한 추억을 남겼어요.”`}
              </p>

              {/* Daily Summary Metrics (Time, Distance, Streak) */}
              <div className="grid grid-cols-3 gap-2">
                <div
                  style={{backgroundColor: theme.accentSoft}}
                  className="rounded-xl p-2.5 text-center"
                >
                  <p style={{color: theme.textSecondary}} className="text-[11px] font-medium">
                    하루 총 시간
                  </p>
                  <p
                    style={{color: theme.textPrimary}}
                    className="text-base font-bold mt-0.5 tabular-nums"
                  >
                    {data.totalMinutes}분
                  </p>
                </div>
                <div
                  style={{backgroundColor: theme.accentSoft}}
                  className="rounded-xl p-2.5 text-center"
                >
                  <p style={{color: theme.textSecondary}} className="text-[11px] font-medium">
                    하루 총 거리
                  </p>
                  <p
                    style={{color: theme.textPrimary}}
                    className="text-base font-bold mt-0.5 tabular-nums"
                  >
                    {data.totalDistanceKm.toFixed(1)}km
                  </p>
                </div>
                <div
                  style={{backgroundColor: theme.accentSoft}}
                  className="rounded-xl p-2.5 text-center"
                >
                  <p style={{color: theme.textSecondary}} className="text-[11px] font-medium">
                    연속 산책
                  </p>
                  <p
                    style={{color: theme.textPrimary}}
                    className="text-base font-bold mt-0.5 tabular-nums"
                  >
                    {data.streakDays}일째
                  </p>
                </div>
              </div>

              {/* Earned Badges Section */}
              <div
                style={{borderColor: theme.borderColor}}
                className="pt-3 border-t space-y-2"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{color: theme.textSecondary}} className="font-semibold">
                    획득한 산책 배지 ({data.unlockedBadges.length})
                  </span>
                  {extraBadgeCount > 0 && (
                    <span style={{color: theme.accent}} className="font-semibold tabular-nums">
                      외 +{extraBadgeCount}개
                    </span>
                  )}
                </div>

                {shownBadges.length === 0 ? (
                  <p
                    style={{
                      backgroundColor: theme.accentSoft,
                      color: theme.textSecondary,
                    }}
                    className="rounded-xl px-3 py-2.5 text-xs"
                  >
                    첫 산책 배지를 향해 한 걸음씩 나아가고 있어요!
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {shownBadges.map((badge) => (
                      <div
                        key={badge.id}
                        style={{backgroundColor: theme.accentSoft}}
                        className="rounded-xl px-2.5 py-2 flex items-center gap-2 min-w-0"
                      >
                        <span
                          style={{backgroundColor: theme.accent}}
                          className="w-7 h-7 rounded-lg text-white flex items-center justify-center shrink-0"
                        >
                          {renderCardBadgeIcon(badge.icon, 14)}
                        </span>
                        <div className="min-w-0">
                          <p
                            style={{color: theme.textPrimary}}
                            className="text-xs font-bold truncate"
                          >
                            {badge.title}
                          </p>
                          <p
                            style={{color: theme.textSecondary}}
                            className="text-[10px] truncate"
                          >
                            {badge.categoryLabel}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          </div>

          {feedbackMessage && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl bg-[#EEF6F0] border border-[#C4DEC9] px-3.5 py-2.5 text-xs font-semibold text-[#225536] flex items-center gap-1.5"
            >
              <Check size={14} aria-hidden="true" />
              <span>{feedbackMessage}</span>
            </p>
          )}
        </div>

        {/* Sticky Bottom Share & Save Actions */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-[#EFE7DD] bg-white space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleShareCard()}
            disabled={busyAction !== null}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Share2 size={16} aria-hidden="true" />
            <span>
              {busyAction === 'share' ? '카드 이미지 준비 중...' : '감성 산책 카드 공유하기'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleDownloadImage()}
              disabled={busyAction !== null}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-xs font-semibold text-[#2D2622] hover:border-[#E87A54] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Download size={14} aria-hidden="true" />
              <span>{busyAction === 'download' ? '저장 중...' : '이미지 저장'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-xs font-semibold text-[#2D2622] hover:border-[#356F4B] transition-colors flex items-center justify-center gap-1.5"
            >
              {copiedText ? (
                <Check size={14} className="text-[#356F4B]" aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>{copiedText ? '복사 완료' : '요약 문구 복사'}</span>
            </button>
          </div>
        </div>
      </div>

      {webviewImageUrl && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 flex flex-col items-center justify-center p-5 gap-3"
          onClick={(e) => {
            e.stopPropagation();
            setWebviewImageUrl(null);
          }}
        >
          <p className="text-sm font-bold text-white text-center">
            이미지를 길게 눌러 &quot;이미지 저장&quot;을 선택해 주세요
          </p>
          <img
            src={webviewImageUrl}
            alt="감성 산책 카드 이미지"
            className="max-w-full max-h-[72vh] rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setWebviewImageUrl(null);
            }}
            className="min-h-[44px] px-5 rounded-xl bg-white text-sm font-bold text-[#2D2622]"
          >
            닫기
          </button>
        </div>
      )}
    </div>
  );
}
