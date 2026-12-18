import {
  BellRing,
  Check,
  Clock,
  Copy,
  Crosshair,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  PawPrint,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Route,
  SlidersHorizontal,
  Star,
  Trash2,
  Users,
  X,
  ChevronRight,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {FormEvent, useCallback, useEffect, useRef, useState} from 'react';
import {
  DogProfile,
  IncomingWalkGreeting,
  MapSpot,
  WalkLog,
  WalkBuddyPlan,
  WalkFeedPost,
  WalkGreeting,
} from '../types';
import {
  CATEGORY_DETAIL_FILTERS,
  DiscoveredPlace,
  KAKAO_CATEGORY_KEYWORDS,
  KakaoCircleInstance,
  KakaoCustomOverlayInstance,
  KakaoMapInstance,
  KakaoMapsNamespace,
  KakaoMarkerInstance,
  KakaoPolylineInstance,
  PlaceConditionBadge,
  SpotCategory,
  SpotDetailFilterId,
  WalkingRouteResult,
  fetchWalkingRoute,
  formatDistanceLabel,
  formatWalkingDurationLabel,
  getFiltersForCategory,
  getSmartSearchDisplayKeyword,
  haversineMeters,
  loadKakaoMapsSdk,
  searchKakaoPlacesByCategory,
} from '../utils/petPlacesService';
import {playPopSound, playRewardFanfare} from '../utils/soundEffects';
import {useBackHandler} from '../utils/backHistory';
import {
  buildDogCharacterSvgString,
  getDefaultCharacterForBreed,
} from '../utils/dogCharacter';
import {reportAnonymousWalkLog} from '../utils/supabaseAnalytics';
import {
  BrowserGpsResult,
  ReverseGeocodeResult,
  SEOUL_CITY_HALL_COORDS,
  getBrowserGpsCoords,
  reverseGeocodeArea,
} from '../utils/weatherService';
import {FocusGreetingSignal, WalkFriendsSection} from './WalkFriendsSection';
import {WalkGreetingsSection} from './WalkGreetingsSection';
import {animatePolylineDraw, routeHeadDotHtml} from '../utils/routeAnimation';
import {PlaceDetailModal} from './PlaceDetailModal';
import {DrawnRoute, RouteDrawModal} from './RouteDrawModal';
import {TrailGuideModal} from './TrailGuideModal';

export type MapSubTab = 'map' | 'friends' | 'greetings';

export interface MapTabProps {
  dogs?: DogProfile[];
  selectedDogId?: string | null;
  spots: MapSpot[];
  feedPosts?: WalkFeedPost[];
  currentTempC?: number;
  subTab?: MapSubTab;
  onChangeSubTab?: (tab: MapSubTab) => void;
  myWalkPlans?: WalkBuddyPlan[];
  sentGreetings?: WalkGreeting[];
  incomingGreetings?: IncomingWalkGreeting[];
  focusGreetingSignal?: FocusGreetingSignal | null;
  onAddWalkPlan?: (plan: Omit<WalkBuddyPlan, 'id' | 'isMine' | 'createdAt'>) => void;
  onDeleteWalkPlan?: (id: string) => void;
  onSendGreeting?: (planId: string, message: string) => void;
  onCancelGreeting?: (planId: string) => void;
  onAcceptIncomingGreeting?: (id: string) => void;
  onDismissIncomingGreeting?: (id: string) => void;
  onSimulateIncomingGreeting?: (plan?: WalkBuddyPlan) => void;
  onAddSpot: (spot: Omit<MapSpot, 'id' | 'createdAt'>) => void;
  onAddLog?: (log: Omit<WalkLog, 'id' | 'createdAt'>) => void;
  onDeleteSpot: (id: string) => void;
  onAddFeedPost?: (
    post: Omit<WalkFeedPost, 'id' | 'createdAt' | 'likes' | 'likedByMe'>,
  ) => void;
  onToggleLikeFeedPost?: (id: string) => void;
  onDeleteFeedPost?: (id: string) => void;
}

interface CategoryTabOption {
  id: SpotCategory;
  emoji: string;
  label: string;
  pinBg: string;
  pinBorder: string;
}

const CATEGORY_TABS: CategoryTabOption[] = [
  {
    id: 'park',
    emoji: '🌳',
    label: '공원/산책로',
    pinBg: '#ECF7EE',
    pinBorder: '#356F4B',
  },
  {
    id: 'cafe',
    emoji: '☕',
    label: '애견동반 카페',
    pinBg: '#FFF3EB',
    pinBorder: '#E87A54',
  },
  {
    id: 'restaurant',
    emoji: '🍽️',
    label: '애견동반 식당',
    pinBg: '#FFF7E5',
    pinBorder: '#D99B26',
  },
  {
    id: 'vet',
    emoji: '🏥',
    label: '동물병원',
    pinBg: '#EEF5FD',
    pinBorder: '#2563EB',
  },
];

const QUICK_MEMO_TAGS = [
  '대형견 가능',
  '그늘 많음',
  '배변봉투함 있음',
  '음수대 있음',
  '평지 위주',
  '야간 조명 밝음',
];

const CONDITION_BADGE_TONES: Record<PlaceConditionBadge['tone'], string> = {
  peach: 'bg-[#FFF3EB] border-[#F6D3BE] text-[#B9522F]',
  mint: 'bg-[#ECF7EE] border-[#C1E2C9] text-[#225536]',
  sky: 'bg-[#EEF5FD] border-[#C9DDF8] text-[#1D4ED8]',
  amber: 'bg-[#FFF8E6] border-[#F2DAA3] text-[#9C5C16]',
  lavender: 'bg-[#F4F0FD] border-[#DCD1FA] text-[#5B3EB8]',
};

function createUserLocationHtml(
  isLiveGps: boolean,
  dog?: DogProfile | null,
): string {
  const accentColor = isLiveGps ? '#2563EB' : '#E87A54';
  const ringColor = isLiveGps
    ? 'rgba(37, 99, 235, 0.35)'
    : 'rgba(232, 122, 84, 0.28)';

  if (dog) {
    const usePhoto = dog.avatarMode === 'photo' && Boolean(dog.photoUrl);
    const avatarInner = usePhoto
      ? `<img src="${escapeHtmlText(dog.photoUrl!)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;" />`
      : buildDogCharacterSvgString(
          dog.character ?? getDefaultCharacterForBreed(dog.breed, dog.size),
          36,
          'map_user_dog_pin',
        );

    return `
      <div style="position:relative;width:50px;height:54px;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;">
        <span class="pawwalk-gps-ring-anim" style="position:absolute;top:5px;left:5px;width:40px;height:40px;border-radius:9999px;background:${ringColor};"></span>
        <div style="position:relative;width:40px;height:40px;border-radius:9999px;border:3px solid ${accentColor};background:#FFFFFF;box-shadow:0 4px 12px rgba(0,0,0,0.28);overflow:hidden;display:flex;align-items:center;justify-content:center;">
          ${avatarInner}
        </div>
        <span style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid ${accentColor};margin-top:-1px;"></span>
      </div>
    `;
  }

  return `
    <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;pointer-events:none;">
      <span class="pawwalk-gps-ring-anim" style="position:absolute;width:36px;height:36px;border-radius:9999px;background:${ringColor};"></span>
      <span style="position:relative;width:26px;height:26px;border-radius:9999px;background:${accentColor};border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;font-size:13px;line-height:1;">🐾</span>
    </div>
  `;
}

function createKakaoMarkerImage(
  kakaoMaps: KakaoMapsNamespace,
  category: SpotCategory,
  isSelected: boolean,
): unknown {
  const meta = CATEGORY_TABS.find((t) => t.id === category) ?? CATEGORY_TABS[0];
  const bg = isSelected ? '#E87A54' : meta.pinBg;
  const stroke = isSelected ? '#FFFFFF' : meta.pinBorder;
  const width = isSelected ? 42 : 34;
  const height = isSelected ? 48 : 40;
  const cx = width / 2;
  const r = isSelected ? 17 : 14;
  const cy = r + 3;
  const fontSize = isSelected ? 17 : 14;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <polygon points="${cx - 6},${cy + r - 2} ${cx + 6},${cy + r - 2} ${cx},${height - 1}" fill="${stroke}" />
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${bg}" stroke="${stroke}" stroke-width="2.5" />
      <text x="${cx}" y="${cy + fontSize * 0.35}" text-anchor="middle" font-size="${fontSize}">${meta.emoji}</text>
    </svg>
  `.trim();

  const src = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  const size = new kakaoMaps.Size(width, height);
  const offset = new kakaoMaps.Point(cx, height - 1);
  return new kakaoMaps.MarkerImage(src, size, {offset});
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createDestinationBadgeHtml(placeName: string): string {
  return `
    <div style="padding:4px 10px;border-radius:9999px;background:#065F46;color:#FFFFFF;font-size:11px;font-weight:700;box-shadow:0 4px 12px rgba(6,95,70,0.35);border:2px solid #FFFFFF;white-space:nowrap;max-width:190px;overflow:hidden;text-overflow:ellipsis;">
      🏁 ${escapeHtmlText(placeName)}
    </div>
  `;
}

function formatSavedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

export function MapTab({
  dogs = [],
  selectedDogId = null,
  spots,
  currentTempC,
  subTab: controlledSubTab,
  onChangeSubTab,
  myWalkPlans = [],
  sentGreetings = [],
  incomingGreetings = [],
  focusGreetingSignal,
  onAddWalkPlan,
  onDeleteWalkPlan,
  onSendGreeting,
  onCancelGreeting,
  onAcceptIncomingGreeting,
  onDismissIncomingGreeting,
  onSimulateIncomingGreeting,
  onAddSpot,
  onAddLog,
  onDeleteSpot,
}: MapTabProps) {
  const activeDog = dogs.find((d) => d.id === selectedDogId) ?? dogs[0] ?? null;
  const unreadIncomingCount = incomingGreetings.filter(
    (g) => !g.read && !g.accepted,
  ).length;
  const [internalSubTab, setInternalSubTab] = useState<MapSubTab>('map');
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = (next: MapSubTab) => {
    setInternalSubTab(next);
    onChangeSubTab?.(next);
  };

  const [activeCategory, setActiveCategory] = useState<SpotCategory>('park');
  const [selectedFilters, setSelectedFilters] = useState<SpotDetailFilterId[]>([]);
  const [userGps, setUserGps] = useState<BrowserGpsResult>({
    lat: SEOUL_CITY_HALL_COORDS.lat,
    lng: SEOUL_CITY_HALL_COORDS.lng,
    isLiveGps: false,
    status: 'unavailable',
    label: SEOUL_CITY_HALL_COORDS.label,
  });
  const [gpsLoading, setGpsLoading] = useState<boolean>(true);
  const [areaInfo, setAreaInfo] = useState<ReverseGeocodeResult | null>(null);
  const [places, setPlaces] = useState<DiscoveredPlace[]>([]);
  const [placesLoading, setPlacesLoading] = useState<boolean>(false);
  const [placesError, setPlacesError] = useState<string>('');
  const [sdkError, setSdkError] = useState<string>('');
  const [selectedPlace, setSelectedPlace] = useState<DiscoveredPlace | null>(null);
  const [mapMovedFar, setMapMovedFar] = useState<boolean>(false);

  // In-app walking route navigation state
  const [activeRoute, setActiveRoute] = useState<{
    destination: DiscoveredPlace;
    route: WalkingRouteResult;
  } | null>(null);
  const [isRouting, setIsRouting] = useState<boolean>(false);
  const [detailPlace, setDetailPlace] = useState<DiscoveredPlace | null>(null);
  // 나만의 산책로: 지도에서 직접 그린 경로
  const [showRouteDraw, setShowRouteDraw] = useState(false);
  const [drawnRoute, setDrawnRoute] = useState<DrawnRoute | null>(null);
  const [viewingTrail, setViewingTrail] = useState<MapSpot | null>(null);
  const [guidingTrail, setGuidingTrail] = useState<MapSpot | null>(null);
  const [guideSavedNotice, setGuideSavedNotice] = useState('');
  const [routeError, setRouteError] = useState<string>('');
  const [copiedAddressId, setCopiedAddressId] = useState<string | null>(null);
  const copyResetTimerRef = useRef<number | null>(null);

  // Custom trail registration state
  const [showTrailForm, setShowTrailForm] = useState<boolean>(false);
  const [trailName, setTrailName] = useState<string>('');
  const [trailMemo, setTrailMemo] = useState<string>('');
  const [trailRating, setTrailRating] = useState<number>(5);
  const [formError, setFormError] = useState<string>('');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const kakaoMapsRef = useRef<KakaoMapsNamespace | null>(null);
  const mapInstanceRef = useRef<KakaoMapInstance | null>(null);
  const userOverlayRef = useRef<KakaoCustomOverlayInstance | null>(null);
  const radiusCircleRef = useRef<KakaoCircleInstance | null>(null);
  const placeMarkersRef = useRef<KakaoMarkerInstance[]>([]);
  const routeCasingPolylineRef = useRef<KakaoPolylineInstance | null>(null);
  const routePolylineRef = useRef<KakaoPolylineInstance | null>(null);
  const stopRouteAnimRef = useRef<(() => void) | null>(null);
  const destBadgeOverlayRef = useRef<KakaoCustomOverlayInstance | null>(null);
  const routeAbortRef = useRef<AbortController | null>(null);
  const routeRequestSeqRef = useRef<number>(0);
  const lastSearchCenterRef = useRef<{lat: number; lng: number}>({
    lat: SEOUL_CITY_HALL_COORDS.lat,
    lng: SEOUL_CITY_HALL_COORDS.lng,
  });
  const userGpsRef = useRef<BrowserGpsResult>(userGps);
  const activeDogRef = useRef<DogProfile | null>(activeDog);
  const activeRouteRef = useRef(activeRoute);
  const selectedFiltersRef = useRef<SpotDetailFilterId[]>(selectedFilters);
  const searchRequestSeqRef = useRef<number>(0);

  userGpsRef.current = userGps;
  activeDogRef.current = activeDog;
  activeRouteRef.current = activeRoute;
  selectedFiltersRef.current = selectedFilters;

  const availableFilters = getFiltersForCategory(activeCategory);
  const activeCategoryFilters = selectedFilters.filter((id) =>
    CATEGORY_DETAIL_FILTERS[activeCategory].includes(id),
  );

  const customTrails = spots.filter((spot) => spot.category === 'trail');

  const runKakaoSearch = useCallback(
    async (
      category: SpotCategory,
      centerLat: number,
      centerLng: number,
      filters?: SpotDetailFilterId[],
    ) => {
      const requestId = ++searchRequestSeqRef.current;
      const effectiveFilters = filters ?? selectedFiltersRef.current;
      setPlacesLoading(true);
      setPlacesError('');
      setMapMovedFar(false);
      lastSearchCenterRef.current = {lat: centerLat, lng: centerLng};

      const kakaoMaps = kakaoMapsRef.current;
      if (kakaoMaps && radiusCircleRef.current) {
        radiusCircleRef.current.setPosition(new kakaoMaps.LatLng(centerLat, centerLng));
      }

      const gps = userGpsRef.current;
      const result = await searchKakaoPlacesByCategory(
        category,
        centerLat,
        centerLng,
        gps.lat,
        gps.lng,
        effectiveFilters,
      );

      if (requestId !== searchRequestSeqRef.current) return;

      setPlaces(result.places);
      setPlacesError(result.error ?? '');
      setPlacesLoading(false);
    },
    [],
  );

  // Initialize Kakao Map once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    let cancelled = false;
    let relayoutTimerId: number | null = null;

    void (async () => {
      try {
        const kakaoMaps = await loadKakaoMapsSdk();
        if (cancelled || !mapContainerRef.current) return;

        kakaoMapsRef.current = kakaoMaps;
        setSdkError('');

        const initialLatLng = new kakaoMaps.LatLng(
          SEOUL_CITY_HALL_COORDS.lat,
          SEOUL_CITY_HALL_COORDS.lng,
        );

        const map = new kakaoMaps.Map(mapContainerRef.current, {
          center: initialLatLng,
          level: 5,
        });

        const zoomControl = new kakaoMaps.ZoomControl();
        map.addControl(zoomControl, kakaoMaps.ControlPosition.TOPLEFT);

        const circle = new kakaoMaps.Circle({
          center: initialLatLng,
          radius: 3000,
          strokeWeight: 1.5,
          strokeColor: '#E87A54',
          strokeOpacity: 0.4,
          strokeStyle: 'dashed',
          fillColor: '#E87A54',
          fillOpacity: 0.05,
          map,
        });
        radiusCircleRef.current = circle;

        const userOverlay = new kakaoMaps.CustomOverlay({
          position: initialLatLng,
          content: createUserLocationHtml(false, activeDogRef.current),
          xAnchor: 0.5,
          yAnchor: 0.6,
          zIndex: 20,
          map,
        });
        userOverlayRef.current = userOverlay;

        kakaoMaps.event.addListener(map, 'click', () => {
          if (!activeRouteRef.current) {
            routeAbortRef.current?.abort();
            routeAbortRef.current = null;
            routeRequestSeqRef.current += 1;
            setIsRouting(false);
            setRouteError('');
          }
          setSelectedPlace(null);
        });

        kakaoMaps.event.addListener(map, 'idle', () => {
          const center = map.getCenter();
          const dist = haversineMeters(
            lastSearchCenterRef.current.lat,
            lastSearchCenterRef.current.lng,
            center.getLat(),
            center.getLng(),
          );
          if (dist >= 450) {
            setMapMovedFar(true);
          }
        });

        mapInstanceRef.current = map;

        relayoutTimerId = window.setTimeout(() => {
          if (!cancelled && mapInstanceRef.current) {
            mapInstanceRef.current.relayout();
          }
        }, 300);

        // Fetch user's real GPS location
        setGpsLoading(true);
        const gps = await getBrowserGpsCoords(7000, false);
        if (cancelled) return;

        setUserGps(gps);
        userGpsRef.current = gps;

        const gpsLatLng = new kakaoMaps.LatLng(gps.lat, gps.lng);
        map.setCenter(gpsLatLng);
        userOverlay.setPosition(gpsLatLng);
        userOverlay.setContent(createUserLocationHtml(gps.isLiveGps, activeDogRef.current));
        circle.setPosition(gpsLatLng);

        const area = await reverseGeocodeArea(gps.lat, gps.lng);
        if (cancelled) return;

        setAreaInfo(area);
        setGpsLoading(false);

        await runKakaoSearch('park', gps.lat, gps.lng);
      } catch (err) {
        if (cancelled) return;
        setGpsLoading(false);
        setSdkError(
          err instanceof Error
            ? err.message
            : '카카오맵을 불러오는 데 실패했어요. 네트워크 상태를 확인해주세요.',
        );
      }
    })();

    return () => {
      cancelled = true;
      if (relayoutTimerId !== null) {
        window.clearTimeout(relayoutTimerId);
      }
      routeAbortRef.current?.abort();
      stopRouteAnimRef.current?.();
      stopRouteAnimRef.current = null;
      routeCasingPolylineRef.current?.setMap(null);
      routePolylineRef.current?.setMap(null);
      destBadgeOverlayRef.current?.setMap(null);
      placeMarkersRef.current.forEach((m) => m.setMap(null));
      placeMarkersRef.current = [];
      userOverlayRef.current?.setMap(null);
      radiusCircleRef.current?.setMap(null);
      mapInstanceRef.current = null;
      userOverlayRef.current = null;
      radiusCircleRef.current = null;
      routeCasingPolylineRef.current = null;
      routePolylineRef.current = null;
      destBadgeOverlayRef.current = null;
    };
  }, [runKakaoSearch]);

  const abortOngoingRouteRequest = useCallback(() => {
    routeAbortRef.current?.abort();
    routeAbortRef.current = null;
    routeRequestSeqRef.current += 1;
    setIsRouting(false);
  }, []);

  const clearRoutePolylineOverlays = useCallback(() => {
    stopRouteAnimRef.current?.();
    stopRouteAnimRef.current = null;
    routeCasingPolylineRef.current?.setMap(null);
    routePolylineRef.current?.setMap(null);
    destBadgeOverlayRef.current?.setMap(null);
    routeCasingPolylineRef.current = null;
    routePolylineRef.current = null;
    destBadgeOverlayRef.current = null;
  }, []);

  const handleExitNavigation = useCallback(() => {
    abortOngoingRouteRequest();
    clearRoutePolylineOverlays();
    setActiveRoute(null);
    setRouteError('');
    setSelectedPlace(null);

    const map = mapInstanceRef.current;
    const kakaoMaps = kakaoMapsRef.current;
    if (map && kakaoMaps) {
      radiusCircleRef.current?.setMap(map);
      const center = lastSearchCenterRef.current;
      map.panTo(new kakaoMaps.LatLng(center.lat, center.lng));
    }
  }, [abortOngoingRouteRequest, clearRoutePolylineOverlays]);

  // Android hardware Back handlers for store detail bottom sheet, active route, and trail form (Priority 1)
  useBackHandler(showTrailForm, () => setShowTrailForm(false), 'map-trail-form');
  useBackHandler(Boolean(activeRoute), handleExitNavigation, 'map-active-route');
  useBackHandler(
    Boolean(selectedPlace),
    () => {
      if (!activeRouteRef.current) {
        abortOngoingRouteRequest();
        setRouteError('');
      }
      setSelectedPlace(null);
    },
    'map-place-sheet',
  );

  const fitMapToActiveRoute = useCallback(
    (
      map: KakaoMapInstance,
      kakaoMaps: KakaoMapsNamespace,
      route: WalkingRouteResult,
      dest: DiscoveredPlace,
    ) => {
      const bounds = new kakaoMaps.LatLngBounds();
      const gps = userGpsRef.current;
      bounds.extend(new kakaoMaps.LatLng(gps.lat, gps.lng));
      bounds.extend(new kakaoMaps.LatLng(dest.lat, dest.lng));
      route.path.forEach((pt) => {
        bounds.extend(new kakaoMaps.LatLng(pt.lat, pt.lng));
      });
      map.setBounds(bounds, 96, 36, 120, 36);
    },
    [],
  );

  // Re-query Kakao Places whenever category tab or detailed filters change
  const isFirstSearchEffectMountRef = useRef(true);
  useEffect(() => {
    if (isFirstSearchEffectMountRef.current) {
      isFirstSearchEffectMountRef.current = false;
      return;
    }
    abortOngoingRouteRequest();
    clearRoutePolylineOverlays();
    setActiveRoute(null);
    setRouteError('');
    setSelectedPlace(null);
    setPlaces([]);
    const map = mapInstanceRef.current;
    if (map) {
      radiusCircleRef.current?.setMap(map);
    }
    const center = map?.getCenter();
    const lat = center ? center.getLat() : userGpsRef.current.lat;
    const lng = center ? center.getLng() : userGpsRef.current.lng;
    void runKakaoSearch(activeCategory, lat, lng, selectedFilters);
  }, [
    activeCategory,
    selectedFilters,
    abortOngoingRouteRequest,
    clearRoutePolylineOverlays,
    runKakaoSearch,
  ]);

  // Keep user location marker synced with active dog character customization
  useEffect(() => {
    if (userOverlayRef.current) {
      userOverlayRef.current.setContent(
        createUserLocationHtml(userGpsRef.current.isLiveGps, activeDog),
      );
    }
  }, [activeDog, userGps.isLiveGps]);

  // Relayout Kakao Map when returning from another sub-tab
  useEffect(() => {
    if (subTab === 'map') {
      const id = window.setTimeout(() => {
        const map = mapInstanceRef.current;
        const kakaoMaps = kakaoMapsRef.current;
        if (map && kakaoMaps) {
          map.relayout();
          const currentRoute = activeRouteRef.current;
          if (currentRoute) {
            fitMapToActiveRoute(
              map,
              kakaoMaps,
              currentRoute.route,
              currentRoute.destination,
            );
          } else {
            const gps = userGpsRef.current;
            map.setCenter(new kakaoMaps.LatLng(gps.lat, gps.lng));
          }
        }
      }, 60);
      return () => window.clearTimeout(id);
    }
  }, [subTab, fitMapToActiveRoute]);

  // Render Kakao markers whenever places, selectedPlace, or activeRoute changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    const kakaoMaps = kakaoMapsRef.current;
    if (!map || !kakaoMaps) return;

    placeMarkersRef.current.forEach((marker) => marker.setMap(null));
    placeMarkersRef.current = [];

    const visiblePlaces = activeRoute ? [activeRoute.destination] : places;

    visiblePlaces.forEach((place) => {
      const isSelected =
        activeRoute?.destination.id === place.id || selectedPlace?.id === place.id;
      const position = new kakaoMaps.LatLng(place.lat, place.lng);
      const image = createKakaoMarkerImage(kakaoMaps, place.category, isSelected);
      const marker = new kakaoMaps.Marker({
        position,
        image,
        title: place.name,
        zIndex: isSelected ? 12 : 3,
        map,
      });

      if (!activeRoute) {
        kakaoMaps.event.addListener(marker, 'click', () => {
          abortOngoingRouteRequest();
          clearRoutePolylineOverlays();
          setActiveRoute(null);
          setRouteError('');
          setSelectedPlace(place);
          radiusCircleRef.current?.setMap(map);
          map.panTo(position);
        });
      }

      placeMarkersRef.current.push(marker);
    });
  }, [places, selectedPlace, activeRoute, abortOngoingRouteRequest, clearRoutePolylineOverlays]);

  const handleStartInAppNavigation = async (place: DiscoveredPlace) => {
    const map = mapInstanceRef.current;
    const kakaoMaps = kakaoMapsRef.current;
    if (!map || !kakaoMaps) return;

    // 1. 이전 경로 탐색 요청 즉시 취소, 로딩 상태 false 초기화, 기존 경로 선 즉시 제거
    abortOngoingRouteRequest();
    clearRoutePolylineOverlays();
    setActiveRoute(null);
    setRouteError('');

    const controller = new AbortController();
    routeAbortRef.current = controller;
    const reqSeq = ++routeRequestSeqRef.current;
    setIsRouting(true);

    try {
      const gps = userGpsRef.current;
      const route = await fetchWalkingRoute(
        gps.lat,
        gps.lng,
        place.lat,
        place.lng,
        controller.signal,
      );

      if (controller.signal.aborted || reqSeq !== routeRequestSeqRef.current) {
        return;
      }

      clearRoutePolylineOverlays();
      radiusCircleRef.current?.setMap(null);

      const kakaoPath = route.path.map(
        (pt) => new kakaoMaps.LatLng(pt.lat, pt.lng),
      );

      const casingPolyline = new kakaoMaps.Polyline({
        map,
        path: kakaoPath,
        strokeWeight: route.isFallback ? 9 : 10,
        strokeColor: route.isFallback ? '#ECFDF5' : '#065F46',
        strokeOpacity: route.isFallback ? 0.75 : 0.32,
        strokeStyle: route.isFallback ? 'dash' : 'solid',
      });

      const routePolyline = new kakaoMaps.Polyline({
        map,
        path: kakaoPath,
        strokeWeight: route.isFallback ? 5 : 6,
        strokeColor: route.isFallback ? '#059669' : '#10B981',
        strokeOpacity: 0.95,
        strokeStyle: route.isFallback ? 'dash' : 'solid',
      });

      const destBadge = new kakaoMaps.CustomOverlay({
        position: new kakaoMaps.LatLng(place.lat, place.lng),
        content: createDestinationBadgeHtml(place.name),
        xAnchor: 0.5,
        yAnchor: 2.35,
        zIndex: 18,
        map,
      });

      routeCasingPolylineRef.current = casingPolyline;
      routePolylineRef.current = routePolyline;
      destBadgeOverlayRef.current = destBadge;

      setActiveRoute({destination: place, route});
      // 경로를 출발점에서 목적지까지 그려 나가요 (지도가 경로에 맞춰 이동한 뒤 시작)
      stopRouteAnimRef.current?.();
      stopRouteAnimRef.current = animatePolylineDraw(
        kakaoMaps,
        [casingPolyline, routePolyline],
        route.path,
        {
          delay: 350,
          head: new kakaoMaps.CustomOverlay({
            position: kakaoPath[0],
            content: routeHeadDotHtml('#10B981'),
            xAnchor: 0.5,
            yAnchor: 0.5,
            zIndex: 17,
            map,
          }),
        },
      );
      setSelectedPlace(null);
      setMapMovedFar(false);
      fitMapToActiveRoute(map, kakaoMaps, route, place);
      playRewardFanfare();
    } catch (err) {
      if (controller.signal.aborted || reqSeq !== routeRequestSeqRef.current) {
        return;
      }
      setRouteError(
        err instanceof Error
          ? err.message
          : '도보 경로를 탐색하지 못했어요. 다시 시도해주세요.',
      );
    } finally {
      if (reqSeq === routeRequestSeqRef.current) {
        setIsRouting(false);
        routeAbortRef.current = null;
      }
    }
  };

  const handleReturnToMyLocation = async () => {
    setGpsLoading(true);
    const gps = await getBrowserGpsCoords(6000, true);
    setUserGps(gps);
    userGpsRef.current = gps;

    const area = await reverseGeocodeArea(gps.lat, gps.lng);
    setAreaInfo(area);
    setGpsLoading(false);

    const map = mapInstanceRef.current;
    const kakaoMaps = kakaoMapsRef.current;
    if (map && kakaoMaps) {
      const gpsLatLng = new kakaoMaps.LatLng(gps.lat, gps.lng);
      userOverlayRef.current?.setPosition(gpsLatLng);
      userOverlayRef.current?.setContent(
        createUserLocationHtml(gps.isLiveGps, activeDogRef.current),
      );
      radiusCircleRef.current?.setPosition(gpsLatLng);
      map.panTo(gpsLatLng);
    }

    if (!activeRouteRef.current) {
      abortOngoingRouteRequest();
      clearRoutePolylineOverlays();
      setSelectedPlace(null);
      setRouteError('');
      await runKakaoSearch(activeCategory, gps.lat, gps.lng, selectedFiltersRef.current);
    }
  };

  const handleSearchCurrentMapCenter = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const center = map.getCenter();
    abortOngoingRouteRequest();
    clearRoutePolylineOverlays();
    setSelectedPlace(null);
    setRouteError('');
    void runKakaoSearch(
      activeCategory,
      center.getLat(),
      center.getLng(),
      selectedFiltersRef.current,
    );
  };

  const handleToggleDetailFilter = (filterId: SpotDetailFilterId) => {
    playPopSound();
    setSelectedFilters((prev) =>
      prev.includes(filterId)
        ? prev.filter((id) => id !== filterId)
        : [...prev, filterId],
    );
  };

  const handleResetDetailFilters = () => {
    playPopSound();
    setSelectedFilters([]);
  };

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) {
        window.clearTimeout(copyResetTimerRef.current);
      }
    };
  }, []);

  const handleCopyAddress = async (place: DiscoveredPlace, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      playPopSound();
      setCopiedAddressId(place.id);
      if (copyResetTimerRef.current) {
        window.clearTimeout(copyResetTimerRef.current);
      }
      copyResetTimerRef.current = window.setTimeout(() => {
        setCopiedAddressId(null);
      }, 2000);
    } catch {
      // Ignore clipboard permission errors silently
    }
  };

  // Custom trail form handlers
  const openTrailForm = () => {
    setTrailName('');
    setTrailMemo('');
    setTrailRating(5);
    setFormError('');
    setDrawnRoute(null);
    setShowTrailForm(true);
  };

  const handleToggleMemoTag = (tag: string) => {
    const current = trailMemo.trim();
    if (!current) {
      setTrailMemo(tag);
      return;
    }
    const parts = current
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (parts.includes(tag)) {
      setTrailMemo(parts.filter((item) => item !== tag).join(', '));
    } else {
      setTrailMemo([...parts, tag].join(', '));
    }
  };

  const handleTrailSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = trailName.trim();
    const trimmedMemo = trailMemo.trim();

    if (!trimmedName) {
      setFormError('산책로 이름을 입력해주세요.');
      return;
    }

    const routeStart = drawnRoute?.path[0];
    onAddSpot({
      category: 'trail',
      name: trimmedName,
      detail:
        trimmedMemo ||
        (drawnRoute
          ? `${formatDistanceLabel(drawnRoute.distanceMeters)} · 나만의 산책 코스`
          : `별점 ${trailRating}점 · 나만의 추천 산책로`),
      memo: trimmedMemo,
      rating: trailRating,
      locationLabel: userGps.isLiveGps
        ? areaInfo?.fullLabel || areaInfo?.shortArea
        : undefined,
      lat: routeStart ? routeStart.lat : userGps.isLiveGps ? userGps.lat : undefined,
      lng: routeStart ? routeStart.lng : userGps.isLiveGps ? userGps.lng : undefined,
      ...(drawnRoute
        ? {
            geoPath: drawnRoute.path,
            isLoop: drawnRoute.isLoop,
            distanceKm: Math.round(drawnRoute.distanceMeters / 10) / 100,
          }
        : {}),
    });
    setDrawnRoute(null);

    setShowTrailForm(false);
    setTrailName('');
    setTrailMemo('');
    setTrailRating(5);
    setFormError('');
  };

  const activeCategoryMeta =
    CATEGORY_TABS.find((t) => t.id === activeCategory) ?? CATEGORY_TABS[0];

  return (
    <div className="space-y-5">
      {/* Top Sub-View Switcher: 주변 스팟 지도 vs 동네 산책 친구 vs 인사 목록 */}
      <div
        role="tablist"
        aria-label="산책지도 기능 선택"
        className="grid grid-cols-3 p-1.5 bg-[#EFE7DD]/75 rounded-2xl max-w-xl gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'map'}
          onClick={() => setSubTab('map')}
          className={`min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-sm font-bold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
            subTab === 'map'
              ? 'bg-white text-[#2D2622] shadow-sm'
              : 'text-[#6B6058] hover:text-[#2D2622]'
          }`}
        >
          <MapPin
            size={15}
            className={subTab === 'map' ? 'text-[#E87A54] shrink-0' : 'shrink-0'}
            aria-hidden="true"
          />
          <span>주변 스팟 지도</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'friends'}
          onClick={() => setSubTab('friends')}
          className={`min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-sm font-bold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
            subTab === 'friends'
              ? 'bg-white text-[#2D2622] shadow-sm'
              : 'text-[#6B6058] hover:text-[#2D2622]'
          }`}
        >
          <Users
            size={15}
            className={subTab === 'friends' ? 'text-[#356F4B] shrink-0' : 'shrink-0'}
            aria-hidden="true"
          />
          <span>동네 산책 친구</span>
          {myWalkPlans.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-[#EEF6F0] text-[#225536] text-[10px] font-bold tabular-nums">
              {myWalkPlans.length}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'greetings'}
          onClick={() => setSubTab('greetings')}
          className={`min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-sm font-bold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
            subTab === 'greetings'
              ? 'bg-white text-[#2D2622] shadow-sm'
              : 'text-[#6B6058] hover:text-[#2D2622]'
          }`}
        >
          <BellRing
            size={15}
            className={subTab === 'greetings' ? 'text-[#356F4B] shrink-0' : 'shrink-0'}
            aria-hidden="true"
          />
          <span>인사 목록</span>
          {unreadIncomingCount > 0 ? (
            <span className="px-1.5 py-0.5 rounded-md bg-[#E87A54] text-white text-[10px] font-bold tabular-nums">
              {unreadIncomingCount}
            </span>
          ) : incomingGreetings.length > 0 ? (
            <span className="px-1.5 py-0.5 rounded-md bg-[#EEF6F0] text-[#225536] text-[10px] font-bold tabular-nums">
              {incomingGreetings.length}
            </span>
          ) : null}
        </button>
      </div>

      {subTab === 'friends' && (
        <WalkFriendsSection
          dogs={dogs}
          dongName={areaInfo?.shortArea}
          myPlans={myWalkPlans}
          sentGreetings={sentGreetings}
          incomingGreetings={incomingGreetings}
          onAddPlan={(plan) => onAddWalkPlan?.(plan)}
          onDeletePlan={(id) => onDeleteWalkPlan?.(id)}
          onSendGreeting={(planId, msg) => onSendGreeting?.(planId, msg)}
          onCancelGreeting={(planId) => onCancelGreeting?.(planId)}
          onSimulateIncomingGreeting={(plan) => onSimulateIncomingGreeting?.(plan)}
          onGoToGreetingsTab={() => setSubTab('greetings')}
        />
      )}

      {subTab === 'greetings' && (
        <WalkGreetingsSection
          dongName={areaInfo?.shortArea}
          myPlans={myWalkPlans}
          sentGreetings={sentGreetings}
          incomingGreetings={incomingGreetings}
          focusGreetingSignal={focusGreetingSignal}
          onAcceptIncomingGreeting={(id) => onAcceptIncomingGreeting?.(id)}
          onDismissIncomingGreeting={(id) => onDismissIncomingGreeting?.(id)}
          onCancelSentGreeting={(planId) => onCancelGreeting?.(planId)}
          onSimulateIncomingGreeting={(plan) => onSimulateIncomingGreeting?.(plan)}
          onGoToFriendsTab={() => setSubTab('friends')}
        />
      )}

      <div className={subTab === 'map' ? 'space-y-5' : 'hidden'}>
        {/* Kakao Interactive Map Section */}
        <section
          aria-label="산책지도 카카오맵"
          className="bg-white rounded-3xl border border-[#EFE7DD] overflow-hidden shadow-xs"
        >
          {/* 1. Top Horizontal Category Filter Tabs */}
          <div className="p-3 sm:p-4 border-b border-[#EFE7DD] bg-[#FBF8F4]/80 space-y-2.5">
            <div
              role="tablist"
              aria-label="주변 장소 카테고리 필터"
              className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5"
            >
              {CATEGORY_TABS.map((tab) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      const allowed = CATEGORY_DETAIL_FILTERS[tab.id];
                      setActiveCategory(tab.id);
                      setSelectedFilters((prev) =>
                        prev.filter((id) => allowed.includes(id)),
                      );
                      void reportAnonymousWalkLog({
                        temperature: currentTempC,
                        duration: null,
                        selectedCategory: tab.id,
                      });
                    }}
                    className={`min-h-[42px] px-3 sm:px-4 py-2 rounded-2xl border text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-[#E87A54] border-[#E87A54] text-white shadow-sm'
                        : 'bg-white border-[#EFE7DD] text-[#4A4039] hover:border-[#E87A54]/60'
                    }`}
                  >
                    <span aria-hidden="true">{tab.emoji}</span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 1-2. Category-Specific Detailed Filter Chips (hidden for park/trail tab) */}
            {availableFilters.length > 0 && (
              <div
                role="group"
                aria-label="상세 조건 필터"
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white/75 backdrop-blur-sm border border-[#EAE0D4] text-[11px] font-bold text-[#6B6058] whitespace-nowrap shrink-0">
                  <SlidersHorizontal size={11} className="text-[#E87A54]" aria-hidden="true" />
                  <span>상세 조건</span>
                </span>

                {activeCategoryFilters.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetDetailFilters}
                    className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#2D2622] hover:bg-[#1F1A17] text-white text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 shadow-xs"
                  >
                    <RotateCcw size={11} aria-hidden="true" />
                    <span>초기화 ({activeCategoryFilters.length})</span>
                  </button>
                )}

                {availableFilters.map((filter) => {
                  const isSelected = selectedFilters.includes(filter.id);
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleToggleDetailFilter(filter.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-1 backdrop-blur-sm ${
                        isSelected
                          ? 'bg-[#356F4B] border-[#356F4B] text-white shadow-xs'
                          : 'bg-white/75 border-[#E6DCD0] text-[#4A4039] hover:border-[#356F4B]/60 hover:bg-white'
                      }`}
                    >
                      <span aria-hidden="true">{filter.emoji}</span>
                      <span>{filter.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-[#6B6058]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`inline-block w-2 h-2 rounded-full shrink-0 ${
                    userGps.isLiveGps ? 'bg-[#2563EB]' : 'bg-[#9E9086]'
                  }`}
                />
                <span className="truncate">
                  {gpsLoading
                    ? '현재 동네 이름을 확인하는 중...'
                    : userGps.isLiveGps
                      ? `현위치 · ${areaInfo?.fullLabel || areaInfo?.shortArea || '현재 내 동네'}`
                      : `위치 권한 미허용 · ${areaInfo?.shortArea || '태평로1가'} (기본 위치)`}
                </span>
              </div>

              <span className="font-semibold text-[#574D46] tabular-nums shrink-0">
                {placesLoading
                  ? `카카오맵 "${getSmartSearchDisplayKeyword(activeCategory, activeCategoryFilters)}" 검색 중...`
                  : activeCategoryFilters.length > 0
                    ? `"${getSmartSearchDisplayKeyword(activeCategory, activeCategoryFilters)}" · ${places.length}곳`
                    : `반경 3km · ${places.length}곳 (카카오맵)`}
              </span>
            </div>
          </div>

          {/* 2. Kakao Map Viewport */}
          <div className="relative w-full h-[500px] sm:h-[560px] bg-[#EFEAE2] overflow-hidden">
            <div ref={mapContainerRef} className="w-full h-full" />

            {/* Top Navigation Banner when In-App Route is Active */}
            <AnimatePresence>
              {activeRoute && (
                <motion.div
                  initial={{y: -24, opacity: 0}}
                  animate={{y: 0, opacity: 1}}
                  exit={{y: -24, opacity: 0}}
                  transition={{duration: 0.22, ease: 'easeOut'}}
                  role="status"
                  aria-live="polite"
                  className="absolute top-3 left-3 right-3 z-30 bg-white/96 backdrop-blur-md rounded-2xl border-2 border-[#10B981] shadow-xl p-3.5 sm:p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0">
                      <Footprints size={20} aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-[#10B981] text-white text-[10px] font-bold">
                          {activeRoute.route.isFallback ? '직선 산책 안내' : '산책 경로 안내'}
                        </span>
                        <span className="text-[11px] font-semibold text-[#047857] truncate">
                          {activeRoute.route.isFallback
                            ? '내 위치 → 목적지 (직선거리 · 분속 65m 기준)'
                            : '내 위치 → 목적지'}
                        </span>
                      </div>
                      <p className="text-sm sm:text-base font-bold text-[#2D2622] truncate mt-0.5">
                        {activeRoute.destination.name}
                      </p>
                      <div className="flex items-center gap-3 mt-1 text-xs font-bold tabular-nums">
                        <span className="inline-flex items-center gap-1 text-[#047857]">
                          <Route size={13} aria-hidden="true" />
                          <span>총 거리 {activeRoute.route.distanceLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#065F46]">
                          <Clock size={13} aria-hidden="true" />
                          <span>{activeRoute.route.durationLabel}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playPopSound();
                      handleExitNavigation();
                    }}
                    aria-label="경로 종료"
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-[#2D2622] hover:bg-[#1F1A17] text-white text-xs font-bold transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>경로 종료</span>
                    <X size={15} aria-hidden="true" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Top Floating Status / Re-search Pill (hidden during active navigation) */}
            {!activeRoute && (
              <div className="absolute top-3 left-14 right-3 flex items-center justify-end gap-2 pointer-events-none z-20">
                {mapMovedFar && !placesLoading && !sdkError && (
                  <button
                    type="button"
                    onClick={handleSearchCurrentMapCenter}
                    className="pointer-events-auto min-h-[38px] px-3.5 py-1.5 rounded-full bg-white/95 backdrop-blur-sm border border-[#E87A54] text-xs font-bold text-[#C85A32] shadow-md hover:bg-[#FFF5EE] transition-colors flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RefreshCw size={13} aria-hidden="true" />
                    <span>현 지도에서 {activeCategoryMeta.label} 재검색</span>
                  </button>
                )}

                {placesLoading && (
                  <div className="px-3.5 py-1.5 rounded-full bg-white/95 backdrop-blur-sm border border-[#EFE7DD] text-xs font-semibold text-[#2D2622] shadow-md flex items-center gap-1.5">
                    <Loader2 size={13} className="animate-spin text-[#E87A54]" aria-hidden="true" />
                    <span>반경 3km 검색 중...</span>
                  </div>
                )}
              </div>
            )}

            {/* SDK Load Error Overlay */}
            {sdkError && (
              <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-[#FBF8F4]/90">
                <div className="max-w-sm rounded-2xl bg-white border border-[#F0BEA2] shadow-md p-5 text-center space-y-2">
                  <p className="text-sm font-bold text-[#2D2622]">
                    카카오맵을 불러오지 못했어요
                  </p>
                  <p className="text-xs text-[#6B6058] leading-relaxed">{sdkError}</p>
                </div>
              </div>
            )}

            {/* Empty / Search Error Notice Overlay */}
            {!activeRoute &&
              !sdkError &&
              !placesLoading &&
              (placesError || places.length === 0) && (
                <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-2rem)] max-w-sm pointer-events-none">
                  <div className="pointer-events-auto rounded-2xl bg-white/95 backdrop-blur-sm border border-[#EFE7DD] shadow-md px-4 py-3 text-center space-y-2">
                    <p className="text-xs font-semibold text-[#2D2622]">
                      {placesError ||
                        `현재 지도 반경 3km 내 '${KAKAO_CATEGORY_KEYWORDS[activeCategory]}' 검색 결과가 없어요.`}
                    </p>
                    <button
                      type="button"
                      onClick={handleSearchCurrentMapCenter}
                      className="px-3 py-1.5 rounded-xl bg-[#FFF3EB] text-[#C85A32] text-xs font-bold hover:bg-[#FFE5D4] transition-colors inline-flex items-center gap-1"
                    >
                      <RefreshCw size={12} aria-hidden="true" />
                      <span>다시 검색</span>
                    </button>
                  </div>
                </div>
              )}

            {/* Bottom-Right [내 위치로 돌아가기] Floating Button */}
            {!sdkError && (
              <button
                type="button"
                onClick={() => void handleReturnToMyLocation()}
                disabled={gpsLoading}
                aria-label="내 위치로 돌아가기"
                className={`absolute right-3 z-20 min-h-[42px] px-3.5 py-2 rounded-2xl bg-white/95 backdrop-blur-sm border border-[#DCE6F5] hover:border-[#2563EB] text-xs font-bold text-[#1D4ED8] shadow-lg transition-all flex items-center gap-1.5 whitespace-nowrap disabled:opacity-70 ${
                  selectedPlace && !activeRoute
                    ? 'bottom-[332px] sm:bottom-[312px]'
                    : 'bottom-4'
                }`}
              >
                <Crosshair
                  size={15}
                  className={gpsLoading ? 'animate-spin' : ''}
                  aria-hidden="true"
                />
                <span>내 위치로 돌아가기</span>
              </button>
            )}

            {/* 3. Kakao Map Style Bottom Sheet Detail Card on Pin Click */}
            <AnimatePresence>
              {selectedPlace && !activeRoute && (
                <motion.div
                  key={selectedPlace.id}
                  initial={{y: '100%', opacity: 0.4}}
                  animate={{y: 0, opacity: 1}}
                  exit={{y: '100%', opacity: 0}}
                  transition={{type: 'spring', stiffness: 360, damping: 32}}
                  data-expand-origin
                  className="absolute inset-x-0 bottom-0 z-30 bg-white rounded-t-3xl border-t border-[#EFE7DD] shadow-[0_-10px_30px_-8px_rgba(45,38,34,0.2)] px-4 pt-2.5 pb-4 sm:px-5 sm:pb-5"
                >
                  {/* Bottom sheet drag handle indicator */}
                  <div
                    aria-hidden="true"
                    className="w-10 h-1 rounded-full bg-[#E3D8CA] mx-auto mb-2.5"
                  />

                  {/* Pastel Pet-Friendly Condition Badges at Top of Store Card */}
                  {selectedPlace.conditionBadges.length > 0 && (
                    <div
                      aria-label="매장 동반 조건 배지"
                      className="flex flex-wrap items-center gap-1.5 mb-2.5"
                    >
                      {selectedPlace.conditionBadges.map((badge) => (
                        <span
                          key={badge.id}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold whitespace-nowrap ${CONDITION_BADGE_TONES[badge.tone]}`}
                        >
                          <span aria-hidden="true">{badge.emoji}</span>
                          <span>{badge.label}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      {/* 장소 이름 영역을 누르면 상세 카드가 펼쳐져요 */}
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label={`${selectedPlace.name} 핵심 특징 자세히 보기`}
                        onClick={() => setDetailPlace(selectedPlace)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setDetailPlace(selectedPlace);
                          }
                        }}
                        className="space-y-1.5 cursor-pointer"
                      >
                      {/* Title + Subcategory Badge + Distance */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-base sm:text-lg font-bold text-[#2D2622] truncate max-w-full">
                          {selectedPlace.name}
                        </h3>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFF3EB] border border-[#F5D6C3] text-[#C85A32] text-[11px] font-bold shrink-0">
                          <span aria-hidden="true">
                            {CATEGORY_TABS.find((t) => t.id === selectedPlace.category)?.emoji}
                          </span>
                          <span>{selectedPlace.categoryLabel}</span>
                        </span>
                        <span className="text-xs font-bold text-[#2563EB] tabular-nums shrink-0">
                          {selectedPlace.distanceLabel}
                        </span>
                      </div>

                      {selectedPlace.featureTags.length > 0 && (
                        <p className="text-[11px] font-semibold text-[#356F4B] truncate">
                          {selectedPlace.featureTags.join(' ')}
                        </p>
                      )}
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#C85A32]">
                        핵심 특징 자세히 보기
                        <ChevronRight size={13} aria-hidden="true" />
                      </span>
                      </div>

                      {/* Address + Copy Icon Button */}
                      {(() => {
                        const displayAddress =
                          selectedPlace.roadAddress ||
                          selectedPlace.address ||
                          '주소 정보 없음';
                        const hasRealAddress = Boolean(
                          selectedPlace.roadAddress || selectedPlace.address,
                        );
                        const isCopied = copiedAddressId === selectedPlace.id;

                        return (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <MapPin
                              size={13}
                              className="text-[#E87A54] shrink-0"
                              aria-hidden="true"
                            />
                            <span className="text-xs text-[#574D46] truncate">
                              {displayAddress}
                            </span>
                            {hasRealAddress && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyAddress(selectedPlace, displayAddress)
                                }
                                aria-label="주소 복사"
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                                  isCopied
                                    ? 'bg-[#EEF6F0] border-[#BBDAC5] text-[#225536]'
                                    : 'bg-[#FBF8F4] border-[#E5D9CB] text-[#6B6058] hover:border-[#E87A54] hover:text-[#2D2622]'
                                }`}
                              >
                                {isCopied ? (
                                  <>
                                    <Check size={11} aria-hidden="true" />
                                    <span>복사됨</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy size={11} aria-hidden="true" />
                                    <span>주소 복사</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })()}

                      {/* Phone Link */}
                      <div className="text-xs text-[#6B6058] flex items-center gap-1.5 tabular-nums">
                        <Phone size={12} className="text-[#356F4B] shrink-0" aria-hidden="true" />
                        {selectedPlace.phone ? (
                          <a
                            href={`tel:${selectedPlace.phone}`}
                            className="font-semibold text-[#225536] hover:underline"
                          >
                            {selectedPlace.phone}
                          </a>
                        ) : (
                          <span>전화번호 정보 없음</span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        abortOngoingRouteRequest();
                        clearRoutePolylineOverlays();
                        setSelectedPlace(null);
                        setRouteError('');
                      }}
                      aria-label="상세 카드 닫기"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#8E8279] hover:bg-[#FBF8F4] shrink-0"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {/* Friendly Pet Etiquette Mini Banner */}
                  <div className="mt-2.5 rounded-xl bg-[#FFF8EE] border border-[#F3DFC1] px-3 py-2 flex items-center gap-2 text-[11px] font-medium text-[#8B5322]">
                    <PawPrint size={14} className="text-[#D97706] shrink-0" aria-hidden="true" />
                    <span className="leading-snug">
                      방문 전 펫티켓(리드줄·매너벨트) 및 동반 규정을 매장에 확인해 주세요!
                    </span>
                  </div>

                  {routeError && (
                    <p
                      role="alert"
                      className="mt-2 text-[11px] font-semibold text-[#C04224] bg-[#FFF2EE] border border-[#F5C5B8] rounded-xl px-3 py-1.5"
                    >
                      {routeError}
                    </p>
                  )}

                  {/* 3-Action Button Set */}
                  <div className="mt-3 grid grid-cols-12 gap-2">
                    {selectedPlace.phone ? (
                      <a
                        href={`tel:${selectedPlace.phone}`}
                        className="col-span-3 min-h-[44px] px-2 py-2 rounded-xl bg-[#EEF6F0] hover:bg-[#DFEFE4] border border-[#BBDAC5] text-[#225536] text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <Phone size={13} aria-hidden="true" />
                        <span>전화하기</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="col-span-3 min-h-[44px] px-2 py-2 rounded-xl bg-[#F5EFE8] border border-[#E5D9CB] text-[#A89C93] text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-not-allowed"
                      >
                        <Phone size={13} aria-hidden="true" />
                        <span>전화하기</span>
                      </button>
                    )}

                    <a
                      href={selectedPlace.placeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="col-span-4 min-h-[44px] px-2 py-2 rounded-xl bg-[#FFF3EB] hover:bg-[#FFE6D6] border border-[#F2D2BC] text-[#A44A24] text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <ExternalLink size={13} aria-hidden="true" />
                      <span>매장 상세/리뷰</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => void handleStartInAppNavigation(selectedPlace)}
                      className="col-span-5 min-h-[44px] px-2.5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap shadow-xs"
                    >
                      {isRouting ? (
                        <>
                          <Loader2 size={14} className="animate-spin shrink-0" aria-hidden="true" />
                          <span>경로 탐색 중...</span>
                        </>
                      ) : (
                        <>
                          <PawPrint size={14} className="shrink-0" aria-hidden="true" />
                          <span>여기로 산책 경로 안내</span>
                        </>
                      )}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <PlaceDetailModal
              place={detailPlace}
              isRouting={isRouting}
              onClose={() => setDetailPlace(null)}
              onStartNavigation={(place) => void handleStartInAppNavigation(place)}
            />
          </div>
        </section>

        {/* Bottom Section: 나만의 산책로 기록 (로컬 저장) */}
        <section
          aria-labelledby="custom-trails-heading"
          className="bg-white rounded-3xl border border-[#EFE7DD] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="custom-trails-heading"
                  className="text-base sm:text-lg font-bold text-[#2D2622] tracking-tight"
                >
                  나만의 산책로 기록
                </h2>
                {customTrails.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#FFF3EB] border border-[#F5D6C3] text-xs font-bold text-[#C85A32] tabular-nums">
                    {customTrails.length}곳
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6B6058] mt-0.5">
                직접 걸어본 좋은 코스와 메모, 별점을 저장해 두세요
              </p>
              {guideSavedNotice && (
                <p role="status" className="text-xs font-bold text-[#356F4B] mt-1">
                  {guideSavedNotice}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={showTrailForm ? () => setShowTrailForm(false) : openTrailForm}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E87A54] hover:bg-[#D96943] text-white text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {showTrailForm ? (
                <>
                  <X size={15} aria-hidden="true" />
                  <span>등록 닫기</span>
                </>
              ) : (
                <>
                  <Plus size={15} aria-hidden="true" />
                  <span>산책로 등록하기</span>
                </>
              )}
            </button>
          </div>

          {showTrailForm && (
            <form
              onSubmit={handleTrailSubmit}
              className="rounded-2xl bg-[#FFFDF9] border border-[#F0CFAF] p-4 sm:p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="custom-trail-name"
                    className="block text-xs font-semibold text-[#574D46] mb-1.5"
                  >
                    산책로 이름 <span className="text-[#C04224]">*</span>
                  </label>
                  <input
                    id="custom-trail-name"
                    type="text"
                    placeholder="예: 양재천 메타세쿼이아 길"
                    value={trailName}
                    onChange={(e) => {
                      setTrailName(e.target.value);
                      if (formError) setFormError('');
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#574D46] mb-1.5">
                    별점 (1~5점)
                  </span>
                  <div className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white border border-[#E5D9CB] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1" role="radiogroup" aria-label="별점 선택">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= trailRating;
                        return (
                          <button
                            key={star}
                            type="button"
                            role="radio"
                            aria-checked={trailRating === star}
                            aria-label={`${star}점`}
                            onClick={() => setTrailRating(star)}
                            className="p-1 rounded-lg hover:bg-[#FFF6EB] transition-colors"
                          >
                            <Star
                              size={20}
                              className={
                                active ? 'text-[#F59E0B] fill-[#FBBF24]' : 'text-[#DDD2C6]'
                              }
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-xs font-bold text-[#A45B37] tabular-nums">
                      {trailRating}점 / 5점
                    </span>
                  </div>
                </div>
              </div>

              {/* 지도에서 산책 경로 직접 그리기 */}
              <div>
                <span className="block text-xs font-semibold text-[#574D46] mb-1.5">
                  산책 경로 <span className="font-normal text-[#8E8279]">(선택)</span>
                </span>
                {drawnRoute ? (
                  <div className="rounded-xl bg-[#EEF6F0] border border-[#BBDAC5] px-3.5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#225536]">
                        {formatDistanceLabel(drawnRoute.distanceMeters)} · 약{' '}
                        {formatWalkingDurationLabel(
                          Math.max(1, Math.round(drawnRoute.distanceMeters / 65)),
                        )}
                      </p>
                      <p className="text-[11px] text-[#4F7A5E] mt-0.5">
                        {drawnRoute.isLoop ? '한 바퀴 도는 코스' : '편도 코스'} · 지도에 그렸어요
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRouteDraw(true)}
                      className="min-h-[38px] px-3 rounded-xl bg-white border border-[#BBDAC5] text-xs font-bold text-[#225536] shrink-0"
                    >
                      다시 그리기
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowRouteDraw(true)}
                    className="w-full min-h-[48px] rounded-xl border border-dashed border-[#E8A98C] bg-white text-sm font-bold text-[#C85A32] inline-flex items-center justify-center gap-1.5"
                  >
                    <Route size={16} aria-hidden="true" />
                    지도에서 경로 그리기
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="custom-trail-memo"
                  className="block text-xs font-semibold text-[#574D46] mb-1.5"
                >
                  메모
                </label>
                <textarea
                  id="custom-trail-memo"
                  rows={2}
                  placeholder="예: 대형견 가능, 그늘 많음, 배변봉투함 있음"
                  value={trailMemo}
                  onChange={(e) => setTrailMemo(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54] resize-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_MEMO_TAGS.map((tag) => {
                    const selected = trailMemo
                      .split(',')
                      .map((s) => s.trim())
                      .includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleToggleMemoTag(tag)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                          selected
                            ? 'bg-[#FFF0E5] border-[#E87A54] text-[#C85A32]'
                            : 'bg-white border-[#EFE7DD] text-[#6B6058] hover:border-[#DFD2C3]'
                        }`}
                      >
                        + {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-xs font-semibold text-[#C04224]">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTrailForm(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-xs sm:text-sm font-medium text-[#574D46]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  data-sound="none"
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E87A54] hover:bg-[#D96943] text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  저장하기
                </button>
              </div>
            </form>
          )}

          {customTrails.length === 0 ? (
            !showTrailForm && (
              <div className="rounded-2xl border border-dashed border-[#E2D6C8] bg-[#FFFBF7] px-5 py-8 text-center space-y-3.5">
                <p className="text-sm font-medium text-[#574D46]">
                  아직 등록된 산책로가 없어요! 나만의 코스를 직접 등록해보세요.
                </p>
                <button
                  type="button"
                  onClick={openTrailForm}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E87A54] hover:bg-[#D96943] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>산책로 등록하기</span>
                </button>
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {customTrails.map((trail) => {
                const rating = Math.min(5, Math.max(1, trail.rating ?? 5));
                const savedDate = formatSavedDate(trail.createdAt);
                const memoText = trail.memo || trail.detail;

                return (
                  <article
                    key={trail.id}
                    className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-xl bg-[#EEF6F0] border border-[#CEE4D5] flex items-center justify-center text-[#356F4B] shrink-0">
                          <Route size={18} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm sm:text-base font-bold text-[#2D2622] truncate">
                            {trail.name}
                          </h3>
                          <div
                            className="flex items-center gap-1 mt-1"
                            aria-label={`별점 ${rating}점`}
                          >
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                size={14}
                                className={
                                  star <= rating
                                    ? 'text-[#F59E0B] fill-[#FBBF24]'
                                    : 'text-[#E0D5C8]'
                                }
                                aria-hidden="true"
                              />
                            ))}
                            <span className="ml-1 text-xs font-bold text-[#A45B37] tabular-nums">
                              {rating}.0
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteSpot(trail.id)}
                        aria-label={`${trail.name} 삭제`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#9E9086] hover:text-[#C04224] hover:bg-white transition-colors shrink-0"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>

                    {trail.geoPath && trail.geoPath.length >= 2 && (
                      <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setViewingTrail(trail)}
                        className="w-full min-h-[42px] rounded-xl bg-white border border-[#E5D9CB] px-3 text-xs font-bold text-[#2D2622] inline-flex items-center justify-between gap-2"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Route size={14} className="text-[#E87A54]" aria-hidden="true" />
                          {typeof trail.distanceKm === 'number'
                            ? formatDistanceLabel(trail.distanceKm * 1000)
                            : '내가 그린 코스'}
                          {trail.isLoop ? ' · 한 바퀴 코스' : ''}
                        </span>
                        <span className="text-[#C85A32] inline-flex items-center gap-0.5">
                          지도에서 보기
                          <ChevronRight size={13} aria-hidden="true" />
                        </span>
                      </button>
                      <button
                        type="button"
                        data-haptic="15"
                        onClick={() => setGuidingTrail(trail)}
                        className="w-full min-h-[44px] rounded-xl bg-[#E87A54] hover:bg-[#D96943] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Footprints size={16} aria-hidden="true" />
                        이 코스로 산책 시작
                      </button>
                      </div>
                    )}

                    {memoText && (
                      <p className="text-xs sm:text-sm text-[#4A4039] bg-white rounded-xl border border-[#EFE7DD] px-3 py-2 leading-relaxed">
                        {memoText}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#8E8279]">
                      <span className="inline-flex items-center gap-1 truncate">
                        {trail.locationLabel && (
                          <>
                            <MapPin size={12} className="text-[#356F4B]" aria-hidden="true" />
                            <span>{trail.locationLabel}</span>
                          </>
                        )}
                      </span>
                      {savedDate && <span className="tabular-nums">{savedDate}</span>}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <RouteDrawModal
            open={showRouteDraw}
            center={drawnRoute?.path[0] ?? {lat: userGps.lat, lng: userGps.lng}}
            initialPath={drawnRoute?.path}
            onClose={() => setShowRouteDraw(false)}
            onComplete={(route) => setDrawnRoute(route)}
          />
          <RouteDrawModal
            open={Boolean(viewingTrail)}
            readOnly
            title={viewingTrail?.name}
            center={viewingTrail?.geoPath?.[0] ?? {lat: userGps.lat, lng: userGps.lng}}
            initialPath={viewingTrail?.geoPath}
            onClose={() => setViewingTrail(null)}
            onStartGuide={() => {
              const t = viewingTrail;
              setViewingTrail(null);
              if (t) window.setTimeout(() => setGuidingTrail(t), 320);
            }}
          />
          <TrailGuideModal
            trail={guidingTrail}
            dogs={dogs}
            defaultDogId={activeDog?.id ?? null}
            onClose={() => setGuidingTrail(null)}
            onSave={(payload) => {
              onAddLog?.(payload);
              setGuidingTrail(null);
              setGuideSavedNotice(
                `'${payload.routeName}' 산책을 기록에 저장했어요 · ${payload.durationMinutes}분`,
              );
              window.setTimeout(() => setGuideSavedNotice(''), 6000);
            }}
          />
        </section>
      </div>
    </div>
  );
}
