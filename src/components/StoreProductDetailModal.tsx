import {ChevronLeft, ChevronRight, ExternalLink, Heart, Package, Tag, Thermometer} from 'lucide-react';
import {useState} from 'react';
import {DogProfile, WeatherCondition} from '../types';
import {useBackHandler} from '../utils/backHistory';
import {STORE_CATEGORIES, StoreProduct, getStoreProductHref} from '../utils/storeProducts';
import {useCardExpand} from '../utils/useCardExpand';
import {SmartProductImage} from './SmartProductImage';

interface StoreProductDetailModalProps {
  product: StoreProduct | null;
  activeDog: DogProfile | null;
  weather: WeatherCondition;
  isFavorited: boolean;
  onToggleFavorite: (productId: string) => void;
  onClose: () => void;
}

function buildWeatherNote(product: StoreProduct, tempC: number): string | null {
  const isCold = tempC <= 10;
  const isHot = tempC >= 23;
  switch (product.weatherFocus) {
    case 'cold':
      return isCold
        ? `오늘처럼 ${tempC}°C로 쌀쌀한 날 산책에 잘 맞는 상품이에요.`
        : '기온이 10°C 아래로 떨어지는 쌀쌀한 날 산책에 특히 잘 맞아요.';
    case 'hot':
      return isHot
        ? `오늘처럼 ${tempC}°C로 더운 날 산책에 잘 맞는 상품이에요.`
        : '기온이 23°C를 넘는 더운 날 산책에 특히 잘 맞아요.';
    case 'mild':
      return !isCold && !isHot
        ? `오늘처럼 ${tempC}°C의 선선한 날 산책에 잘 맞는 상품이에요.`
        : '10~22°C의 선선한 날 산책에 특히 잘 맞아요.';
    case 'always':
      return '계절과 상관없이 매일 쓰기 좋은 상품이에요.';
    default:
      return null;
  }
}

/** 이름 뒤에 '와/과'를 받침에 맞게 붙여요 (몽이와, 초코와, 보리와 / 밤과) */
function withWa(name: string): string {
  const last = name.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return `${name}와(과)`;
  return `${name}${code % 28 === 0 ? '와' : '과'}`;
}

