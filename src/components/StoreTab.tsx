import {
  ChevronRight,
  ExternalLink,
  Heart,
  ShoppingBag,
  Sparkles,
  Thermometer,
} from 'lucide-react';
import {DogProfile, WeatherCondition} from '../types';
import {calculateDogAgeInfo} from '../utils/dogCare';
import {
  MAPO_STORE_PRODUCTS,
  STORE_CATEGORIES,
  StoreFilterCategory,
  getStoreProductHref,
} from '../utils/storeProducts';
import {DogAvatar} from './DogAvatar';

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

  const filteredProducts = MAPO_STORE_PRODUCTS.filter((product) => {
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
      {filteredProducts.length === 0 ? (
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
                className={`bg-white rounded-3xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all shadow-[0_6px_20px_-12px_rgba(45,38,34,0.14)] ${
                  isWeatherMatch
                    ? 'border-[#F0BFA2] ring-1 ring-[#F4D4BE]'
                    : 'border-[#EFE7DD] hover:border-[#E5CBB8]'
                }`}
              >
                <div className="space-y-2.5">
                  {/* Thumbnail + Favorite Heart */}
                  <div className="relative">
                    <div
                      className={`w-full h-24 sm:h-28 rounded-2xl ${product.thumbnailBg} border border-[#EFE7DD]/70 flex items-center justify-center`}
                    >
                      <span
                        className="text-4xl sm:text-[42px] select-none"
                        role="img"
                        aria-label={product.name}
                      >
                        {product.thumbnailEmoji}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(product.id)}
                      aria-label={
                        isFavorited
                          ? `${product.name} 찜 해제`
                          : `${product.name} 찜하기`
                      }
                      aria-pressed={isFavorited}
                      className={`absolute top-2 right-2 w-9 h-9 rounded-full border flex items-center justify-center transition-colors shadow-xs ${
                        isFavorited
                          ? 'bg-[#FFF0EB] border-[#F3BFA9] text-[#D9483B]'
                          : 'bg-white/90 border-[#E5DDD3] text-[#8E8279] hover:text-[#D9483B]'
                      }`}
                    >
                      <Heart
                        size={16}
                        fill={isFavorited ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    </button>

                    {isWeatherMatch && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#E87A54] text-white text-[10px] font-bold shadow-xs">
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
                      <span className="text-[10px] font-semibold text-[#8E8279] tabular-nums whitespace-nowrap">
                        {product.reviewCountLabel}
                      </span>
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#2D2622] leading-snug line-clamp-2">
                      {product.name}
                    </h3>
                    <p className="text-[11px] text-[#7A6F67] leading-snug line-clamp-2">
                      {product.review}
                    </p>
                  </div>
                </div>

                {/* Price + CTA Link */}
                <div className="space-y-2 pt-1 border-t border-[#F4ECE3]">
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-[10.5px] text-[#8E8279] font-medium">참고가</span>
                    <span className="text-sm sm:text-base font-extrabold text-[#2D2622] tabular-nums">
                      {product.priceText}
                    </span>
                  </div>

                  <a
                    href={productHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    referrerPolicy="no-referrer"
                    data-store-product={product.id}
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
      <footer className="rounded-2xl bg-[#F5EFE8]/75 border border-[#EAE0D4] px-4 py-3 text-center">
        <p className="text-[11px] text-[#7A6F67] leading-relaxed">
          일부 상품 링크는 제휴 마케팅 활동의 일환으로 일정액의 수수료를 제공받을 수 있습니다
        </p>
      </footer>
    </div>
  );
}
