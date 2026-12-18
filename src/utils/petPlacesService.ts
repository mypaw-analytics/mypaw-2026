export type SpotCategory = 'park' | 'cafe' | 'restaurant' | 'vet';

export type SpotDetailFilterId =
  | 'small_dog'
  | 'large_dog'
  | 'indoor'
  | 'outdoor_terrace'
  | 'leash_only'
  | 'off_leash'
  | 'parking'
  | 'open_24h'
  | 'emergency'
  | 'exotic_pet';

export interface SpotDetailFilterOption {
  id: SpotDetailFilterId;
  group: '크기' | '공간' | '입장·놀이' | '편의·운영';
  emoji: string;
  label: string;
  shortBadgeLabel: string;
  featureTag: string;
  badgeTone: 'peach' | 'mint' | 'sky' | 'amber' | 'lavender';
}

export const SPOT_DETAIL_FILTERS: SpotDetailFilterOption[] = [
  {
    id: 'small_dog',
    group: '크기',
    emoji: '🐕',
    label: '소형견',
    shortBadgeLabel: '소형견 OK',
    featureTag: '#소형견환영',
    badgeTone: 'peach',
  },
  {
    id: 'large_dog',
    group: '크기',
    emoji: '🐕‍🦺',
    label: '중·대형견 가능',
    shortBadgeLabel: '대형견 OK',
    featureTag: '#중대형견환영',
    badgeTone: 'amber',
  },
  {
    id: 'indoor',
    group: '공간',
    emoji: '🏠',
    label: '실내 동반',
    shortBadgeLabel: '실내 가능',
    featureTag: '#실내동반',
    badgeTone: 'sky',
  },
  {
    id: 'outdoor_terrace',
    group: '공간',
    emoji: '☀️',
    label: '야외·테라스',
    shortBadgeLabel: '야외·테라스',
    featureTag: '#야외테라스',
    badgeTone: 'amber',
  },
  {
    id: 'leash_only',
    group: '입장·놀이',
    emoji: '🎒',
    label: '개모차/가방 불필요',
    shortBadgeLabel: '목줄만 입장',
    featureTag: '#목줄입장',
    badgeTone: 'mint',
  },
  {
    id: 'off_leash',
    group: '입장·놀이',
    emoji: '🏃',
    label: '오프리쉬(운동장)',
    shortBadgeLabel: '오프리쉬',
    featureTag: '#오프리쉬운동장',
    badgeTone: 'mint',
  },
  {
    id: 'open_24h',
    group: '편의·운영',
    emoji: '🌙',
    label: '24시간 운영',
    shortBadgeLabel: '24시간 운영',
    featureTag: '#24시간운영',
    badgeTone: 'sky',
  },
  {
    id: 'emergency',
    group: '편의·운영',
    emoji: '🚑',
    label: '응급진료',
    shortBadgeLabel: '응급진료',
    featureTag: '#응급진료',
    badgeTone: 'peach',
  },
  {
    id: 'exotic_pet',
    group: '편의·운영',
    emoji: '🩺',
    label: '특수동물 가능',
    shortBadgeLabel: '특수동물 OK',
    featureTag: '#특수동물진료',
    badgeTone: 'lavender',
  },
  {
    id: 'parking',
    group: '편의·운영',
    emoji: '🚗',
    label: '주차 가능',
    shortBadgeLabel: '주차 가능',
    featureTag: '#주차가능',
    badgeTone: 'lavender',
  },
];

export const CATEGORY_DETAIL_FILTERS: Record<SpotCategory, SpotDetailFilterId[]> = {
  park: [],
  cafe: ['small_dog', 'large_dog', 'indoor', 'outdoor_terrace', 'off_leash', 'parking'],
  restaurant: ['small_dog', 'large_dog', 'indoor', 'outdoor_terrace', 'leash_only', 'parking'],
  vet: ['open_24h', 'emergency', 'exotic_pet', 'parking'],
};

export function getFiltersForCategory(category: SpotCategory): SpotDetailFilterOption[] {
  const allowedIds = CATEGORY_DETAIL_FILTERS[category];
  return allowedIds
    .map((id) => SPOT_DETAIL_FILTERS.find((opt) => opt.id === id))
    .filter((opt): opt is SpotDetailFilterOption => Boolean(opt));
}

export interface PlaceConditionBadge {
  id: SpotDetailFilterId;
  emoji: string;
  label: string;
  tone: 'peach' | 'mint' | 'sky' | 'amber' | 'lavender';
}

export interface DiscoveredPlace {
  id: string;
  category: SpotCategory;
  name: string;
  categoryLabel: string;
  roadAddress?: string;
  address?: string;
  phone?: string;
  placeUrl: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  distanceLabel: string;
  isExplicitPetTag: boolean;
  conditionBadges: PlaceConditionBadge[];
  featureTags: string[];
  matchedFilterCount: number;
}

