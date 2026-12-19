import {buildNaverShoppingSearchUrl} from './affiliateLinks';
import {getSupabaseConfig} from './supabaseAnalytics';

export type StoreProductCategory = 'clothing' | 'food' | 'supplement' | 'gear';
export type StoreFilterCategory = 'all' | StoreProductCategory | 'favorites';

export interface StoreProduct {
  id: string;
  category: StoreProductCategory;
  /** 누적 리뷰/인기 뱃지 (예: 🔥 재구매 1위, ⭐ 평점 4.9, 🩺 수의사 추천) */
  badge: string;
  /** 누적 리뷰 수 요약 */
  reviewCountLabel: string;
  name: string;
  /** 핵심 추천 포인트 한 줄 설명 */
  review: string;
  /** 선택적 참고 가격대 (비워두면 '쿠팡 실시간 할인가' 또는 '최저가 혜택 확인' 뱃지 표시) */
  priceText?: string;
  imageUrl: string;
  /** 고화질 제품 사진 (선택). Supabase의 hd_image_url 컬럼. 있으면 썸네일·상세에서 이 사진을 써요. */
  hdImageUrl?: string;
  searchKeyword: string;
  /**
   * 추후 쿠팡 파트너스 / 네이버 브랜드커넥트 등 개별 제휴 URL을 입력하면 해당 링크로 바로 연결됩니다.
   * 빈 문자열('')일 경우 상품명 기반 네이버 쇼핑 실시간 검색 결과 페이지가 새 창으로 열립니다.
   */
  affiliateUrl: string;
  weatherFocus?: 'cold' | 'hot' | 'mild' | 'always';
  /** 상세 화면에 보여줄 긴 설명 (선택). Supabase의 detail 컬럼에서 읽어요. 줄바꿈 그대로 표시돼요. */
  detail?: string;
}

export const STORE_CATEGORIES: {
  id: StoreFilterCategory;
  label: string;
  emoji?: string;
}[] = [
  {id: 'all', label: '전체'},
  {id: 'clothing', label: '산책의류', emoji: '👕'},
  {id: 'food', label: '사료/간식', emoji: '🦴'},
  {id: 'supplement', label: '맞춤영양제', emoji: '💊'},
  {id: 'gear', label: '산책용품', emoji: '🦮'},
  {id: 'favorites', label: '찜한 상품', emoji: '❤️'},
];

/**
 * 마포 스토어(MyPaw Store) 국내 인기 베스트셀러 12종 (카테고리별 3종)
 * - 추후 실제 상품 이미지를 연결하려면 각 상품의 imageUrl에 이미지 주소를 입력하세요.
 * - 추후 개별 제휴 링크로 교체하려면 각 상품의 affiliateUrl에 단축 URL을 입력하세요.
 */
