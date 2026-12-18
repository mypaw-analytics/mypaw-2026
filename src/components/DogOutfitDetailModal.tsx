import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  ExternalLink,
  Footprints,
  MapPin,
  Shirt,
  ShoppingBag,
  Sparkles,
  Thermometer,
  Umbrella,
  Wind,
} from 'lucide-react';
import {DogProfile, WalkLog, WeatherCondition} from '../types';
import {useBackHandler} from '../utils/backHistory';
import {buildDogOutfitDetailGuide} from '../utils/recommendations';
import {StoreFilterCategory} from '../utils/storeProducts';
import {DogAvatar} from './DogAvatar';
import {useCardExpand} from '../utils/useCardExpand';

interface DogOutfitDetailModalProps {
  dog: DogProfile | null;
  logs: WalkLog[];
  weather: WeatherCondition;
  onClose: () => void;
  onOpenStoreCategory?: (category: StoreFilterCategory, dogId?: string) => void;
}

export function DogOutfitDetailModal({
  dog,
  logs,
  weather,
  onClose,
  onOpenStoreCategory,
}: DogOutfitDetailModalProps) {
  const {rootRef, requestClose} = useCardExpand(Boolean(dog), onClose);
  useBackHandler(Boolean(dog), requestClose, 'dog-outfit-detail');

  if (!dog) return null;

  const guide = buildDogOutfitDetailGuide(weather, dog, logs);
  const {recommendation} = guide;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${dog.name} 오늘의 맞춤 산책 복장 및 케어 가이드`}
      className="fixed inset-0 z-50 bg-[#FBF8F4] sm:bg-black/45 sm:backdrop-blur-sm flex items-stretch sm:items-center justify-center sm:p-4"
      onClick={requestClose}
    >
      <div
        className="w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-xl bg-[#FBF8F4] sm:rounded-3xl sm:border sm:border-[#EFE7DD] sm:shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Sticky Header with Back Button (<) */}
        <div className="shrink-0 bg-white/95 backdrop-blur-md border-b border-[#EFE7DD] px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={requestClose}
            aria-label="뒤로가기"
            className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-sm font-bold text-[#2D2622] hover:bg-[#FBF8F4] transition-colors inline-flex items-center gap-1 shrink-0"
          >
            <ChevronLeft size={20} className="text-[#E87A54]" aria-hidden="true" />
            <span>뒤로가기</span>
          </button>

          <h2 className="text-sm sm:text-base font-bold text-[#2D2622] truncate">
            오늘의 맞춤 산책 복장 &amp; 케어 가이드
          </h2>

          <div className="shrink-0 flex justify-end">
            <span className="px-2 py-0.5 rounded-lg bg-[#FFF3EB] border border-[#F2DFCD] text-[10.5px] font-bold text-[#C85A32] tabular-nums whitespace-nowrap">
              {weather.tempC}°C
            </span>
          </div>
        </div>

        {/* Scrollable Detail Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 pb-8">
          {/* 1. 오늘의 날씨 & 반려견 조건 요약 배너 */}
          <section
            aria-label="오늘의 날씨 및 반려견 조건 요약"
            className="rounded-3xl bg-gradient-to-br from-[#FFF8F1] via-white to-[#F3F8F4] border border-[#EFE4D7] p-4 sm:p-5 shadow-xs space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#7A6F67]">
              <span className="inline-flex items-center gap-1 text-[#2D2622]">
                <MapPin size={12} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                <span>{weather.locationLabel}</span>
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-white border border-[#E7DDD1] text-[#574D46] tabular-nums">
                {recommendation.tempBandLabel}
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <DogAvatar
                name={dog.name}
                size={dog.size}
                breed={dog.breed}
                character={dog.character}
                avatarMode={dog.avatarMode}
                photoUrl={dog.photoUrl}
                dimension="lg"
                active
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-base sm:text-lg font-bold text-[#2D2622]">
                    {dog.name}
                  </h3>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#FFF3EB] border border-[#F2DFCD] text-[11px] font-bold text-[#C85A32]">
                    {guide.coatLabel}종
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#EEF6F0] border border-[#C1E2C9] text-[11px] font-bold text-[#225536]">
                    {guide.lifeStageLabel}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#4A4039] tabular-nums">
                  {dog.size} · {dog.breed} · {guide.ageLabel} · {dog.weightKg.toFixed(1)}kg
                </p>
              </div>
            </div>

            {/* Live Weather Chips */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
              <div className="rounded-2xl bg-white/95 border border-[#EFE5DA] px-3 py-2">
                <p className="text-[10px] font-medium text-[#8C624A] flex items-center gap-1">
                  <Thermometer size={11} className="text-[#E87A54]" aria-hidden="true" />
                  <span>현재 / 체감</span>
                </p>
                <p className="text-xs sm:text-sm font-bold text-[#2D2622] tabular-nums mt-0.5">
                  {weather.tempC}°C / {recommendation.apparentTempC}°C
                </p>
              </div>
              <div className="rounded-2xl bg-white/95 border border-[#EFE5DA] px-3 py-2">
                <p className="text-[10px] font-medium text-[#7A6F67] flex items-center gap-1">
                  <Wind size={11} className="text-[#356F4B]" aria-hidden="true" />
                  <span>날씨 / 바람</span>
                </p>
                <p className="text-xs sm:text-sm font-bold text-[#2D2622] tabular-nums mt-0.5 truncate">
                  {weather.conditionLabel} · {weather.windSpeedMs.toFixed(1)}m/s
                </p>
              </div>
              <div className="rounded-2xl bg-white/95 border border-[#EFE5DA] px-3 py-2">
                <p className="text-[10px] font-medium text-[#3B76A8] flex items-center gap-1">
                  <Umbrella size={11} className="text-[#3B76A8]" aria-hidden="true" />
                  <span>강수 / 습도</span>
                </p>
                <p className="text-xs sm:text-sm font-bold text-[#2D2622] tabular-nums mt-0.5">
                  {weather.humidityPct !== undefined
                    ? `${weather.rainProb}% · ${weather.humidityPct}%`
                    : `${weather.rainProb}%`}
                </p>
              </div>
              <div className="rounded-2xl bg-white/95 border border-[#EFE5DA] px-3 py-2">
                <p className="text-[10px] font-medium text-[#7A6F67] flex items-center gap-1">
                  <Sparkles size={11} className="text-[#C85A32]" aria-hidden="true" />
                  <span>미세먼지</span>
                </p>
                <p className="text-xs sm:text-sm font-bold text-[#2D2622] mt-0.5">
                  {weather.dustLevel}
                </p>
              </div>
            </div>
          </section>

          {/* 2. 날씨·견종별 맞춤형 복장 & 산책 케어 상세 설명 */}
          {/* 2-1. 👕 오늘의 추천 옷차림 & 소재 가이드 */}
          <section className="bg-white rounded-3xl border border-[#EFE7DD] p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#FFF3EB] text-[#E87A54] flex items-center justify-center shrink-0">
                  <Shirt size={17} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[#2D2622]">
                    <span aria-hidden="true" className="mr-1">
                      👕
                    </span>
                    {guide.outfitMaterialGuide.title}
                  </h3>
                  <p className="text-xs font-semibold text-[#C85A32] mt-0.5">
                    {guide.outfitMaterialGuide.headline}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {recommendation.dogOutfit.items.map((item) => (
                <span
                  key={item}
                  className="px-2.5 py-1 rounded-xl bg-[#FFF8F2] border border-[#F2DFCD] text-xs font-semibold text-[#4A4039]"
                >
                  {item}
                </span>
              ))}
            </div>

            <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5 space-y-2">
              <p className="text-xs sm:text-sm text-[#2D2622] leading-relaxed font-medium">
                {guide.outfitMaterialGuide.materialAdvice}
              </p>
              <p className="text-xs text-[#6B6058] leading-relaxed border-t border-[#EFE7DD] pt-2">
                <span className="font-bold text-[#A45B37] mr-1">소재 · 착용 팁:</span>
                {guide.outfitMaterialGuide.layeringTip}
              </p>
            </div>
          </section>

          {/* 2-2. 🐾 발바닥 & 산책 전후 주의사항 */}
          <section className="bg-white rounded-3xl border border-[#EFE7DD] p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[#FFF0EB] text-[#C85A32] flex items-center justify-center shrink-0">
                <Footprints size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-[#2D2622]">
                  <span aria-hidden="true" className="mr-1">
                    🐾
                  </span>
                  {guide.pawAndWalkCareGuide.title}
                </h3>
                <p className="text-xs font-semibold text-[#B54120] mt-0.5">
                  {guide.pawAndWalkCareGuide.headline}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFF7F3] border border-[#F3D5C7] p-3.5 flex items-start gap-2.5">
              <AlertTriangle
                size={16}
                className="text-[#D96943] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="text-xs sm:text-sm text-[#2D2622] leading-relaxed font-medium">
                {guide.pawAndWalkCareGuide.surfaceWarning}
              </p>
            </div>

            <div className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5">
              <p className="text-xs sm:text-sm text-[#4A4039] leading-relaxed">
                <span className="font-bold text-[#2D2622] mr-1">귀가 후 발바닥 케어:</span>
                {guide.pawAndWalkCareGuide.postWalkCare}
              </p>
            </div>
          </section>

          {/* 2-3. ⏱️ 오늘의 적정 산책 시간 및 수분 보충 팁 */}
          <section className="bg-white rounded-3xl border border-[#EFE7DD] p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#EEF6F0] text-[#356F4B] flex items-center justify-center shrink-0">
                  <Clock size={17} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#2D2622]">
                    <span aria-hidden="true" className="mr-1">
                      ⏱️
                    </span>
                    {guide.durationAndHydrationGuide.title}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="px-2.5 py-1 rounded-xl bg-[#EEF6F0] border border-[#C1E2C9] text-[11px] font-bold text-[#225536] tabular-nums">
                  {guide.durationAndHydrationGuide.durationBadge}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-[#EBF3FA] border border-[#C7DDF0] text-[11px] font-bold text-[#2B5D88] tabular-nums">
                  {guide.durationAndHydrationGuide.waterBadge}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="rounded-2xl bg-[#F4F9F5] border border-[#DCEAD9] p-3.5 text-xs sm:text-sm text-[#2D2622] leading-relaxed font-medium">
                {guide.durationAndHydrationGuide.paceAdvice}
              </p>
              <div className="rounded-2xl bg-[#F4F8FC] border border-[#DCE8F4] p-3.5 flex items-start gap-2.5">
                <Droplets
                  size={16}
                  className="text-[#3B76A8] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs sm:text-sm text-[#2D2622] leading-relaxed font-medium">
                  {guide.durationAndHydrationGuide.hydrationTip}
                </p>
              </div>
            </div>
          </section>

          {/* 3. 하단 '오늘 날씨 추천 산책 복장 & 용품' 제휴 구매 배너 */}
          <section
            aria-label="오늘 날씨에 딱 맞는 산책 의류 및 필수 용품"
            className="rounded-3xl bg-gradient-to-br from-[#FFF6EC] via-white to-[#FFF0E6] border border-[#F2CFAF] p-4 sm:p-5 space-y-3.5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-sm sm:text-base font-bold text-[#2D2622] flex items-center gap-1.5">
                  <ShoppingBag size={17} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                  <span>
                    <span aria-hidden="true" className="mr-1">
                      🛍️
                    </span>
                    오늘 날씨에 딱 맞는 산책 의류 &amp; 필수 용품
                  </span>
                </h3>
                <p className="text-[11px] text-[#8C624A] font-medium tabular-nums">
                  {guide.weatherTierLabel} · {dog.size}({dog.weightKg.toFixed(1)}kg) 맞춤
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-white/90 border border-[#EBD5BE] text-[10px] font-semibold text-[#8E6244] whitespace-nowrap">
                제휴 상품 추천
              </span>
            </div>

            <div className="space-y-2.5">
              {guide.recommendedProducts.map((product) => (
                <div
                  key={product.id}
                  className="rounded-2xl bg-white/95 border border-[#F0DCC8] p-3.5 space-y-2.5 shadow-[0_2px_10px_rgba(164,91,55,0.06)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFF3EB] border border-[#F4CBB5] text-[10.5px] font-bold text-[#C85A32]">
                        <Sparkles size={10} aria-hidden="true" />
                        <span>{product.badge}</span>
                      </span>
                      <h4 className="text-sm font-bold text-[#2D2622] leading-snug">
                        {product.title}
                      </h4>
                    </div>
                  </div>

                  <p className="text-xs text-[#574D46] leading-relaxed">
                    {product.description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1">
                      {product.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-lg bg-[#FBF8F4] border border-[#EFE2D4] text-[10.5px] font-semibold text-[#6B5A4D]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    {onOpenStoreCategory ? (
                      <button
                        type="button"
                        onClick={() => {
                          const targetCat = product.storeCategory;
                          const targetDogId = dog.id;
                          onClose();
                          onOpenStoreCategory(targetCat, targetDogId);
                        }}
                        data-affiliate-slot={product.id}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E87A54] text-white text-xs font-bold hover:bg-[#D96943] transition-colors inline-flex items-center gap-1 shadow-xs whitespace-nowrap"
                      >
                        <ShoppingBag size={12} aria-hidden="true" />
                        <span>마포 스토어에서 보기</span>
                        <ChevronRight size={13} aria-hidden="true" />
                      </button>
                    ) : (
                      <a
                        href={product.affiliateHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        referrerPolicy="no-referrer"
                        data-affiliate-slot={product.id}
                        data-search-keyword={product.searchKeyword}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E87A54] text-white text-xs font-bold hover:bg-[#D96943] transition-colors inline-flex items-center gap-1 shadow-xs whitespace-nowrap"
                      >
                        <span>상품 보러가기</span>
                        <ChevronRight size={13} aria-hidden="true" />
                        <ExternalLink size={11} className="opacity-85" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