export interface CategoryPlacesResult {
  places: DiscoveredPlace[];
  searchKeyword?: string;
  error?: string;
}

export interface WalkingRouteCoord {
  lat: number;
  lng: number;
}

export interface WalkingRouteResult {
  path: WalkingRouteCoord[];
  distanceMeters: number;
  distanceLabel: string;
  durationMinutes: number;
  durationLabel: string;
  isFallback: boolean;
}

function buildStraightLineFallbackRoute(
  startLat: number,
  startLng: number,
  destLat: number,
  destLng: number,
): WalkingRouteResult {
  const straightMeters = Math.max(
    10,
    haversineMeters(startLat, startLng, destLat, destLng),
  );
  // 직선거리 기반 예상 도보 시간 (분속 65m 기준)
  const durationMinutes = Math.max(1, Math.round(straightMeters / 65));

  return {
    path: [
      {lat: startLat, lng: startLng},
      {lat: destLat, lng: destLng},
    ],
    distanceMeters: straightMeters,
    distanceLabel: formatDistanceLabel(straightMeters),
    durationMinutes,
    durationLabel: formatWalkingDurationLabel(durationMinutes),
    isFallback: true,
  };
}

interface OsrmRouteResponse {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: {
      coordinates?: Array<[number, number]>;
    };
  }>;
}

/** Valhalla가 주는 경로 모양(polyline, 소수점 6자리)을 위경도 목록으로 풀어요 */
function decodePolyline6(encoded: string): WalkingRouteCoord[] {
  const coords: WalkingRouteCoord[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    for (const which of [0, 1]) {
      let result = 0;
      let shift = 0;
      let byte: number;
      do {
        byte = encoded.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20 && index < encoded.length);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += delta;
      else lng += delta;
    }
    coords.push({lat: lat / 1e6, lng: lng / 1e6});
  }
  return coords;
}

interface ValhallaRouteResponse {
  trip?: {
    status?: number;
    summary?: {length?: number};
    legs?: Array<{shape?: string}>;
  };
}

/**
 * 도보(보행자) 경로 찾기
 * - 예전에 쓰던 router.project-osrm.org는 'foot'으로 요청해도 자동차 경로만 줘서
 *   유턴·차도 우회 같은 경로가 나왔어요. 지금은 보행자 전용 서버만 써요.
 * 1순위: FOSSGIS OSRM 도보 서버 (routing.openstreetmap.de/routed-foot)
 * 2순위: FOSSGIS Valhalla 보행자 경로 (valhalla1.openstreetmap.de, pedestrian)
 * 둘 다 안 되면 직선으로 대신해요.
 */
