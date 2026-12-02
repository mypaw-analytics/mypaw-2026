import {buildNaverShoppingSearchUrl} from './affiliateLinks';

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
  priceText: string;
  thumbnailEmoji: string;
  thumbnailBg: string;
  searchKeyword: string;
  /**
   * 추후 쿠팡 파트너스 / 네이버 브랜드커넥트 등 개별 제휴 URL을 입력하면 해당 링크로 바로 연결됩니다.
   * 빈 문자열('')일 경우 상품명 기반 네이버 쇼핑 실시간 검색 결과 페이지가 새 창으로 열립니다.
   */
  affiliateUrl: string;
  weatherFocus?: 'cold' | 'hot' | 'mild' | 'always';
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
    priceText: '5,900원',
    thumbnailEmoji: '👕',
    thumbnailBg: 'bg-[#FFF5EC]',
    searchKeyword: '아리코 모던 코튼 스트라이프 티셔츠 강아지',
    affiliateUrl: '',
    weatherFocus: 'mild',
  },
  {
    id: 'clothing-harness-fleece-padding',
    category: 'clothing',
    badge: '⭐ 평점 4.9',
    reviewCountLabel: '리뷰 9,400+',
    name: '하네스 일체형 방풍 기모 패딩',
    review: '따로 하네스 채울 필요 없이 한 번에 쏙 입히는 등지퍼 방풍·기모 패딩',
    priceText: '23,900원',
    thumbnailEmoji: '🧥',
    thumbnailBg: 'bg-[#FFF0E6]',
    searchKeyword: '강아지 하네스 일체형 방풍 기모 패딩',
    affiliateUrl: '',
    weatherFocus: 'cold',
  },
  {
    id: 'clothing-uv-cooling-vest',
    category: 'clothing',
    badge: '❄️ 여름 베스트',
    reviewCountLabel: '리뷰 6,200+',
    name: '순간 냉감 UV차단 쿨링 조끼',
    review: '찬물에 적셔 입히면 기화열 냉감과 자외선 차단으로 여름 산책을 시원하게',
    priceText: '15,900원',
    thumbnailEmoji: '🧊',
    thumbnailBg: 'bg-[#EAF5FA]',
    searchKeyword: '강아지 순간 냉감 UV차단 쿨링 조끼',
    affiliateUrl: '',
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
    priceText: '42,000원',
    thumbnailEmoji: '🥣',
    thumbnailBg: 'bg-[#FFF5E8]',
    searchKeyword: '나우 그레인프리 스몰브리드 어덜트',
    affiliateUrl: '',
    weatherFocus: 'always',
  },
  {
    id: 'food-insectup-hypoallergenic',
    category: 'food',
    badge: '🩺 수의사 추천',
    reviewCountLabel: '리뷰 5,300+',
    name: '인섹트업 하이포알러지 곤충 사료',
    review: '식이 알레르기·눈물자국·피부 가려움이 잦은 아이를 위한 저알러지 처방식',
    priceText: '34,000원',
    thumbnailEmoji: '🌿',
    thumbnailBg: 'bg-[#EEF6F0]',
    searchKeyword: '인섹트업 하이포알러지 곤충 사료',
    affiliateUrl: '',
    weatherFocus: 'always',
  },
  {
    id: 'food-forcan-dentifairy',
    category: 'food',
    badge: '⭐ 평점 4.9',
    reviewCountLabel: '리뷰 3.1만+',
    name: '포켄스 덴티페어리 덴탈껌',
    review: '별 모양 요철이 치석 케어를 돕고 기호성이 뛰어나 산책 후 보상 간식으로 인기',
    priceText: '9,900원',
    thumbnailEmoji: '🦴',
    thumbnailBg: 'bg-[#FDF4E7]',
    searchKeyword: '포켄스 덴티페어리 덴탈껌',
    affiliateUrl: '',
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
    priceText: '29,000원',
    thumbnailEmoji: '💊',
    thumbnailBg: 'bg-[#EEF6F0]',
    searchKeyword: '라비벳 장 관절 기능성 유산균',
    affiliateUrl: '',
    weatherFocus: 'always',
  },
  {
    id: 'supplement-petsaenggak-lutein',
    category: 'supplement',
    badge: '⭐ 평점 4.9',
    reviewCountLabel: '리뷰 8,700+',
    name: '펫생각 루테인 눈물자국 영양제',
    review: '마리골드 추출 루테인과 오메가3로 맑은 눈 건강과 눈물자국 관리를 동시에',
    priceText: '22,800원',
    thumbnailEmoji: '✨',
    thumbnailBg: 'bg-[#F3EFFA]',
    searchKeyword: '펫생각 루테인 눈물자국 영양제',
    affiliateUrl: '',
    weatherFocus: 'always',
  },
  {
    id: 'supplement-fenobis-senior-joint',
    category: 'supplement',
    badge: '🔥 재구매 1위',
    reviewCountLabel: '리뷰 7,100+',
    name: '페노비스 시니어 관절 영양제',
    review: '초록입홍합·보스웰리아·MSM 고함량 배합으로 슬개골·노령견 관절 집중 케어',
    priceText: '35,000원',
    thumbnailEmoji: '🛡️',
    thumbnailBg: 'bg-[#FFF3EB]',
    searchKeyword: '페노비스 시니어 관절 영양제',
    affiliateUrl: '',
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
    priceText: '9,800원',
    thumbnailEmoji: '💧',
    thumbnailBg: 'bg-[#EBF4FB]',
    searchKeyword: '원터치 휴대용 산책 물병 350ml 강아지',
    affiliateUrl: '',
    weatherFocus: 'hot',
  },
  {
    id: 'gear-handsfree-multi-leash',
    category: 'gear',
    badge: '🏆 산책 베스트',
    reviewCountLabel: '리뷰 4,900+',
    name: '핸즈프리 길이조절 멀티 리드줄',
    review: '어깨·허리 크로스 착용과 간편한 길이 조절로 두 손이 자유로운 편안한 산책',
    priceText: '26,000원',
    thumbnailEmoji: '🦮',
    thumbnailBg: 'bg-[#F5EFE8]',
    searchKeyword: '강아지 핸즈프리 길이조절 멀티 리드줄',
    affiliateUrl: '',
    weatherFocus: 'mild',
  },
  {
    id: 'gear-earthrated-poop-bags',
    category: 'gear',
    badge: '🔥 재구매 1위',
    reviewCountLabel: '리뷰 2.9만+',
    name: '어스레이티드 생분해 배변봉투 세트',
    review: '두껍고 비치지 않는 라벤더향 친환경 배변봉투와 전용 디스펜서 풀세트',
    priceText: '12,900원',
    thumbnailEmoji: '🌱',
    thumbnailBg: 'bg-[#EEF6F0]',
    searchKeyword: '어스레이티드 생분해 배변봉투 세트',
    affiliateUrl: '',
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
