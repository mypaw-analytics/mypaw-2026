import {
  Check,
  ChevronLeft,
  Copy,
  ExternalLink,
  Footprints,
  Info,
  Loader2,
  MapPin,
  PawPrint,
  Phone,
} from 'lucide-react';
import {useState} from 'react';
import {useBackHandler} from '../utils/backHistory';
import {DiscoveredPlace, SpotCategory} from '../utils/petPlacesService';
import {useCardExpand} from '../utils/useCardExpand';

/**
 * 산책 지도 장소 상세 (하단 카드를 누르면 그 카드 자리에서 펼쳐져요)
 * - 확인된 정보(카카오 장소 정보: 이름, 분류, 거리, 주소, 전화)와
 *   추정 특징(이름·분류에서 짐작한 특징)을 구분해서 보여줘요.
 */

const CATEGORY_META: Record<SpotCategory, {emoji: string; label: string; bg: string; ring: string}> = {
  park: {emoji: '🌳', label: '공원·산책로', bg: 'bg-[#ECF7EE]', ring: 'ring-[#BBDAC5]'},
  cafe: {emoji: '☕', label: '카페', bg: 'bg-[#FFF3EB]', ring: 'ring-[#F2D2BC]'},
  restaurant: {emoji: '🍽️', label: '음식점', bg: 'bg-[#FFF8E8]', ring: 'ring-[#F3DFB0]'},
  vet: {emoji: '🏥', label: '동물병원', bg: 'bg-[#EEF5FB]', ring: 'ring-[#C9DDF0]'},
};

/** 장소 종류별로 방문 전에 챙기면 좋은 것 */
const CHECKPOINTS: Record<SpotCategory, string[]> = {
  park: [
    '외출할 때 목줄·가슴줄 착용은 법적 의무예요. 줄은 2m 이내로 잡아주세요.',
    '배변봉투를 꼭 챙기고, 배변은 바로 치워주세요.',
    '여름 한낮 뜨거운 바닥, 겨울 염화칼슘 길은 발바닥을 먼저 확인하세요.',
  ],
  cafe: [
    '반려견 동반 범위(실내·테라스)와 크기 제한을 방문 전에 전화로 확인하세요.',
    '마킹이 걱정되면 매너벨트를 준비해 주세요.',
    '다른 손님을 위해 짧은 줄을 유지하고 의자·소파에 올리지 않기로 해요.',
  ],
  restaurant: [
    '반려견 동반석이 따로 있는지, 이동장이 필요한지 먼저 확인하세요.',
    '양념된 사람 음식은 강아지에게 주지 마세요.',
    '오래 머무른다면 물그릇과 간식을 챙겨가면 좋아요.',
  ],
  vet: [
    '진료 시간과 예약 필요 여부를 방문 전에 전화로 확인하세요.',
    '접종 수첩이나 이전 진료 기록이 있다면 챙겨가세요.',
    '야간·응급 진료가 되는지는 급할 때를 대비해 미리 알아두세요.',
  ],
};

const BADGE_TONES: Record<string, string> = {
  peach: 'bg-[#FFF3EB] border-[#F5D6C3] text-[#B3542C]',
  mint: 'bg-[#EEF6F0] border-[#BBDAC5] text-[#225536]',
  sky: 'bg-[#EEF5FB] border-[#C9DDF0] text-[#285A86]',
  amber: 'bg-[#FFF8E8] border-[#F3DFB0] text-[#8B5A12]',
  lavender: 'bg-[#F4F0FB] border-[#DCD0F0] text-[#5B3F8C]',
};

function walkingMinutes(meters: number): number {
  // 강아지와 걷는 속도를 시속 약 4km(분당 약 67m)로 계산
  return Math.max(1, Math.round(meters / 67));
}