export async function fetchWalkingRoute(
  startLat: number,
  startLng: number,
  destLat: number,
  destLng: number,
  externalSignal?: AbortSignal,
): Promise<WalkingRouteResult> {
  if (externalSignal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const valhallaQuery = encodeURIComponent(
    JSON.stringify({
      locations: [
        {lat: startLat, lon: startLng},
        {lat: destLat, lon: destLng},
      ],
      costing: 'pedestrian',
      directions_type: 'none',
    }),
  );

  const endpoints: Array<{
    url: string;
    timeoutMs: number;
    parse: (data: unknown) => {path: WalkingRouteCoord[]; meters: number} | null;
  }> = [
    {
      url: `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${startLng},${startLat};${destLng},${destLat}?overview=full&geometries=geojson`,
      timeoutMs: 5000,
      parse: (raw) => {
        const data = raw as OsrmRouteResponse;
        const route = data.routes?.[0];
        const coords = route?.geometry?.coordinates;
        if (data.code !== 'Ok' || !route || !coords || coords.length < 2) return null;
        return {
          path: coords.map(([lng, lat]) => ({lat, lng})),
          meters:
            typeof route.distance === 'number' && Number.isFinite(route.distance)
              ? route.distance
              : NaN,
        };
      },
    },
    {
      url: `https://valhalla1.openstreetmap.de/route?json=${valhallaQuery}`,
      timeoutMs: 5000,
      parse: (raw) => {
        const trip = (raw as ValhallaRouteResponse).trip;
        const shape = trip?.legs?.[0]?.shape;
        if (!trip || trip.status !== 0 || !shape) return null;
        const path = decodePolyline6(shape);
        if (path.length < 2) return null;
        const km = trip.summary?.length;
        return {path, meters: typeof km === 'number' ? km * 1000 : NaN};
      },
    },
  ];

  for (const {url, timeoutMs, parse} of endpoints) {
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onExternalAbort, {once: true});

    try {
      const res = await fetch(url, {signal: controller.signal, cache: 'no-store'});
      if (externalSignal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      if (!res.ok) continue;

      const parsed = parse(await res.json());
      if (!parsed) continue;

      const rawDist = Number.isFinite(parsed.meters)
        ? Math.round(parsed.meters)
        : haversineMeters(startLat, startLng, destLat, destLng);
      const distanceMeters = Math.max(10, rawDist);
      const durationMinutes = Math.max(1, Math.round(distanceMeters / 65));

      return {
        path: parsed.path,
        distanceMeters,
        distanceLabel: formatDistanceLabel(distanceMeters),
        durationMinutes,
        durationLabel: formatWalkingDurationLabel(durationMinutes),
        isFallback: false,
      };
    } catch (err) {
      if (externalSignal?.aborted) {
        throw err;
      }
      // 시간 초과·네트워크 오류 → 다음 서버로
    } finally {
      window.clearTimeout(timeoutId);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }
  }

  if (externalSignal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  return buildStraightLineFallbackRoute(startLat, startLng, destLat, destLng);
}

export const KAKAO_CATEGORY_KEYWORDS: Record<SpotCategory, string> = {
  park: '공원',
  cafe: '애견동반 카페',
  restaurant: '애견동반 식당',
  vet: '동물병원',
};

const CATEGORY_BADGE_LABELS: Record<SpotCategory, string> = {
  park: '공원/산책로',
  cafe: '애견동반 카페',
  restaurant: '애견동반 식당',
  vet: '동물병원',
};

export interface KakaoLatLng {
  getLat(): number;
  getLng(): number;
}

export interface KakaoLatLngBounds {
  extend(latlng: KakaoLatLng): void;
}

export interface KakaoMapInstance {
  setCenter(latlng: KakaoLatLng): void;
  getCenter(): KakaoLatLng;
  panTo(latlng: KakaoLatLng): void;
  setLevel(level: number): void;
  setBounds(
    bounds: KakaoLatLngBounds,
    paddingTop?: number,
    paddingRight?: number,
    paddingBottom?: number,
    paddingLeft?: number,
  ): void;
  relayout(): void;
  addControl(control: unknown, position: unknown): void;
}

export interface KakaoMarkerInstance {
  setMap(map: KakaoMapInstance | null): void;
  setPosition(latlng: KakaoLatLng): void;
  setImage(image: unknown): void;
  setZIndex(zIndex: number): void;
}

export interface KakaoCustomOverlayInstance {
  setMap(map: KakaoMapInstance | null): void;
  setPosition(latlng: KakaoLatLng): void;
  setContent(content: string | HTMLElement): void;
}

export interface KakaoCircleInstance {
  setMap(map: KakaoMapInstance | null): void;
  setPosition(latlng: KakaoLatLng): void;
}

export interface KakaoPolylineInstance {
  setMap(map: KakaoMapInstance | null): void;
  setPath(path: KakaoLatLng[]): void;
}

export interface KakaoKeywordPlaceResult {
  id: string;
  place_name: string;
  category_name: string;
  phone: string;
  address_name: string;
  road_address_name: string;
  x: string;
  y: string;
  place_url: string;
  distance: string;
}

export interface KakaoMapsNamespace {
  load(callback: () => void): void;
  LatLng: new (lat: number, lng: number) => KakaoLatLng;
  LatLngBounds: new () => KakaoLatLngBounds;
  Map: new (
    container: HTMLElement,
    options: {center: KakaoLatLng; level: number},
  ) => KakaoMapInstance;
  Marker: new (options: {
    position: KakaoLatLng;
    map?: KakaoMapInstance;
    image?: unknown;
    title?: string;
    zIndex?: number;
  }) => KakaoMarkerInstance;
  MarkerImage: new (
    src: string,
    size: unknown,
    options?: {offset?: unknown},
  ) => unknown;
  Size: new (width: number, height: number) => unknown;
  Point: new (x: number, y: number) => unknown;
  CustomOverlay: new (options: {
    position: KakaoLatLng;
    content: string | HTMLElement;
    yAnchor?: number;
    xAnchor?: number;
    zIndex?: number;
    map?: KakaoMapInstance;
  }) => KakaoCustomOverlayInstance;
  Circle: new (options: {
    center: KakaoLatLng;
    radius: number;
    strokeWeight?: number;
    strokeColor?: string;
    strokeOpacity?: number;
    strokeStyle?: string;
    fillColor?: string;
    fillOpacity?: number;
    map?: KakaoMapInstance;
  }) => KakaoCircleInstance;
  Polyline: new (options: {
    map?: KakaoMapInstance;
    path: KakaoLatLng[];
    strokeWeight?: number;
    strokeColor?: string;
    strokeOpacity?: number;
    strokeStyle?: string;
  }) => KakaoPolylineInstance;
  ZoomControl: new () => unknown;
  ControlPosition: {
    TOPLEFT: unknown;
    TOPRIGHT: unknown;
    LEFT?: unknown;
    RIGHT?: unknown;
  };
  event: {
    addListener(
      target: unknown,
      type: string,
      handler: () => void,
    ): void;
  };
  services: {
    Places: new () => {
      keywordSearch(
        keyword: string,
        callback: (
          data: KakaoKeywordPlaceResult[],
          status: string,
        ) => void,
        options?: {
          location?: KakaoLatLng;
          radius?: number;
          size?: number;
          sort?: string;
        },
      ): void;
    };
    Status: {
      OK: string;
      ZERO_RESULT: string;
      ERROR: string;
    };
    SortBy: {
      DISTANCE: string;
      ACCURACY: string;
    };
  };
}

declare global {
  interface Window {
    kakao?: {
      maps?: KakaoMapsNamespace;
    };
  }
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistanceLabel(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)}km`;
  }
  return `${meters}m`;
}

export function formatWalkingDurationLabel(minutes: number): string {
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m > 0 ? `도보 약 ${h}시간 ${m}분` : `도보 약 ${h}시간`;
  }
  return `도보 약 ${minutes}분`;
}

let sdkLoadPromise: Promise<KakaoMapsNamespace> | null = null;

export function loadKakaoMapsSdk(): Promise<KakaoMapsNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('브라우저 환경이 아닙니다.'));
  }

  if (window.kakao?.maps?.Map && window.kakao?.maps?.services?.Places) {
    return Promise.resolve(window.kakao.maps);
  }

  if (sdkLoadPromise) {
    return sdkLoadPromise;
  }

  sdkLoadPromise = new Promise<KakaoMapsNamespace>((resolve, reject) => {
    const startTime = Date.now();
    const waitForSdk = () => {
      const maps = window.kakao?.maps;
      if (maps) {
        maps.load(() => {
          if (window.kakao?.maps) {
            resolve(window.kakao.maps);
          } else {
            sdkLoadPromise = null;
            reject(new Error('카카오맵 SDK 초기화에 실패했어요.'));
          }
        });
        return;
      }

      if (Date.now() - startTime > 8000) {
        sdkLoadPromise = null;
        reject(
          new Error(
            '카카오맵 SDK를 불러오지 못했어요. 네트워크 연결 또는 도메인 설정을 확인해주세요.',
          ),
        );
        return;
      }

      window.setTimeout(waitForSdk, 80);
    };

    waitForSdk();
  });

  return sdkLoadPromise;
}

interface SmartQueryPlan {
  keyword: string;
  targetFilters: SpotDetailFilterId[];
}

function buildSmartSearchPlans(
  category: SpotCategory,
  filters: SpotDetailFilterId[],
): SmartQueryPlan[] {
  const base = KAKAO_CATEGORY_KEYWORDS[category];
  const allowedFilters = filters.filter((id) =>
    CATEGORY_DETAIL_FILTERS[category].includes(id),
  );
  if (allowedFilters.length === 0) {
    return [{keyword: base, targetFilters: []}];
  }

  const plans: SmartQueryPlan[] = [];
  const pushUnique = (keyword: string, targetFilters: SpotDetailFilterId[]) => {
    const clean = keyword.trim();
    if (!clean) return;
    if (!plans.some((p) => p.keyword === clean)) {
      plans.push({keyword: clean, targetFilters});
    }
  };

  const has = (id: SpotDetailFilterId) => allowedFilters.includes(id);

  // 1. High-specificity combinations
  if (category === 'vet') {
    if (has('open_24h') && has('emergency')) {
      pushUnique('24시 응급 동물병원', ['open_24h', 'emergency']);
    }
    if (has('open_24h')) {
      pushUnique('24시 동물병원', ['open_24h']);
    }
    if (has('emergency')) {
      pushUnique('응급 동물병원', ['emergency']);
    }
    if (has('exotic_pet')) {
      pushUnique('특수동물 병원', ['exotic_pet']);
    }
    if (has('parking')) {
      pushUnique('동물병원 주차', ['parking']);
    }
  } else {
    if (has('off_leash')) {
      pushUnique('애견운동장', ['off_leash']);
    }

    if (has('large_dog')) {
      if (category === 'cafe') {
        pushUnique('대형견 동반 카페', ['large_dog']);
      } else if (category === 'restaurant') {
        pushUnique('대형견 동반 식당', ['large_dog']);
      }
    }

    if (has('outdoor_terrace')) {
      if (category === 'cafe') {
        pushUnique('테라스 애견동반 카페', ['outdoor_terrace']);
      } else if (category === 'restaurant') {
        pushUnique('테라스 애견동반 식당', ['outdoor_terrace']);
      }
    }

    if (has('indoor')) {
      if (category === 'cafe') {
        pushUnique('실내 애견동반 카페', ['indoor']);
      } else if (category === 'restaurant') {
        pushUnique('실내 애견동반 식당', ['indoor']);
      }
    }

    if (has('small_dog')) {
      if (category === 'cafe') {
        pushUnique('소형견 애견카페', ['small_dog']);
      } else if (category === 'restaurant') {
        pushUnique('소형견 동반 식당', ['small_dog']);
      }
    }

    if (has('leash_only')) {
      pushUnique(`${base}`, ['leash_only']);
    }

    if (has('parking')) {
      pushUnique(`${base} 주차`, ['parking']);
    }
  }

  // Always keep a fallback base category query at the end in case strict smart query returns few results
  pushUnique(base, []);

  // Limit to at most 2 smart queries + 1 fallback candidate
  return plans.slice(0, 3);
}

export function getSmartSearchDisplayKeyword(
  category: SpotCategory,
  filters: SpotDetailFilterId[],
): string {
  const plans = buildSmartSearchPlans(category, filters);
  return plans[0]?.keyword ?? KAKAO_CATEGORY_KEYWORDS[category];
}

const PARK_DISPLAY_BADGE_IDS: SpotDetailFilterId[] = [
  'outdoor_terrace',
  'leash_only',
  'small_dog',
  'large_dog',
  'off_leash',
  'parking',
];

function inferPlaceConditionMeta(
  item: KakaoKeywordPlaceResult,
  category: SpotCategory,
  selectedFilters: SpotDetailFilterId[],
  matchedQueryFilters: Set<SpotDetailFilterId>,
): {
  conditionBadges: PlaceConditionBadge[];
  featureTags: string[];
  matchedFilterCount: number;
} {
  const rawText = `${item.place_name} ${item.category_name} ${item.road_address_name} ${item.address_name}`.toLowerCase();
  const detectedIds = new Set<SpotDetailFilterId>();
  const allowedCategoryIds =
    CATEGORY_DETAIL_FILTERS[category].length > 0
      ? CATEGORY_DETAIL_FILTERS[category]
      : PARK_DISPLAY_BADGE_IDS;

  // 1. Direct text signals from Kakao place metadata
  if (/24시|24h|야간/.test(rawText)) {
    detectedIds.add('open_24h');
  }
  if (/응급|야간진료|당직|24시/.test(rawText)) {
    detectedIds.add('emergency');
  }
  if (/특수동물|소동물|조류|파충류|토끼|고슴도치|햄스터|앵무새|이그조틱/.test(rawText)) {
    detectedIds.add('exotic_pet');
  }
  if (/운동장|놀이터|파크|펫파크|잔디|오프리쉬/.test(rawText)) {
    detectedIds.add('off_leash');
  }
  if (/테라스|루프탑|야외|가든|정원|마당|데크|한강|천변/.test(rawText)) {
    detectedIds.add('outdoor_terrace');
  }
  if (/대형견/.test(rawText)) {
    detectedIds.add('large_dog');
  }
  if (/소형견/.test(rawText)) {
    detectedIds.add('small_dog');
  }
  if (/주차|파킹|타워|몰|스퀘어|백화점|마트|공원/.test(rawText)) {
    detectedIds.add('parking');
  }

  // 2. Category-natural defaults
  if (category === 'cafe' || category === 'restaurant') {
    detectedIds.add('indoor');
    detectedIds.add('small_dog');
  }
  if (category === 'park') {
    detectedIds.add('outdoor_terrace');
    detectedIds.add('leash_only');
    detectedIds.add('small_dog');
    detectedIds.add('large_dog');
  }

  // 3. Signals inherited from which smart Kakao query surfaced this place
  matchedQueryFilters.forEach((filterId) => {
    detectedIds.add(filterId);
  });

  // Order badges: user-selected active filters first, then remaining detected attributes (scoped to category)
  const orderedIds: SpotDetailFilterId[] = [];
  selectedFilters.forEach((fId) => {
    if (
      allowedCategoryIds.includes(fId) &&
      detectedIds.has(fId) &&
      !orderedIds.includes(fId)
    ) {
      orderedIds.push(fId);
    }
  });
  allowedCategoryIds.forEach((optId) => {
    if (detectedIds.has(optId) && !orderedIds.includes(optId)) {
      orderedIds.push(optId);
    }
  });

  const conditionBadges: PlaceConditionBadge[] = orderedIds.slice(0, 5).map((id) => {
    const meta = SPOT_DETAIL_FILTERS.find((f) => f.id === id)!;
    return {
      id: meta.id,
      emoji: meta.emoji,
      label: meta.shortBadgeLabel,
      tone: meta.badgeTone,
    };
  });

  const featureTags = orderedIds.slice(0, 4).map((id) => {
    const meta = SPOT_DETAIL_FILTERS.find((f) => f.id === id)!;
    return meta.featureTag;
  });

  const matchedFilterCount = selectedFilters.filter(
    (id) => allowedCategoryIds.includes(id) && detectedIds.has(id),
  ).length;

  return {
    conditionBadges,
    featureTags,
    matchedFilterCount,
  };
}

export async function searchKakaoPlacesByCategory(
  category: SpotCategory,
  centerLat: number,
  centerLng: number,
  userLat: number,
  userLng: number,
  filters: SpotDetailFilterId[] = [],
): Promise<CategoryPlacesResult> {
  try {
    const kakaoMaps = await loadKakaoMapsSdk();
    const ps = new kakaoMaps.services.Places();
    const centerLatLng = new kakaoMaps.LatLng(centerLat, centerLng);
    const plans = buildSmartSearchPlans(category, filters);
    const primaryKeyword = plans[0]?.keyword ?? KAKAO_CATEGORY_KEYWORDS[category];

    const runSingleKeywordSearch = (
      keyword: string,
    ): Promise<{items: KakaoKeywordPlaceResult[]; failed: boolean}> =>
      new Promise((resolve) => {
        ps.keywordSearch(
          keyword,
          (data, status) => {
            if (status === kakaoMaps.services.Status.OK) {
              resolve({items: data.slice(0, 15), failed: false});
              return;
            }
            if (status === kakaoMaps.services.Status.ZERO_RESULT) {
              resolve({items: [], failed: false});
              return;
            }
            resolve({items: [], failed: true});
          },
          {
            location: centerLatLng,
            radius: 3000,
            size: 15,
            sort: kakaoMaps.services.SortBy.DISTANCE,
          },
        );
      });

    // Execute primary smart query (and 2nd smart query in parallel if multiple filters exist)
    const primaryPlans =
      filters.length === 0
        ? [plans[0]]
        : plans.filter((p) => p.targetFilters.length > 0).slice(0, 2);

    const primaryResponses = await Promise.all(
      primaryPlans.map((plan) =>
        runSingleKeywordSearch(plan.keyword).then((res) => ({
          plan,
          ...res,
        })),
      ),
    );

    const mergedById = new Map<
      string,
      {item: KakaoKeywordPlaceResult; matchedFilters: Set<SpotDetailFilterId>}
    >();

    let anyFailed = primaryResponses.some((r) => r.failed);

    primaryResponses.forEach(({plan, items}) => {
      items.forEach((item) => {
        const existing = mergedById.get(item.id);
        if (existing) {
          plan.targetFilters.forEach((f) => existing.matchedFilters.add(f));
        } else {
          mergedById.set(item.id, {
            item,
            matchedFilters: new Set(plan.targetFilters),
          });
        }
      });
    });

    // Fallback to general category keyword if smart queries returned fewer than 3 places
    const fallbackPlan = plans.find((p) => p.targetFilters.length === 0);
    if (mergedById.size < 3 && fallbackPlan) {
      const fallbackRes = await runSingleKeywordSearch(fallbackPlan.keyword);
      if (fallbackRes.failed) {
        anyFailed = true;
      } else {
        fallbackRes.items.forEach((item) => {
          if (!mergedById.has(item.id)) {
            mergedById.set(item.id, {
              item,
              matchedFilters: new Set(),
            });
          }
        });
      }
    }

    if (mergedById.size === 0 && anyFailed) {
      return {
        places: [],
        searchKeyword: primaryKeyword,
        error: '카카오맵에서 주변 장소 정보를 가져오지 못했어요. 다시 시도해주세요.',
      };
    }

    const centerUserGap = haversineMeters(
      centerLat,
      centerLng,
      userLat,
      userLng,
    );

    const places: DiscoveredPlace[] = Array.from(mergedById.values())
      .map(({item, matchedFilters}) => {
        const lat = Number(item.y);
        const lng = Number(item.x);
        const parsedApiDistance = Number(item.distance);
        const distanceMeters =
          centerUserGap < 40 &&
          Number.isFinite(parsedApiDistance) &&
          parsedApiDistance > 0
            ? Math.round(parsedApiDistance)
            : haversineMeters(userLat, userLng, lat, lng);

        const isExplicitPetTag =
          category === 'cafe' ||
          category === 'restaurant' ||
          item.place_name.includes('애견') ||
          item.place_name.includes('반려견');

        const categoryParts = (item.category_name ?? '')
          .split('>')
          .map((s) => s.trim())
          .filter(Boolean);
        const lastCategoryLabel =
          categoryParts[categoryParts.length - 1] ||
          CATEGORY_BADGE_LABELS[category];

        const {conditionBadges, featureTags, matchedFilterCount} =
          inferPlaceConditionMeta(item, category, filters, matchedFilters);

        return {
          id: `kakao-${category}-${item.id}`,
          category,
          name: item.place_name,
          categoryLabel: lastCategoryLabel,
          roadAddress: item.road_address_name?.trim() || undefined,
          address: item.address_name?.trim() || undefined,
          phone: item.phone?.trim() || undefined,
          placeUrl:
            item.place_url?.trim() ||
            `https://map.kakao.com/link/map/${encodeURIComponent(item.place_name)},${lat},${lng}`,
          lat,
          lng,
          distanceMeters,
          distanceLabel: formatDistanceLabel(distanceMeters),
          isExplicitPetTag,
          conditionBadges,
          featureTags,
          matchedFilterCount,
        };
      })
      .sort((a, b) => {
        if (filters.length > 0 && b.matchedFilterCount !== a.matchedFilterCount) {
          return b.matchedFilterCount - a.matchedFilterCount;
        }
        return a.distanceMeters - b.distanceMeters;
      })
      .slice(0, 15);

    return {
      places,
      searchKeyword: primaryKeyword,
    };
  } catch (err) {
    return {
      places: [],
      error:
        err instanceof Error
          ? err.message
          : '카카오맵을 불러오지 못했어요. 잠시 후 다시 시도해주세요.',
    };
  }
}

