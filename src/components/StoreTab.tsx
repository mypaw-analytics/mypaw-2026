import {
  ChevronRight,
  ExternalLink,
  Heart,
  Package,
  ShoppingBag,
  Sparkles,
  Tag,
  Thermometer,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {DogProfile, WeatherCondition} from '../types';
import {calculateDogAgeInfo} from '../utils/dogCare';
import {
  MAPO_STORE_PRODUCTS,
  STORE_CATEGORIES,
  StoreFilterCategory,
  StoreProduct,
  fetchStoreProductsFromSupabase,
  getStoreProductHref,
} from '../utils/storeProducts';
import {DogAvatar} from './DogAvatar';
import {StoreProductDetailModal} from './StoreProductDetailModal';

export {MAPO_STORE_PRODUCTS};

interface StoreTabProps {
  dogs: DogProfile[];
  selectedDogId: string | null;
  onSelectDog: (dogId: string) => void;
  weather: WeatherCondition;
  activeCategory: StoreFilterCategory;
  onChangeCategory: (category: StoreFilterCategory) => void;
  favoriteIds: string[];
  onToggleFavorite: (productId: string) => void;
}

export function StoreTab({
  dogs,
  selectedDogId,
  onSelectDog,
  weather,
  activeCategory,
  onChangeCategory,
  favoriteIds,
  onToggleFavorite,
}: StoreTabProps) {
  const [products, setProducts] = useState<StoreProduct[]>(MAPO_STORE_PRODUCTS);
  const [isLoading, setIsLoading] = useState(true);
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({});
  const [bannerCropIds, setBannerCropIds] = useState<Record<string, boolean>>({});
  const [detailProductId, setDetailProductId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadLiveProducts() {
      setIsLoading(true);
      const remoteProducts = await fetchStoreProductsFromSupabase(controller.signal);
      if (controller.signal.aborted) return;

      if (remoteProducts && remoteProducts.length > 0) {
        setProducts(remoteProducts);
      } else {
        setProducts(MAPO_STORE_PRODUCTS);
      }
      setIsLoading(false);
    }

    void loadLiveProducts();

    return () => {
      controller.abort();
    };
  }, []);

  const activeDog = dogs.find((d) => d.id === selectedDogId) ?? dogs[0] ?? null;
  const ageInfo = activeDog
    ? calculateDogAgeInfo(activeDog.birthDate, activeDog.ageYears ?? 3)
    : null;

  const tempC = Math.round(weather.tempC * 10) / 10;
  const isCold = tempC <= 10;
  const isHot = tempC >= 23;
  const isMild = !isCold && !isHot;

  const curationSubtext = isCold
    ? `기온 ${tempC}°C의 쌀쌀한 날씨에는 보온 산책의류와 발바닥 보습 케어 용품을 우선 추천해요.`
    : isHot
      ? `기온 ${tempC}°C의 더운 날씨에는 체온을 식혀주는 쿨링 웨어와 휴대용 급수 물병이 필수예요.`
      : `산책하기 좋은 ${tempC}°C 날씨예요. 데일리 영양 간식과 관절·장 건강 영양제를 둘러보세요.`;

  const filteredProducts = products.filter((product) => {
    if (activeCategory === 'all') return true;
    if (activeCategory === 'favorites') return favoriteIds.includes(product.id);
    return product.category === activeCategory;
  });

  return (
    <div className="space-y-5">
      {/* 1. Top Personalized Weather & Dog Curation Banner */}
      <section
        aria-label="오늘의 맞춤 마포 스토어 큐레이션"
        className="rounded-3xl bg-gradient-to-br from-[#FFF6EC] via-white to-[#EEF7F1] border border-[#F2DFCD] p-4 sm:p-5 shadow-xs space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-[#F0D9C5] text-[11px] font-bold text-[#C85A32]">
            <ShoppingBag size={13} aria-hidden="true" />
            <span>MyPaw Store · 맞춤 큐레이션</span>
          </span>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 border border-[#E5DDD3] text-[11px] font-semibold text-[#4A4039] tabular-nums">
            <Thermometer size={12} className="text-[#E87A54]" aria-hidden="true" />
            <span>
              {weather.locationLabel} · {tempC}°C ({weather.conditionLabel})
            </span>
          </span>
        </div>

        <div className="flex items-start gap-3.5">
          {activeDog ? (
            <DogAvatar
              name={activeDog.name}
              size={activeDog.size}
              breed={activeDog.breed}
              character={activeDog.character}
              avatarMode={activeDog.avatarMode}
              photoUrl={activeDog.photoUrl}
              dimension="md"
              active
            />
          ) : (
            <div className="w-11 h-11 rounded-2xl bg-[#FFF3EB] border border-[#F2D5C2] text-[#E87A54] flex items-center justify-center shrink-0">
              <Sparkles size={20} aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-[#2D2622] leading-snug text-balance">
              <span aria-hidden="true" className="mr-1">
                🐾
              </span>
              오늘의 날씨, {activeDog ? activeDog.name : '우리 아이'}에게 딱 맞는 산책 &amp; 건강 큐레이션
            </h2>
            <p className="text-xs text-[#6B6058] leading-relaxed">{curationSubtext}</p>
            {activeDog && ageInfo && (
              <p className="text-[11px] font-semibold text-[#8C624A] tabular-nums">
                {activeDog.breed} · {activeDog.size}({activeDog.weightKg.toFixed(1)}kg) ·{' '}
                {ageInfo.lifeStageLabel}
              </p>
            )}
          </div>
        </div>

        {dogs.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-1 border-t border-[#F2E6D9]">
            <span className="text-[11px] font-semibold text-[#7A6F67] shrink-0 mr-1">
              추천 대상:
            </span>
            {dogs.map((dog) => {
              const selected = activeDog?.id === dog.id;
              return (
                <button
                  key={dog.id}
                  type="button"
                  onClick={() => onSelectDog(dog.id)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    selected
                      ? 'bg-[#E87A54] text-white border-[#E87A54]'
                      : 'bg-white text-[#574D46] border-[#E7DDD1] hover:bg-[#FFF5EE]'
                  }`}
                >
                  <span>{dog.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Category & Favorites Filter Chips */}
      <div
        role="tablist"
        aria-label="마포 스토어 카테고리 필터"
        className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
      >
        {STORE_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          const isFav = cat.id === 'favorites';
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChangeCategory(cat.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-semibold border transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                isActive
                  ? isFav
                    ? 'bg-[#C84B31] text-white border-[#C84B31] shadow-xs'
                    : 'bg-[#2D2622] text-white border-[#2D2622] shadow-xs'
                  : 'bg-white text-[#574D46] border-[#E7DDD1] hover:bg-[#FFF5EE] hover:border-[#E8B29A]'
              }`}
            >
              {cat.emoji && <span aria-hidden="true">{cat.emoji}</span>}
              <span>{cat.label}</span>
              {isFav && favoriteIds.length > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none tabular-nums ${
                    isActive
                      ? 'bg-white/25 text-white'
                      : 'bg-[#FFF0EB] text-[#C84B31]'
                  }`}
                >
                  {favoriteIds.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 3. 2-Column Product Grid */}
      {isLoading ? (
        <div
          aria-label="상품 목록을 불러오는 중"
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white rounded-3xl border border-[#EFE7DD] p-3.5 sm:p-4 space-y-3 animate-pulse"
            >
              <div className="w-full h-48 rounded-2xl bg-[#F3ECE4]" />
              <div className="space-y-2">
                <div className="h-4 w-20 rounded-lg bg-[#F3ECE4]" />
                <div className="h-4 w-full rounded bg-[#F3ECE4]" />
                <div className="h-3 w-3/4 rounded bg-[#F6F0E9]" />
              </div>
              <div className="pt-2 border-t border-[#F4ECE3] space-y-2">
                <div className="h-5 w-24 rounded-lg bg-[#F3ECE4]" />
                <div className="h-9 w-full rounded-xl bg-[#F3ECE4]" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <section className="bg-white rounded-3xl border border-[#EFE7DD] p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF0EB] text-[#C84B31] flex items-center justify-center mx-auto">
            <Heart size={22} aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[#2D2622]">아직 찜한 상품이 없어요</h3>
          <p className="text-xs sm:text-sm text-[#7A6F67]">
            마음에 드는 산책·건강 상품 카드의 하트(♥)를 눌러 저장해 보세요.
          </p>
          <button
            type="button"
            onClick={() => onChangeCategory('all')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E87A54] text-white text-xs sm:text-sm font-semibold hover:bg-[#D96943] transition-colors"
          >
            전체 상품 둘러보기
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {filteredProducts.map((product) => {
            const isFavorited = favoriteIds.includes(product.id);
            const isWeatherMatch =
              (isCold && product.weatherFocus === 'cold') ||
              (isHot && product.weatherFocus === 'hot') ||
              (isMild && product.weatherFocus === 'mild');
            const productHref = getStoreProductHref(product);

            return (
              <article
                key={product.id}
                role="button"
                tabIndex={0}
                aria-label={`${product.name} 상세 보기`}
                onClick={() => setDetailProductId(product.id)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDetailProductId(product.id);
                  }
                }}
                className={`cursor-pointer bg-white rounded-3xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all shadow-[0_6px_20px_-12px_rgba(45,38,34,0.14)] ${
                  isWeatherMatch
                    ? 'border-[#F0BFA2] ring-1 ring-[#F4D4BE]'
                    : 'border-[#EFE7DD] hover:border-[#E5CBB8]'
                }`}
              >
                <div className="space-y-2.5">
                  {/* Thumbnail (Tall h-48 Product Photo Frame or Gray '상품 준비중' Placeholder) + Favorite Heart */}
                  <div className="relative">
                    <div className="w-full h-48 rounded-2xl border border-[#EFE7DD]/80 bg-white overflow-hidden relative flex items-center justify-center">
                      {product.imageUrl.trim().length > 0 && !failedImageIds[product.id] ? (
                        (() => {
                          const isVerticalBanner =
                            bannerCropIds[product.id] ??
                            /coupangcdn\.com.*\/banner\//i.test(product.imageUrl);

                          return (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onLoad={(e) => {
                                const img = e.currentTarget;
                                const isTallPortrait =
                                  img.naturalWidth > 0 &&
                                  img.naturalHeight >= img.naturalWidth * 1.35;
                                setBannerCropIds((prev) =>
                                  prev[product.id] === isTallPortrait
                                    ? prev
                                    : {...prev, [product.id]: isTallPortrait},
                                );
                              }}
                              onError={() =>
                                setFailedImageIds((prev) => ({
                                  ...prev,
                                  [product.id]: true,
                                }))
                              }
                              className={
                                isVerticalBanner
                                  ? 'absolute top-0 left-1/2 -translate-x-1/2 -translate-y-[12%] w-[160%] max-w-none h-[216%] object-contain object-top bg-white'
                                  : 'w-full h-full object-cover bg-white'
                              }
                            />
                          );
                        })()
                      ) : (
                        <div
                          aria-label={`${product.name} 상품 이미지 준비중`}
                          className="w-full h-full bg-[#F3F4F6] flex flex-col items-center justify-center gap-1.5 px-2 text-[#9CA3AF]"
                        >
                          <Package size={28} strokeWidth={1.75} aria-hidden="true" />
                          <span className="text-[11px] font-semibold text-[#6B7280]">
                            상품 준비중
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(product.id);
                      }}
                      aria-label={
                        isFavorited
                          ? `${product.name} 찜 해제`
                          : `${product.name} 찜하기`
                      }
                      aria-pressed={isFavorited}
                      data-pop
                      data-haptic="10"
                      className={`absolute top-2 right-2 z-10 w-9 h-9 rounded-full border bg-white/80 backdrop-blur-sm shadow-sm flex items-center justify-center transition-colors ${
                        isFavorited
                          ? 'border-[#F3BFA9] text-[#D9483B]'
                          : 'border-[#E5DDD3]/90 text-[#6B6058] hover:text-[#D9483B]'
                      }`}
                    >
                      <Heart
                        size={16}
                        fill={isFavorited ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    </button>

                    {isWeatherMatch && (
                      <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-lg bg-[#E87A54] text-white text-[10px] font-bold shadow-xs">
                        오늘 날씨 추천
                      </span>
                    )}
                  </div>

                  {/* Popularity Badge + Cumulative Review Count + Title + 1-line Review */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#FFF6EE] border border-[#F2DFCD] text-[10px] sm:text-[10.5px] font-bold text-[#C85A32] whitespace-nowrap">
                        {product.badge}
                      </span>
                      {product.reviewCountLabel && (
                        <span className="text-[10px] font-semibold text-[#8E8279] tabular-nums whitespace-nowrap">
                          {product.reviewCountLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#2D2622] leading-snug line-clamp-2">
                      {product.name}
                    </h3>
                    {product.review && (
                      <p className="text-[11px] text-[#7A6F67] leading-snug line-clamp-2">
                        {product.review}
                      </p>
                    )}
                  </div>
                </div>

                {/* Price / Live Discount Info + CTA Link */}
                <div className="space-y-2 pt-1.5 border-t border-[#F4ECE3]">
                  {product.priceText && product.priceText.trim().length > 0 ? (
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-[10.5px] text-[#8E8279] font-medium">참고가</span>
                      <span className="text-sm sm:text-base font-extrabold text-[#2D2622] tabular-nums">
                        {product.priceText}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-1 min-h-[24px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFF6EE] border border-[#F2DFCD] text-[11px] font-bold text-[#C85A32] whitespace-nowrap">
                        <Tag size={11} aria-hidden="true" />
                        <span>
                          {product.affiliateUrl.trim().length > 0
                            ? '쿠팡 실시간 할인가'
                            : '최저가 혜택 확인'}
                        </span>
                      </span>
                    </div>
                  )}

                  <a
                    href={productHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    referrerPolicy="no-referrer"
                    data-store-product={product.id}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full min-h-[38px] px-2.5 py-2 rounded-xl bg-[#E87A54] hover:bg-[#D96943] text-white text-[11.5px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1 shadow-xs whitespace-nowrap"
                  >
                    <span>최저가 보러가기</span>
                    <ChevronRight size={13} aria-hidden="true" />
                    <ExternalLink size={10} className="opacity-85 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 4. Affiliate Disclosure Footer */}
      <div className="rounded-2xl bg-[#F5EFE8] border border-[#E5D9CB] px-4 py-3.5 text-center">
        <p className="text-[11.5px] sm:text-xs font-medium text-[#4A4039] leading-relaxed">
          이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.
        </p>
      </div>

      {/* 상품 상세 화면 (카드를 탭하면 열림) */}
      <StoreProductDetailModal
        product={products.find((p) => p.id === detailProductId) ?? null}
        activeDog={activeDog}
        weather={weather}
        isFavorited={detailProductId !== null && favoriteIds.includes(detailProductId)}
        onToggleFavorite={onToggleFavorite}
        onClose={() => setDetailProductId(null)}
      />
    </div>
  );
}