export function PlaceDetailModal({
  place,
  isRouting,
  onClose,
  onStartNavigation,
}: {
  place: DiscoveredPlace | null;
  isRouting: boolean;
  onClose: () => void;
  onStartNavigation: (place: DiscoveredPlace) => void;
}) {
  const {rootRef, requestClose} = useCardExpand(Boolean(place), onClose);
  useBackHandler(Boolean(place), requestClose, 'place-detail');
  const [copied, setCopied] = useState(false);

  if (!place) return null;

  const meta = CATEGORY_META[place.category] ?? CATEGORY_META.park;
  const address = place.roadAddress || place.address || '';
  const minutes = walkingMinutes(place.distanceMeters);
  const hasPetWord = /애견|반려견|펫|강아지|도그/.test(place.name);

  const handleCopy = async () => {
    if (!address) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(address);
      } else {
        const ta = document.createElement('textarea');
        ta.value = address;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // 복사가 막힌 환경에서는 조용히 넘어가요
    }
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${place.name} 장소 정보`}
      className="fixed inset-0 z-50 bg-[#FBF8F4] sm:bg-black/45 sm:backdrop-blur-sm flex items-stretch sm:items-center justify-center sm:p-4"
      onClick={requestClose}
    >
      <div
        className="w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-lg bg-[#FBF8F4] sm:rounded-3xl sm:border sm:border-[#EFE7DD] sm:shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 상단 바 */}
        <div
          className="shrink-0 bg-white/95 backdrop-blur-md border-b border-[#EFE7DD] px-3 sm:px-5 h-14 flex items-center gap-2"
          style={{boxSizing: 'content-box', paddingTop: 'env(safe-area-inset-top, 0px)'}}
        >
          <button
            type="button"
            onClick={requestClose}
            aria-label="뒤로가기"
            className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-sm font-bold text-[#2D2622] hover:bg-[#FBF8F4] inline-flex items-center gap-1"
          >
            <ChevronLeft size={20} className="text-[#E87A54]" aria-hidden="true" />
            <span>뒤로가기</span>
          </button>
          <h2 className="flex-1 text-center text-sm font-bold text-[#2D2622] truncate pr-16">장소 정보</h2>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-4">
          {/* 이름·분류 */}
          <section className="flex items-start gap-3.5">
            <div
              className={`w-16 h-16 rounded-2xl ${meta.bg} ring-1 ${meta.ring} flex items-center justify-center text-3xl shrink-0`}
              aria-hidden="true"
            >
              {meta.emoji}
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-bold text-[#C85A32]">{place.categoryLabel || meta.label}</p>
              <h3 className="text-xl font-extrabold text-[#2D2622] leading-snug break-keep">{place.name}</h3>
              {address && (
                <p className="text-xs text-[#7A6F67] flex items-start gap-1">
                  <MapPin size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span className="break-keep">{address}</span>
                </p>
              )}
            </div>
          </section>

          {/* 한눈에 보기 */}
          <section className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-white border border-[#EFE7DD] p-3 text-center">
              <p className="text-[11px] text-[#8E8279]">거리</p>
              <p className="text-base font-extrabold text-[#2D2622] tabular-nums mt-0.5">{place.distanceLabel}</p>
            </div>
            <div className="rounded-2xl bg-white border border-[#EFE7DD] p-3 text-center">
              <p className="text-[11px] text-[#8E8279]">강아지와 걸으면</p>
              <p className="text-base font-extrabold text-[#2D2622] tabular-nums mt-0.5">약 {minutes}분</p>
            </div>
            <div className="rounded-2xl bg-white border border-[#EFE7DD] p-3 text-center">
              <p className="text-[11px] text-[#8E8279]">반려견</p>
              <p className={`text-sm font-extrabold mt-1 ${hasPetWord ? 'text-[#356F4B]' : 'text-[#8B5A12]'}`}>
                {hasPetWord ? '반려견 전용·동반' : '동반 확인 필요'}
              </p>
            </div>
          </section>

          {/* 추정 특징 */}
          {place.conditionBadges.length > 0 && (
            <section className="rounded-2xl bg-white border border-[#EFE7DD] p-4 space-y-2.5">
              <p className="text-sm font-bold text-[#2D2622]">이런 특징이 있을 수 있어요</p>
              <div className="flex flex-wrap gap-1.5">
                {place.conditionBadges.map((badge) => (
                  <span
                    key={badge.id}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-bold ${BADGE_TONES[badge.tone] ?? BADGE_TONES.peach}`}
                  >
                    <span aria-hidden="true">{badge.emoji}</span>
                    <span>{badge.label}</span>
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-[#8E8279] leading-relaxed flex items-start gap-1">
                <Info size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>장소 이름과 분류를 보고 짐작한 특징이에요. 실제 동반 조건은 방문 전에 꼭 확인해 주세요.</span>
              </p>
            </section>
          )}

          {/* 방문 전 체크 */}
          <section className="rounded-2xl bg-[#FFF8F2] border border-[#F2DFCD] p-4 space-y-2">
            <p className="text-sm font-bold text-[#2D2622] flex items-center gap-1.5">
              <PawPrint size={14} className="text-[#E87A54]" aria-hidden="true" />
              방문 전에 챙겨요
            </p>
            <ul className="space-y-1.5">
              {CHECKPOINTS[place.category].map((tip) => (
                <li key={tip} className="text-[13px] text-[#4A4039] leading-relaxed flex gap-2">
                  <span className="text-[#E87A54] shrink-0" aria-hidden="true">•</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* 연락·주소 */}
          {(place.phone || address) && (
            <section className="rounded-2xl bg-white border border-[#EFE7DD] divide-y divide-[#F3ECE4]">
              {place.phone && (
                <a
                  href={`tel:${place.phone}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-[#2D2622]"
                >
                  <span className="flex items-center gap-2">
                    <Phone size={15} className="text-[#356F4B]" aria-hidden="true" />
                    <span className="tabular-nums">{place.phone}</span>
                  </span>
                  <span className="text-xs font-bold text-[#356F4B]">전화하기</span>
                </a>
              )}
              {address && (
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-sm text-[#2D2622] text-left"
                >
                  <span className="flex items-start gap-2 min-w-0">
                    <MapPin size={15} className="text-[#E87A54] mt-0.5 shrink-0" aria-hidden="true" />
                    <span className="break-keep">{address}</span>
                  </span>
                  <span className="text-xs font-bold text-[#C85A32] shrink-0 inline-flex items-center gap-1">
                    {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                    {copied ? '복사됨' : '복사'}
                  </span>
                </button>
              )}
            </section>
          )}

          <a
            href={place.placeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#A44A24] py-1"
          >
            <ExternalLink size={13} aria-hidden="true" />
            카카오맵에서 영업시간·리뷰 보기
          </a>
        </div>

        {/* 하단 버튼 */}
        <div
          className="shrink-0 bg-white border-t border-[#EFE7DD] px-4 pt-3"
          style={{paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))'}}
        >
          <button
            type="button"
            data-haptic="15"
            onClick={() => {
              onStartNavigation(place);
              onClose();
            }}
            className="w-full min-h-[50px] rounded-2xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-sm"
          >
            {isRouting ? (
              <>
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                <span>경로 탐색 중...</span>
              </>
            ) : (
              <>
                <Footprints size={16} aria-hidden="true" />
                <span>여기로 산책 경로 안내</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
