export type SpotCategory = 'park' | 'cafe' | 'restaurant' | 'vet';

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
}

export interface CategoryPlacesResult {
  places: DiscoveredPlace[];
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

  const endpoints: Array<{url: string; timeoutMs: number}> = [
    {
      url: `https://router.project-osrm.org/route/v1/foot/${startLng},${startLat};${destLng},${destLat}?overview=full&geometries=geojson`,
      timeoutMs: 3000,
    },
    {
      url: `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${startLng},${startLat};${destLng},${destLat}?overview=full&geometries=geojson`,
      timeoutMs: 2000,
    },
  ];

  for (const {url, timeoutMs} of endpoints) {
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onExternalAbort, {once: true});

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        cache: 'no-store',
      });

      if (externalSignal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      if (!res.ok) {
        // 429 rate-limit or 5xx/4xx -> immediately try backup server or fallback
        continue;
      }

      const data = (await res.json()) as OsrmRouteResponse;
      const route = data.routes?.[0];
      const rawCoords = route?.geometry?.coordinates;
      if (data.code !== 'Ok' || !route || !rawCoords || rawCoords.length < 2) {
        continue;
      }

      const path: WalkingRouteCoord[] = rawCoords.map(([lng, lat]) => ({lat, lng}));
      const rawDist =
        typeof route.distance === 'number' && Number.isFinite(route.distance)
          ? Math.round(route.distance)
          : haversineMeters(startLat, startLng, destLat, destLng);
      const distanceMeters = Math.max(10, rawDist);
      const durationMinutes = Math.max(1, Math.round(distanceMeters / 65));

      return {
        path,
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
      // Timed out or network error -> move immediately to next server or fallback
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

export async function searchKakaoPlacesByCategory(
  category: SpotCategory,
  centerLat: number,
  centerLng: number,
  userLat: number,
  userLng: number,
): Promise<CategoryPlacesResult> {
  try {
    const kakaoMaps = await loadKakaoMapsSdk();
    const ps = new kakaoMaps.services.Places();
    const keyword = KAKAO_CATEGORY_KEYWORDS[category];
    const centerLatLng = new kakaoMaps.LatLng(centerLat, centerLng);

    return await new Promise<CategoryPlacesResult>((resolve) => {
      ps.keywordSearch(
        keyword,
        (data, status) => {
          if (status === kakaoMaps.services.Status.OK) {
            const places: DiscoveredPlace[] = data
              .slice(0, 15)
              .map((item) => {
                const lat = Number(item.y);
                const lng = Number(item.x);
                const centerUserGap = haversineMeters(
                  centerLat,
                  centerLng,
                  userLat,
                  userLng,
                );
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
                };
              })
              .sort((a, b) => a.distanceMeters - b.distanceMeters);

            resolve({places});
            return;
          }

          if (status === kakaoMaps.services.Status.ZERO_RESULT) {
            resolve({places: []});
            return;
          }

          resolve({
            places: [],
            error: '카카오맵에서 주변 장소 정보를 가져오지 못했어요. 다시 시도해주세요.',
          });
        },
        {
          location: centerLatLng,
          radius: 3000,
          size: 15,
          sort: kakaoMaps.services.SortBy.DISTANCE,
        },
      );
    });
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