/** 마포 스토어 상품 상세 화면 (카드를 탭하면 열려요) */
export function StoreProductDetailModal({
  product,
  activeDog,
  weather,
  isFavorited,
  onToggleFavorite,
  onClose,
}: StoreProductDetailModalProps) {
  const {rootRef, requestClose} = useCardExpand(Boolean(product), onClose);
  useBackHandler(Boolean(product), requestClose, 'store-product-detail');
  const [imageFailedFor, setImageFailedFor] = useState<string | null>(null);

  if (!product) return null;

  const tempC = Math.round(weather.tempC * 10) / 10;
  const categoryLabel = STORE_CATEGORIES.find((c) => c.id === product.category);
  const weatherNote = buildWeatherNote(product, tempC);
  const href = getStoreProductHref(product);
  const hasImage = product.imageUrl.trim().length > 0 && imageFailedFor !== product.id;
  const hasPrice = Boolean(product.priceText && product.priceText.trim().length > 0);
  const isCoupang = product.affiliateUrl.trim().length > 0;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} 상품 상세`}
      className="fixed inset-0 z-50 bg-[#FBF8F4] sm:bg-black/45 sm:backdrop-blur-sm flex items-stretch sm:items-center justify-center sm:p-4"
      onClick={requestClose}
    >
      <div
        className="w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-lg bg-[#FBF8F4] sm:rounded-3xl sm:border sm:border-[#EFE7DD] sm:shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 상단 바 (header 태그는 앱 빌더에서 숨겨질 수 있어 div 사용) */}
        <div
          className="shrink-0 bg-white/95 backdrop-blur-md border-b border-[#EFE7DD] px-3 sm:px-5 h-14 flex items-center justify-between gap-2"
          style={{boxSizing: 'content-box', paddingTop: 'env(safe-area-inset-top, 0px)'}}
        >
          <button
            type="button"
            onClick={requestClose}
            aria-label="뒤로가기"
            className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-sm font-bold text-[#2D2622] hover:bg-[#FBF8F4] transition-colors inline-flex items-center gap-1 shrink-0"
          >
            <ChevronLeft size={20} className="text-[#E87A54]" aria-hidden="true" />
            <span>뒤로가기</span>
          </button>
          <h2 className="text-sm font-bold text-[#2D2622] truncate">상품 상세</h2>
          <button
            type="button"
            onClick={() => onToggleFavorite(product.id)}
            aria-label={isFavorited ? '찜 해제' : '찜하기'}
            aria-pressed={isFavorited}
            data-pop
            data-haptic="10"
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
              isFavorited ? 'text-[#D9483B]' : 'text-[#6B6058] hover:text-[#D9483B]'
            }`}
          >
            <Heart size={20} fill={isFavorited ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        </div>

        {/* 본문 */}
        <div className="flex-1 overflow-y-auto">
          <div className="bg-white">
            <div className="w-full aspect-square max-h-[420px] mx-auto flex items-center justify-center overflow-hidden">
              {hasImage ? (
                <div className="w-full h-full p-4">
                  <SmartProductImage
                    src={product.hdImageUrl || product.imageUrl}
                    alt={product.name}
                    onError={() => setImageFailedFor(product.id)}
                  />
                </div>
              ) : (
                <div className="w-full h-full bg-[#F3F4F6] flex flex-col items-center justify-center gap-2 text-[#9CA3AF]">
                  <Package size={40} strokeWidth={1.5} aria-hidden="true" />
                  <span className="text-xs font-semibold text-[#6B7280]">상품 이미지 준비중</span>
                </div>
              )}
            </div>
          </div>

          <div className="px-4 sm:px-5 py-4 space-y-4">
            {/* 이름 · 뱃지 · 가격 */}
            <section className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {categoryLabel && (
                  <span className="px-2 py-0.5 rounded-lg bg-[#F5EFE8] text-[11px] font-semibold text-[#6B6058]">
                    {categoryLabel.emoji ? `${categoryLabel.emoji} ` : ''}
                    {categoryLabel.label}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-lg bg-[#FFF6EE] border border-[#F2DFCD] text-[11px] font-bold text-[#C85A32]">
                  {product.badge}
                </span>
                {product.reviewCountLabel && (
                  <span className="text-[11px] font-semibold text-[#8E8279] tabular-nums">
                    {product.reviewCountLabel}
                  </span>
                )}
              </div>
              <h3 className="text-lg font-bold text-[#2D2622] leading-snug">{product.name}</h3>
              {hasPrice ? (
                <p className="flex items-baseline gap-2">
                  <span className="text-xs text-[#8E8279]">참고가</span>
                  <span className="text-xl font-extrabold text-[#2D2622] tabular-nums">
                    {product.priceText}
                  </span>
                </p>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFF6EE] border border-[#F2DFCD] text-xs font-bold text-[#C85A32]">
                  <Tag size={12} aria-hidden="true" />
                  <span>{isCoupang ? '쿠팡 실시간 할인가' : '최저가 혜택 확인'}</span>
                </span>
              )}
              {hasPrice && (
                <p className="text-[11px] text-[#9A8E85]">
                  가격은 판매처에서 수시로 바뀔 수 있어요. 정확한 가격은 구매 페이지에서 확인해 주세요.
                </p>
              )}
            </section>

            {/* 추천 포인트 */}
            {product.review && (
              <section className="rounded-2xl bg-white border border-[#EFE7DD] p-4 space-y-1.5">
                <p className="text-xs font-bold text-[#C85A32]">추천 포인트</p>
                <p className="text-sm text-[#2D2622] leading-relaxed">{product.review}</p>
              </section>
            )}

            {/* 상세 설명 (Supabase detail 컬럼에 입력한 경우) */}
            {product.detail && (
              <section className="rounded-2xl bg-white border border-[#EFE7DD] p-4 space-y-1.5">
                <p className="text-xs font-bold text-[#2D2622]">상품 설명</p>
                <p className="text-sm text-[#4A4039] leading-relaxed whitespace-pre-line">
                  {product.detail}
                </p>
              </section>
            )}

            {/* 오늘 날씨 · 우리 아이 */}
            {weatherNote && (
              <section className="rounded-2xl bg-[#FFF8F2] border border-[#F2DFCD] p-4 space-y-1.5">
                <p className="text-xs font-bold text-[#2D2622] flex items-center gap-1">
                  <Thermometer size={13} className="text-[#E87A54]" aria-hidden="true" />
                  <span>
                    {activeDog ? `${withWa(activeDog.name)} 오늘 산책할 때` : '오늘 산책할 때'}
                  </span>
                </p>
                <p className="text-sm text-[#4A4039] leading-relaxed">{weatherNote}</p>
              </section>
            )}

            <p className="text-[11px] text-[#9A8E85] leading-relaxed text-center pb-2">
              이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.
            </p>
          </div>
        </div>

        {/* 하단 구매 버튼 */}
        <div
          className="shrink-0 bg-white border-t border-[#EFE7DD] px-4 pt-3"
          style={{paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))'}}
        >
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            data-store-product={product.id}
            className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#E87A54] hover:bg-[#D96943] text-white text-sm font-bold transition-colors flex items-center justify-center gap-1.5 shadow-sm"
          >
            <span>최저가 보러가기</span>
            <ChevronRight size={16} aria-hidden="true" />
            <ExternalLink size={12} className="opacity-85" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
