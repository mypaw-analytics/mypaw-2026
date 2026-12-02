export const NAVER_SHOPPING_SEARCH_BASE = 'https://search.shopping.naver.com/search/all?query=';

export function buildNaverShoppingSearchUrl(keyword: string): string {
  return `${NAVER_SHOPPING_SEARCH_BASE}${encodeURIComponent(keyword.trim())}`;
}

export type AffiliateProductKey =
  // 건강 · 급여 가이드 추천 상품
  | 'puppy_nutrition'
  | 'senior_joint_care'
  | 'tear_skin_care'
  | 'active_joint_coat'
  | 'adult_daily_balance'
  // 산책 복장 · 계절 용품 추천 상품
  | 'winter_fleece_padding'
  | 'winter_paw_balm'
  | 'mild_windbreaker'
  | 'night_led_light'
  | 'summer_cooling_vest'
  | 'portable_water_bottle'
  | 'rain_waterproof_coat'
  | 'dust_care_wipes';

/**
 * 상품별 외부 제휴/검색 링크 맵 (AFFILIATE_LINKS)
 * - 기본값은 네이버 쇼핑 실시간 검색 결과 페이지로 연결됩니다.
 * - 추후 쿠팡 파트너스 단축 URL(예: 'https://link.coupang.com/...')이나
 *   네이버 브랜드커넥트/스마트스토어 개별 제휴 링크로 교체하려면 해당 항목의 URL만 변경해 주세요.
 */
export const AFFILIATE_LINKS: Record<AffiliateProductKey, string> = {
  // 1) 건강 · 급여 상세 가이드 추천 상품
  puppy_nutrition: buildNaverShoppingSearchUrl('강아지 퍼피 성장기 면역 두뇌 영양제 사료'),
  senior_joint_care: buildNaverShoppingSearchUrl('강아지 관절 영양제 노령견 시니어 사료'),
  tear_skin_care: buildNaverShoppingSearchUrl('강아지 눈물자국 피모 건강 가수분해 사료 영양제'),
  active_joint_coat: buildNaverShoppingSearchUrl('강아지 관절 피모 영양제 성견 사료'),
  adult_daily_balance: buildNaverShoppingSearchUrl('성견 강아지 종합 영양제 유산균 피모 사료'),

  // 2) 오늘의 맞춤 산책 복장 & 용품 상세 가이드 추천 상품
  winter_fleece_padding: buildNaverShoppingSearchUrl('강아지 기모 올인원 패딩'),
  winter_paw_balm: buildNaverShoppingSearchUrl('강아지 발바닥 보호 보습 밤'),
  mild_windbreaker: buildNaverShoppingSearchUrl('강아지 경량 방풍 산책 바람막이'),
  night_led_light: buildNaverShoppingSearchUrl('강아지 야간 산책 LED 안전 라이트'),
  summer_cooling_vest: buildNaverShoppingSearchUrl('강아지 쿨링 조끼 쿨스카프'),
  portable_water_bottle: buildNaverShoppingSearchUrl('강아지 휴대용 원터치 산책 물병'),
  rain_waterproof_coat: buildNaverShoppingSearchUrl('강아지 전신 방수 산책 우비'),
  dust_care_wipes: buildNaverShoppingSearchUrl('강아지 저자극 산책 발세정 물티슈'),
};

/**
 * AFFILIATE_LINKS에 개별 제휴 URL(쿠팡 파트너스 등)이 직접 지정되어 있으면 해당 링크를 우선 사용하고,
 * 기본 네이버 쇼핑 검색 링크 상태라면 카드의 맞춤 상품 키워드를 자동 반영한 네이버 쇼핑 검색 URL을 반환합니다.
 */
export function resolveAffiliateLink(
  productKey: AffiliateProductKey,
  dynamicKeyword?: string,
): string {
  const configuredUrl = AFFILIATE_LINKS[productKey];
  const isDefaultNaverSearch = configuredUrl.startsWith(NAVER_SHOPPING_SEARCH_BASE);

  if (!isDefaultNaverSearch && configuredUrl.trim().length > 0) {
    return configuredUrl;
  }
  if (dynamicKeyword && dynamicKeyword.trim().length > 0) {
    return buildNaverShoppingSearchUrl(dynamicKeyword);
  }
  return configuredUrl;
}
