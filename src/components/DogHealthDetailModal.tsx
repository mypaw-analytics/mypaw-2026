import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  ExternalLink,
  Flame,
  Footprints,
  HeartPulse,
  ShoppingBag,
  Sparkles,
  Utensils,
} from 'lucide-react';
import {DogProfile, WalkLog, WeatherCondition} from '../types';
import {useBackHandler} from '../utils/backHistory';
import {
  DogLifeStage,
  buildDogFeedingAndCareGuide,
  calculateDogAgeInfo,
  calculateDogVetHealthStats,
} from '../utils/dogCare';
import {StoreFilterCategory} from '../utils/storeProducts';
import {DogAvatar} from './DogAvatar';
import {useCardExpand} from '../utils/useCardExpand';

interface DogHealthDetailModalProps {
  dog: DogProfile | null;
  logs: WalkLog[];
  weather: WeatherCondition;
  onClose: () => void;
  onOpenStoreCategory?: (category: StoreFilterCategory, dogId?: string) => void;
}

const LIFE_STAGE_BADGE_STYLE: Record<DogLifeStage, string> = {
  puppy: 'bg-[#EEF5FD] text-[#1D4ED8] border-[#C9DDF8]',
  adult: 'bg-[#EEF6F0] text-[#225536] border-[#C1E2C9]',
  senior: 'bg-[#FFF4E4] text-[#9A5B12] border-[#ECCA9E]',
};