export interface NearbyWalkSpotsResult {
  liveSpots: DiscoveredPlace[];
  fallbackSpots: DiscoveredPlace[];
}

export function buildFallbackWalkSpots(
  centerLat: number,
  centerLng: number,
): DiscoveredPlace[] {
  const isNearSeoulCityHall =
    haversineMeters(centerLat, centerLng, 37.5665, 126.978) < 5000;

  const templates = isNearSeoulCityHall
    ? [
        {
          id: 'fallback-seoul-plaza',
          name: '서울광장 잔디마당',
          categoryLabel: '도시근린공원',
          lat: 37.5657,
          lng: 126.9779,
          address: '서울 중구 을지로 12',
          tags: ['#짧은순환코스', '#평탄한길'],
        },
        {
          id: 'fallback-cheonggyecheon',
          name: '청계천 수변 산책로',
          categoryLabel: '수변산책로',
          lat: 37.5691,
          lng: 126.9787,
          address: '서울 종로구 서린동 청계천로',
          tags: ['#수변산책길', '#넓은산책로'],
        },
        {
          id: 'fallback-jeongdong-park',
          name: '정동공원 · 덕수궁 돌담길',
          categoryLabel: '힐링산책로',
          lat: 37.5659,
          lng: 126.9729,
          address: '서울 중구 정동길',
          tags: ['#그늘많음', '#평탄한보행로'],
        },
      ]
    : [
        {
          id: 'fallback-local-park',
          name: '우리 동네 근린공원',
          categoryLabel: '근린공원',
          lat: centerLat + 0.0034,
          lng: centerLng + 0.0026,
          address: '현재 위치 반경 450m 인근 공원',
          tags: ['#짧은순환코스', '#평탄한흙길'],
        },
        {
          id: 'fallback-local-stream',
          name: '동네 수변·천변 산책로',
          categoryLabel: '수변산책로',
          lat: centerLat - 0.0052,
          lng: centerLng + 0.0068,
          address: '현재 위치 반경 900m 인근 산책길',
          tags: ['#수변데크길', '#에너지발산'],
        },
        {
          id: 'fallback-local-forest',
          name: '숲그늘 힐링 둘레길',
          categoryLabel: '숲길산책로',
          lat: centerLat + 0.0048,
          lng: centerLng - 0.0054,
          address: '현재 위치 반경 700m 인근 녹지',
          tags: ['#그늘많음', '#관절부담적음'],
        },
      ];

  return templates.map((tpl) => {
    const distanceMeters = Math.max(
      120,
      haversineMeters(centerLat, centerLng, tpl.lat, tpl.lng),
    );
    return {
      id: tpl.id,
      category: 'park',
      name: tpl.name,
      categoryLabel: tpl.categoryLabel,
      roadAddress: tpl.address,
      address: tpl.address,
      placeUrl: `https://map.kakao.com/link/map/${encodeURIComponent(tpl.name)},${tpl.lat},${tpl.lng}`,
      lat: tpl.lat,
      lng: tpl.lng,
      distanceMeters,
      distanceLabel: formatDistanceLabel(distanceMeters),
      isExplicitPetTag: false,
      conditionBadges: [],
      featureTags: tpl.tags,
      matchedFilterCount: 0,
    };
  });
}