export const MAPO_STORE_PRODUCTS: StoreProduct[] = [
  // 👕 산책의류 (3종)
  {
    id: 'clothing-ariko-stripe-tee',
    category: 'clothing',
    badge: '🔥 재구매 1위',
    reviewCountLabel: '리뷰 1.8만+',
    name: '아리코 모던 코튼 스트라이프 티셔츠',
    review: '순면 100% 고신축 데일리 티셔츠로 사계절 이너·산책복 활용도 최고',
    priceText: '',
    imageUrl:
      'https://image6.coupangcdn.com/image/affiliate/banner/bb8500380fc3f4984ea0352ee67051ba@2x.jpg',
    searchKeyword: '아리코 모던 코튼 스트라이프 티셔츠 강아지',
    affiliateUrl: 'https://link.coupang.com/a/jbOMe1Z8r6',
    weatherFocus: 'mild',
  },
  {
    id: 'clothing-harness-fleece-padding',
    category: 'clothing',
    badge: '⭐ 평점 4.9',
    reviewCountLabel: '리뷰 9,400+',
    name: '하네스 일체형 방풍 기모 패딩',
    review: '따로 하네스 채울 필요 없이 한 번에 쏙 입히는 등지퍼 방풍·기모 패딩',
    priceText: '',
    imageUrl:
      'https://image9.coupangcdn.com/image/affiliate/banner/e9c0540f00c4bf190596faaa88b3016b@2x.jpg',
    searchKeyword: '강아지 하네스 일체형 방풍 기모 패딩',
    affiliateUrl: 'https://link.coupang.com/a/jbOSZ8bKeG',
    weatherFocus: 'cold',
  },
  {
    id: 'clothing-uv-cooling-vest',
    category: 'clothing',
    badge: '❄️ 여름 베스트',
    reviewCountLabel: '리뷰 6,200+',
    name: '순간 냉감 UV차단 쿨링 조끼',
    review: '찬물에 적셔 입히면 기화열 냉감과 자외선 차단으로 여름 산책을 시원하게',
    priceText: '',
    imageUrl:
      'https://img2a.coupangcdn.com/image/affiliate/banner/7c33d9562f5eb382de9d902a15e00eda@2x.jpg',
    searchKeyword: '강아지 순간 냉감 UV차단 쿨링 조끼',
    affiliateUrl: 'https://link.coupang.com/a/jbOYmjyWM8',
    weatherFocus: 'hot',
  },

  // 🦴 사료/간식 (3종)
  {
    id: 'food-now-grainfree-small',
    category: 'food',
    badge: '🔥 재구매 1위',
    reviewCountLabel: '리뷰 2.4만+',
    name: '나우 그레인프리 스몰브리드 어덜트',
    review: '소형견 입 크기에 맞춘 작은 알갱이와 신선한 생육 단백질 밸런스 사료',
    priceText: '',
    imageUrl:
      'https://image6.coupangcdn.com/image/affiliate/banner/bae89342f1cde7946251e14a163327c2@2x.jpg',
    searchKeyword: '나우 그레인프리 스몰브리드 어덜트',
    affiliateUrl: 'https://link.coupang.com/a/jaidlyVnQ4',
    weatherFocus: 'always',
  },
  {
    id: 'food-insectup-hypoallergenic',
    category: 'food',
    badge: '🩺 수의사 추천',
    reviewCountLabel: '리뷰 5,300+',
    name: '인섹트업 하이포알러지 곤충 사료',
    review: '식이 알레르기·눈물자국·피부 가려움이 잦은 아이를 위한 저알러지 처방식',
    priceText: '',
    imageUrl:
      'https://image6.coupangcdn.com/image/affiliate/banner/f4dba4a52c0c2a0e647b6bf55496cfb8@2x.jpg',
    searchKeyword: '인섹트업 하이포알러지 곤충 사료',
    affiliateUrl: 'https://link.coupang.com/a/jbO1T1EOZg',
    weatherFocus: 'always',
  },
  {
    id: 'food-forcan-dentifairy',
    category: 'food',
    badge: '⭐ 평점 4.9',
    reviewCountLabel: '리뷰 3.1만+',
    name: '포켄스 덴티페어리 덴탈껌',
    review: '별 모양 요철이 치석 케어를 돕고 기호성이 뛰어나 산책 후 보상 간식으로 인기',
    priceText: '',
    imageUrl:
      'https://image9.coupangcdn.com/image/affiliate/banner/71fa63b186ea70fccc3e7242a14155f3@2x.jpg',
    searchKeyword: '포켄스 덴티페어리 덴탈껌',
    affiliateUrl: 'https://link.coupang.com/a/jbO8hs0mUm',
    weatherFocus: 'always',
  },

  // 💊 맞춤영양제 (3종)
  {
    id: 'supplement-lavivet-probiotics',
    category: 'supplement',
    badge: '🩺 수의사 추천',
    reviewCountLabel: '리뷰 1.5만+',
    name: '라비벳 장&관절 기능성 유산균',
    review: '종근당바이오 기술력으로 만든 보장균수 유산균에 관절 케어 성분까지 한 포에',
    priceText: '',
    imageUrl:
      'https://img4a.coupangcdn.com/image/affiliate/banner/6ec1e382b13bbddd347141647453a4aa@2x.jpg',
    searchKeyword: '라비벳 장 관절 기능성 유산균',
    affiliateUrl: 'https://link.coupang.com/a/jaiuwH7MGW',
    weatherFocus: 'always',
  },
  {
    id: 'supplement-petsaenggak-lutein',
    category: 'supplement',
    badge: '⭐ 평점 4.9',
    reviewCountLabel: '리뷰 8,700+',
    name: '펫생각 루테인 눈물자국 영양제',
    review: '마리골드 추출 루테인과 오메가3로 맑은 눈 건강과 눈물자국 관리를 동시에',
    priceText: '',
    imageUrl:
      'https://img1a.coupangcdn.com/image/affiliate/banner/a807d40dd3cff321e30cbd9acfcd6eb6@2x.jpg',
    searchKeyword: '펫생각 루테인 눈물자국 영양제',
    affiliateUrl: 'https://link.coupang.com/a/jbP1vtFFaS',
    weatherFocus: 'always',
  },
  {
    id: 'supplement-fenobis-senior-joint',
    category: 'supplement',
    badge: '🔥 재구매 1위',
    reviewCountLabel: '리뷰 7,100+',
    name: '페노비스 시니어 관절 영양제',
    review: '초록입홍합·보스웰리아·MSM 고함량 배합으로 슬개골·노령견 관절 집중 케어',
    priceText: '',
    imageUrl:
      'https://image5.coupangcdn.com/image/affiliate/banner/87ff987f8df66a5fcb3eb80810524e3f@2x.jpg',
    searchKeyword: '페노비스 시니어 관절 영양제',
    affiliateUrl: 'https://link.coupang.com/a/jbPn1fydIi',
    weatherFocus: 'always',
  },

  // 🦮 산책용품 (3종)
  {
    id: 'gear-onetouch-water-bottle',
    category: 'gear',
    badge: '⭐ 평점 4.9',
    reviewCountLabel: '리뷰 1.2만+',
    name: '원터치 휴대용 산책 물병 350ml',
    review: '버튼 한 번으로 급수하고 남은 물은 바로 회수되는 누수 방지 외출 필수템',
    priceText: '',
    imageUrl:
      'https://img5c.coupangcdn.com/image/affiliate/banner/b6af5ce655cf322065f3fdbb7a1652d1@2x.jpg',
    searchKeyword: '원터치 휴대용 산책 물병 350ml 강아지',
    affiliateUrl: 'https://link.coupang.com/a/jbPtKU4mGW',
    weatherFocus: 'hot',
  },
  {
    id: 'gear-handsfree-multi-leash',
    category: 'gear',
    badge: '🏆 산책 베스트',
    reviewCountLabel: '리뷰 4,900+',
    name: '핸즈프리 길이조절 멀티 리드줄',
    review: '어깨·허리 크로스 착용과 간편한 길이 조절로 두 손이 자유로운 편안한 산책',
    priceText: '',
    imageUrl:
      'https://image11.coupangcdn.com/image/affiliate/banner/944b93523a6ce2a526ab6322aceab191@2x.jpg',
    searchKeyword: '강아지 핸즈프리 길이조절 멀티 리드줄',
    affiliateUrl: 'https://link.coupang.com/a/jbPyhLJzSC',
    weatherFocus: 'mild',
  },
  {
    id: 'gear-earthrated-poop-bags',
    category: 'gear',
    badge: '🔥 재구매 1위',
    reviewCountLabel: '리뷰 2.9만+',
    name: '어스레이티드 생분해 배변봉투 세트',
    review: '두껍고 비치지 않는 라벤더향 친환경 배변봉투와 전용 디스펜서 풀세트',
    priceText: '',
    imageUrl:
      'https://image14.coupangcdn.com/image/affiliate/banner/7180bf994698378fc59f0f1d9fbcee7a@2x.jpg',
    searchKeyword: '어스레이티드 생분해 배변봉투 세트',
    affiliateUrl: 'https://link.coupang.com/a/jbPB16pxGC',
    weatherFocus: 'always',
  },
];