export function DogHealthDetailModal({
  dog,
  logs,
  weather,
  onClose,
  onOpenStoreCategory,
}: DogHealthDetailModalProps) {
  const {rootRef, requestClose} = useCardExpand(Boolean(dog), onClose);
  useBackHandler(Boolean(dog), requestClose, 'dog-health-detail');

  if (!dog) return null;

  const ageInfo = calculateDogAgeInfo(dog.birthDate, dog.ageYears ?? 3);
  const vetStats = calculateDogVetHealthStats(dog, logs, weather);
  const guide = buildDogFeedingAndCareGuide(dog, vetStats, ageInfo);

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${dog.name} 건강 급여 가이드 상세`}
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
            className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-sm font-bold text-[#2D2622] hover:bg-[#FBF8F4] transition-colors inline-flex items-center gap-1"
          >
            <ChevronLeft size={20} className="text-[#E87A54]" aria-hidden="true" />
            <span>뒤로가기</span>
          </button>

          <h2 className="text-sm sm:text-base font-bold text-[#2D2622] truncate">
            {dog.name} 건강 · 급여 가이드
          </h2>

          <div className="w-20 flex justify-end shrink-0">
            <span className="px-2 py-0.5 rounded-lg bg-[#FFF3EB] border border-[#F2DFCD] text-[10.5px] font-bold text-[#C85A32] tabular-nums">
              {dog.weightKg.toFixed(1)}kg
            </span>
          </div>
        </div>

        {/* Scrollable Detail Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 pb-8">
          {/* Dog Profile Summary Card */}
          <section className="bg-white rounded-3xl border border-[#EFE7DD] p-4 shadow-xs space-y-3">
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
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-bold ${LIFE_STAGE_BADGE_STYLE[ageInfo.lifeStage]}`}
                  >
                    {ageInfo.lifeStageLabel}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#4A4039] tabular-nums">
                  {dog.breed} · {ageInfo.ageLabel} · {dog.weightKg.toFixed(1)}kg
                  {dog.isNeutered !== undefined
                    ? ` · ${dog.isNeutered ? '중성화 완료' : '중성화 전'}`
                    : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-2xl bg-[#FFF8F2] border border-[#F2DFCD] px-3 py-2">
                <p className="text-[10.5px] font-medium text-[#8C624A]">일일 권장 칼로리</p>
                <p className="text-sm sm:text-base font-bold text-[#C85A32] tabular-nums">
                  {vetStats.derKcal} kcal
                </p>
              </div>
              <div className="rounded-2xl bg-[#F4F9F5] border border-[#D8E9DC] px-3 py-2">
                <p className="text-[10.5px] font-medium text-[#356F4B]">하루 권장 음수</p>
                <p className="text-sm sm:text-base font-bold text-[#225536] tabular-nums">
                  {vetStats.dailyWaterMl} ml
                </p>
              </div>
              <div className="rounded-2xl bg-[#F7F3ED] border border-[#E8DFD4] px-3 py-2">
                <p className="text-[10.5px] font-medium text-[#6B6058]">기초대사(RER)</p>
                <p className="text-sm sm:text-base font-bold text-[#2D2622] tabular-nums">
                  {vetStats.rerKcal} kcal
                </p>
              </div>
            </div>
          </section>

          {/* 1. Daily Calories & Dry Food Spoon/Cup Conversion */}
          <section className="bg-white rounded-3xl border border-[#EFE7DD] p-4 sm:p-5 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[#FFF3EB] text-[#E87A54] flex items-center justify-center shrink-0">
                  <Utensils size={17} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#2D2622]">
                    사료 급여량 일상 환산 가이드
                  </h3>
                  <p className="text-[11px] text-[#7A6F67]">{vetStats.derConditionLabel} 기준</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-[#FFF8F2] border border-[#F2DFCD] text-xs font-bold text-[#C85A32] tabular-nums whitespace-nowrap">
                하루 {vetStats.derKcal} kcal
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#FFF9F4] border border-[#F2DFCD] p-3">
                <p className="text-[11px] font-semibold text-[#8C624A] flex items-center gap-1">
                  <Flame size={12} className="text-[#E87A54]" aria-hidden="true" />
                  <span>어른 숟가락 기준 (하루)</span>
                </p>
                <p className="text-base sm:text-lg font-bold text-[#2D2622] tabular-nums mt-0.5">
                  약 {guide.spoonsRangeText}
                </p>
                <p className="text-[11px] font-medium text-[#A45B37] tabular-nums">
                  한 끼 약 {guide.perMealSpoonsRangeText} ({guide.mealsPerDay}회 기준)
                </p>
              </div>

              <div className="rounded-2xl bg-[#FFF9F4] border border-[#F2DFCD] p-3">
                <p className="text-[11px] font-semibold text-[#8C624A]">종이컵 · 무게 환산</p>
                <p className="text-base sm:text-lg font-bold text-[#2D2622] tabular-nums mt-0.5">
                  약 {guide.foodCupsText}
                </p>
                <p className="text-[11px] font-medium text-[#A45B37] tabular-nums">
                  건사료 약 {guide.kibbleGramsPerDay}g / 일
                </p>
              </div>
            </div>

            <p className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] px-3.5 py-3 text-xs sm:text-sm text-[#2D2622] leading-relaxed font-medium">
              {guide.feedingSummarySentence}
            </p>

            <p className="text-[11px] text-[#8E8279] leading-snug">
              ※ 일반 건사료 평균(3.5~3.8kcal/g, 어른 밥숟가락 1스푼 약 10~12g, 종이컵 1컵 약 85g) 기준이며 간식을 줄 경우 사료량을 조금 줄여 주세요.
            </p>
          </section>

          {/* 2. Daily Water Intake & Paper Cup Conversion */}
          <section className="bg-white rounded-3xl border border-[#EFE7DD] p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[#EBF3FA] text-[#3B76A8] flex items-center justify-center shrink-0">
                  <Droplets size={17} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#2D2622]">
                    하루 권장 음수량 가이드
                  </h3>
                  <p className="text-[11px] text-[#7A6F67]">표준 종이컵(180ml) 기준 환산</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-[#EBF3FA] border border-[#C7DDF0] text-xs font-bold text-[#2B5D88] tabular-nums whitespace-nowrap">
                {vetStats.dailyWaterMl} ml / {guide.waterCupsDecimalText}
              </span>
            </div>

            <p className="rounded-2xl bg-[#F4F8FC] border border-[#DCE8F4] px-3.5 py-3 text-xs sm:text-sm text-[#2D2622] leading-relaxed font-medium">
              {guide.waterSummarySentence}
            </p>
          </section>

          {/* 3. Daily Recommended Walk & Condition Tip */}
          <section className="bg-white rounded-3xl border border-[#EFE7DD] p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[#EEF6F0] text-[#356F4B] flex items-center justify-center shrink-0">
                  <Footprints size={17} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#2D2622]">
                    오늘의 산책 · 컨디션 케어 팁
                  </h3>
                  <p className="text-[11px] text-[#7A6F67] tabular-nums">
                    오늘 {vetStats.todayWalkMinutes}분 산책 ({vetStats.todayBurnedCalories}kcal 소모) · 최근 7일 {vetStats.weeklyWalkCount}회
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-[#EEF6F0] border border-[#C1E2C9] text-xs font-bold text-[#225536] tabular-nums whitespace-nowrap">
                권장 {vetStats.recommendedWalkMinutes}분/일
              </span>
            </div>

            <div className="rounded-2xl bg-[#F4F9F5] border border-[#DCEAD9] px-3.5 py-3 flex items-start gap-2.5">
              <HeartPulse
                size={16}
                className="text-[#356F4B] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="text-xs sm:text-sm text-[#2D2622] leading-relaxed font-medium">
                {guide.walkConditionTip}
              </p>
            </div>
          </section>

          {/* 4. Affiliate / Brand Recommendation Banner Slot */}
          <section
            aria-label="우리 아이 맞춤 추천 사료 및 영양제"
            className="rounded-3xl bg-gradient-to-br from-[#FFF6EC] via-white to-[#FFF0E6] border border-[#F2CFAF] p-4 sm:p-5 space-y-3 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-[#2D2622] flex items-center gap-1.5">
                <span aria-hidden="true">🎁</span>
                <span>우리 아이 맞춤 추천 사료 & 영양제</span>
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-white/90 border border-[#EBD5BE] text-[10px] font-semibold text-[#8E6244] whitespace-nowrap">
                맞춤 제휴 추천
              </span>
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFF3EB] border border-[#F4CBB5] text-[10.5px] font-bold text-[#C85A32]">
                <Sparkles size={10} aria-hidden="true" />
                <span>{guide.affiliateBanner.badgeText}</span>
              </span>
              <p className="text-sm font-bold text-[#2D2622] leading-snug">
                {guide.affiliateBanner.headline}
              </p>
              <p className="text-xs text-[#574D46] leading-relaxed">
                {guide.affiliateBanner.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {guide.affiliateBanner.keywords.map((kw) => (
                <span
                  key={kw}
                  className="px-2 py-0.5 rounded-lg bg-white border border-[#EFE2D4] text-[10.5px] font-semibold text-[#6B5A4D]"
                >
                  {kw}
                </span>
              ))}
            </div>

            {onOpenStoreCategory ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const targetCat = guide.affiliateBanner.storeCategory;
                    const targetDogId = dog.id;
                    onClose();
                    onOpenStoreCategory(targetCat, targetDogId);
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E87A54] text-white text-xs sm:text-sm font-bold hover:bg-[#D96943] transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <ShoppingBag size={15} aria-hidden="true" />
                  <span>{guide.affiliateBanner.ctaLabel}</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
                <div className="flex justify-center">
                  <a
                    href={guide.affiliateBanner.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    referrerPolicy="no-referrer"
                    data-affiliate-slot={guide.affiliateBanner.productKey}
                    data-search-keyword={guide.affiliateBanner.searchKeyword}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8E6244] hover:text-[#C85A32] py-0.5"
                  >
                    <span>네이버 쇼핑에서 바로 검색</span>
                    <ExternalLink size={11} aria-hidden="true" />
                  </a>
                </div>
              </div>
            ) : (
              <a
                href={guide.affiliateBanner.href}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
                data-affiliate-slot={guide.affiliateBanner.productKey}
                data-search-keyword={guide.affiliateBanner.searchKeyword}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E87A54] text-white text-xs sm:text-sm font-bold hover:bg-[#D96943] transition-colors flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>상품 보러가기</span>
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