function isOutdoorWalkCandidate(item: KakaoKeywordPlaceResult): boolean {
  const name = item.place_name.trim();
  const cat = item.category_name.trim();
  const combined = `${name} ${cat}`;

  // Exclude auxiliary structures or commercial indoor shops unrelated to walking paths
  if (
    /주차장|화장실|매표소|관리사무소|안내소|버스정류장|지하철|역\b|부동산|편의점|약국|병원|의원|치과|주유소|세차장|모텔|호텔|아파트|빌딩|오피스텔/.test(
      name,
    )
  ) {
    return false;
  }

  if (
    /음식점|카페|커피|베이커리|마트|쇼핑|숙박|의료|가정,생활/.test(cat) &&
    !/공원|산책|둘레길|수변|생태|숲|정원|광장|천|강변/.test(name)
  ) {
    return false;
  }

  return /공원|산책|둘레길|천|강변|수변|호수|숲|정원|광장|놀이터|유원지|생태|녹지|해변|가로수|길/.test(
    combined,
  );
}

export async function searchNearbyWalkSpots(
  lat: number,
  lng: number,
): Promise<NearbyWalkSpotsResult> {
  const fallbackSpots = buildFallbackWalkSpots(lat, lng);

  try {
    const kakaoMaps = await loadKakaoMapsSdk();
    const ps = new kakaoMaps.services.Places();
    const centerLatLng = new kakaoMaps.LatLng(lat, lng);
    const keywords = ['공원', '산책로', '천변'];

    const queryKeyword = (keyword: string): Promise<KakaoKeywordPlaceResult[]> =>
      new Promise((resolve) => {
        ps.keywordSearch(
          keyword,
          (data, status) => {
            if (status === kakaoMaps.services.Status.OK) {
              resolve(data.slice(0, 15));
              return;
            }
            resolve([]);
          },
          {
            location: centerLatLng,
            radius: 3000,
            size: 15,
            sort: kakaoMaps.services.SortBy.DISTANCE,
          },
        );
      });

    const batches = await Promise.all(keywords.map(queryKeyword));
    const mergedById = new Map<string, KakaoKeywordPlaceResult>();

    batches.flat().forEach((item) => {
      if (!mergedById.has(item.id) && isOutdoorWalkCandidate(item)) {
        mergedById.set(item.id, item);
      }
    });

    const seenNames = new Set<string>();
    const liveSpots: DiscoveredPlace[] = [];

    for (const item of mergedById.values()) {
      const normalizedName = item.place_name.replace(/\s+/g, '').toLowerCase();
      if (seenNames.has(normalizedName)) continue;
      seenNames.add(normalizedName);

      const spotLat = Number(item.y);
      const spotLng = Number(item.x);
      if (!Number.isFinite(spotLat) || !Number.isFinite(spotLng)) continue;

      const parsedDistance = Number(item.distance);
      const distanceMeters =
        Number.isFinite(parsedDistance) && parsedDistance > 0
          ? Math.round(parsedDistance)
          : haversineMeters(lat, lng, spotLat, spotLng);

      const categoryParts = (item.category_name ?? '')
        .split('>')
        .map((s) => s.trim())
        .filter(Boolean);
      const lastCategoryLabel =
        categoryParts[categoryParts.length - 1] || CATEGORY_BADGE_LABELS.park;

      const {conditionBadges, featureTags} = inferPlaceConditionMeta(
        item,
        'park',
        [],
        new Set(),
      );

      liveSpots.push({
        id: `kakao-park-${item.id}`,
        category: 'park',
        name: item.place_name,
        categoryLabel: lastCategoryLabel,
        roadAddress: item.road_address_name?.trim() || undefined,
        address: item.address_name?.trim() || undefined,
        phone: item.phone?.trim() || undefined,
        placeUrl:
          item.place_url?.trim() ||
          `https://map.kakao.com/link/map/${encodeURIComponent(item.place_name)},${spotLat},${spotLng}`,
        lat: spotLat,
        lng: spotLng,
        distanceMeters,
        distanceLabel: formatDistanceLabel(distanceMeters),
        isExplicitPetTag:
          item.place_name.includes('애견') || item.place_name.includes('반려견'),
        conditionBadges,
        featureTags,
        matchedFilterCount: 0,
      });
    }

    liveSpots.sort((a, b) => a.distanceMeters - b.distanceMeters);

    return {
      liveSpots,
      fallbackSpots,
    };
  } catch {
    return {
      liveSpots: [],
      fallbackSpots,
    };
  }
}