export function getStoreProductHref(product: StoreProduct): string {
  const trimmed = product.affiliateUrl.trim();
  if (trimmed.length > 0) {
    return trimmed;
  }
  return buildNaverShoppingSearchUrl(product.searchKeyword || product.name);
}

function sanitizeHttpUrl(raw?: string | null): string {
  if (!raw) return '';
  let trimmed = raw.trim().replace(/&amp;/gi, '&');
  if (!trimmed) return '';
  if (trimmed.startsWith('//')) {
    trimmed = `https:${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * 쿠팡 파트너스 '블로그용 태그' HTML(<a href="..."><img src="..."></a>) 또는 순수 URL에서
 * 제휴 링크(affiliateUrl)와 제품 이미지 주소(imageUrl)를 안전하게 추출합니다.
 */
export function parseCoupangHtml(rawInput?: string | null): {
  affiliateUrl: string;
  imageUrl: string;
} {
  const input = typeof rawInput === 'string' ? rawInput.trim() : '';
  if (!input) {
    return {affiliateUrl: '', imageUrl: ''};
  }

  const hrefMatch = input.match(
    /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,
  );
  const rawHref = hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? '';

  const srcMatch = input.match(
    /<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,
  );
  const rawSrc = srcMatch?.[1] ?? srcMatch?.[2] ?? srcMatch?.[3] ?? '';

  let affiliateUrl = sanitizeHttpUrl(rawHref);
  const imageUrl = sanitizeHttpUrl(rawSrc);

  // 순수 URL 문자열만 입력된 경우 (예: https://coupang.com/... 또는 https://link.coupang.com/...)
  if (!affiliateUrl && !/<a\b/i.test(input) && !/<img\b/i.test(input)) {
    const plainUrlMatch = input.match(/https?:\/\/[^\s"'<>]+/i);
    if (plainUrlMatch) {
      affiliateUrl = sanitizeHttpUrl(plainUrlMatch[0]);
    }
  }

  return {affiliateUrl, imageUrl};
}

function readStringField(
  row: Record<string, unknown>,
  keys: string[],
): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }
  return '';
}

function normalizeStoreCategory(rawCategory: string): StoreProductCategory {
  const normalized = rawCategory.trim().toLowerCase();
  if (
    normalized === 'clothing' ||
    normalized === 'clothes' ||
    normalized === 'apparel' ||
    normalized.includes('의류') ||
    normalized.includes('옷')
  ) {
    return 'clothing';
  }
  if (
    normalized === 'food' ||
    normalized === 'snack' ||
    normalized === 'treats' ||
    normalized.includes('사료') ||
    normalized.includes('간식')
  ) {
    return 'food';
  }
  if (
    normalized === 'supplement' ||
    normalized === 'supplements' ||
    normalized === 'nutrition' ||
    normalized.includes('영양')
  ) {
    return 'supplement';
  }
  if (
    normalized === 'gear' ||
    normalized === 'walk' ||
    normalized === 'accessory' ||
    normalized.includes('용품') ||
    normalized.includes('산책')
  ) {
    return 'gear';
  }
  return 'gear';
}

function normalizeWeatherFocus(
  rawFocus: string,
): StoreProduct['weatherFocus'] {
  const normalized = rawFocus.trim().toLowerCase();
  if (normalized === 'cold' || normalized.includes('추위') || normalized.includes('겨울')) {
    return 'cold';
  }
  if (normalized === 'hot' || normalized.includes('더위') || normalized.includes('여름')) {
    return 'hot';
  }
  if (normalized === 'mild' || normalized.includes('산책') || normalized.includes('봄가을')) {
    return 'mild';
  }
  if (normalized === 'always' || normalized.includes('상시')) {
    return 'always';
  }
  return undefined;
}

export function mapSupabaseStoreProduct(
  row: Record<string, unknown>,
  index: number,
): StoreProduct | null {
  if (row.is_active === false || row.isActive === false) {
    return null;
  }

  const name = readStringField(row, ['name', 'title', 'product_name', 'productName']);
  if (!name) {
    return null;
  }

  const rawId = row.id;
  const id =
    typeof rawId === 'string' && rawId.trim().length > 0
      ? rawId.trim()
      : typeof rawId === 'number' && Number.isFinite(rawId)
        ? String(rawId)
        : `supabase-product-${index}`;

  const category = normalizeStoreCategory(
    readStringField(row, ['category', 'category_id', 'categoryId']),
  );

  const badge =
    readStringField(row, ['badge', 'tag', 'label']) || '⭐ 인기 추천';

  const reviewCountLabel = readStringField(row, [
    'review_count_label',
    'reviewCountLabel',
    'review_count',
    'reviewCount',
  ]);

  const review = readStringField(row, [
    'review',
    'description',
    'summary',
    'subtitle',
  ]);

  let priceText = readStringField(row, ['price_text', 'priceText']);
  if (!priceText) {
    const rawPrice = row.price;
    if (typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice > 0) {
      priceText = `${rawPrice.toLocaleString('ko-KR')}원`;
    } else if (typeof rawPrice === 'string' && rawPrice.trim().length > 0) {
      priceText = rawPrice.trim();
    }
  }

  const coupangHtml = readStringField(row, ['coupang_html', 'coupangHtml']);
  const parsedCoupang = parseCoupangHtml(coupangHtml);

  const fallbackAffiliateUrl = sanitizeHttpUrl(
    readStringField(row, ['affiliate_url', 'affiliateUrl', 'link_url', 'linkUrl', 'url']),
  );
  const fallbackImageUrl = sanitizeHttpUrl(
    readStringField(row, ['image_url', 'imageUrl', 'thumbnail_url', 'thumbnailUrl']),
  );

  const affiliateUrl = parsedCoupang.affiliateUrl || fallbackAffiliateUrl;
  const imageUrl = parsedCoupang.imageUrl || fallbackImageUrl;

  const searchKeyword =
    readStringField(row, ['search_keyword', 'searchKeyword']) || name;

  const weatherFocus = normalizeWeatherFocus(
    readStringField(row, ['weather_focus', 'weatherFocus']),
  );

  const detail = readStringField(row, ['detail', 'detail_text', 'details', 'long_description']);
  const hdImageUrl = sanitizeHttpUrl(
    readStringField(row, ['hd_image_url', 'hdImageUrl', 'detail_image_url']),
  );

  return {
    id,
    category,
    badge,
    reviewCountLabel,
    name,
    review,
    priceText,
    imageUrl,
    searchKeyword,
    affiliateUrl,
    weatherFocus,
    detail: detail || undefined,
    hdImageUrl: hdImageUrl || undefined,
  };
}

export async function fetchStoreProductsFromSupabase(
  externalSignal?: AbortSignal,
): Promise<StoreProduct[] | null> {
  const config = getSupabaseConfig();
  if (!config) return null;

  const controller = new AbortController();
  const handleExternalAbort = () => controller.abort();

  if (externalSignal) {
    if (externalSignal.aborted) return null;
    externalSignal.addEventListener('abort', handleExternalAbort, {once: true});
  }

  const timeoutId =
    typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), 5000)
      : undefined;

  try {
    const endpoint = `${config.url}/rest/v1/store_products?is_active=eq.true&order=created_at.desc`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const payload: unknown = await response.json();
    if (!Array.isArray(payload) || payload.length === 0) {
      return null;
    }

    const mapped = payload
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item, idx) => mapSupabaseStoreProduct(item, idx))
      .filter((item): item is StoreProduct => item !== null);

    return mapped.length > 0 ? mapped : null;
  } catch {
    return null;
  } finally {
    if (timeoutId !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(timeoutId);
    }
    if (externalSignal) {
      externalSignal.removeEventListener('abort', handleExternalAbort);
    }
  }
}
