import {
  Crosshair,
  Flame,
  Footprints,
  Loader2,
  MapPin,
  Pause,
  Play,
  Route,
  Timer,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {DogProfile, GpsCoord, RoutePoint} from '../types';
import {
  DiscoveredPlace,
  KakaoCustomOverlayInstance,
  KakaoMapInstance,
  KakaoMapsNamespace,
  KakaoMarkerInstance,
  KakaoPolylineInstance,
  SpotCategory,
  WalkingRouteResult,
  fetchWalkingRoute,
  formatDistanceLabel,
  haversineMeters,
  loadKakaoMapsSdk,
  searchKakaoPlacesByCategory,
} from '../utils/petPlacesService';
import {normalizeGpsPathToRoutePoints} from '../utils/routePath';
import {useBackHandler} from '../utils/backHistory';
import {
  buildDogCharacterSvgString,
  getDefaultCharacterForBreed,
} from '../utils/dogCharacter';
import {playPopSound} from '../utils/soundEffects';
import {getTodayDateString} from '../utils/storage';
import {
  SEOUL_CITY_HALL_COORDS,
  getBrowserGpsCoords,
  reverseGeocodeArea,
} from '../utils/weatherService';
import {DogAvatar} from './DogAvatar';
import {animatePolylineDraw, routeHeadDotHtml} from '../utils/routeAnimation';

export interface LiveWalkSavePayload {
  date: string;
  walkTime: string;
  durationMinutes: number;
  dogIds: string[];
  routeName: string;
  routeDistanceKm: number;
  routePath: RoutePoint[];
  pathCoords: GpsCoord[];
  caloriesBurned: number;
  memo: string;
}

interface LiveWalkTrackerModalProps {
  isOpen: boolean;
  dogs: DogProfile[];
  initialDestinationPlace?: DiscoveredPlace | null;
  initialStartCoord?: {lat: number; lng: number; isLiveGps: boolean} | null;
  initialSelectedDogId?: string | null;
  onClose: () => void;
  onSaveWalk: (payload: LiveWalkSavePayload) => void;
}

interface FilterChipOption {
  id: SpotCategory;
  emoji: string;
  label: string;
  pinBg: string;
  pinBorder: string;
}

const FILTER_CHIPS: FilterChipOption[] = [
  {id: 'cafe', emoji: '☕', label: '카페', pinBg: '#FFF3EB', pinBorder: '#E87A54'},
  {id: 'restaurant', emoji: '🍽️', label: '식당', pinBg: '#FFF7E5', pinBorder: '#D99B26'},
  {id: 'vet', emoji: '🏥', label: '병원', pinBg: '#EEF5FD', pinBorder: '#2563EB'},
  {id: 'park', emoji: '🌳', label: '공원', pinBg: '#ECF7EE', pinBorder: '#356F4B'},
];

function formatElapsedClock(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function createLiveUserMarkerHtml(
  isLiveGps: boolean,
  dog?: DogProfile | null,
): string {
  const accentColor = isLiveGps ? '#EA580C' : '#2563EB';
  const ringColor = isLiveGps
    ? 'rgba(234, 88, 12, 0.28)'
    : 'rgba(37, 99, 235, 0.25)';

  if (dog) {
    const usePhoto = dog.avatarMode === 'photo' && Boolean(dog.photoUrl);
    const avatarInner = usePhoto
      ? `<img src="${escapeHtmlText(dog.photoUrl!)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;" />`
      : buildDogCharacterSvgString(
          dog.character ?? getDefaultCharacterForBreed(dog.breed, dog.size),
          36,
          'live_walk_user_dog',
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
      <span class="pawwalk-gps-ring-anim" style="position:absolute;width:38px;height:38px;border-radius:9999px;background:${ringColor};"></span>
      <span style="position:relative;width:26px;height:26px;border-radius:9999px;background:${accentColor};border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;font-size:13px;line-height:1;">🐾</span>
    </div>
  `;
}

function createStartPinHtml(): string {
  return `
    <div style="padding:3px 8px;border-radius:9999px;background:#356F4B;color:#FFFFFF;font-size:10px;font-weight:700;border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.22);white-space:nowrap;">
      출발
    </div>
  `;
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createDetourBadgeHtml(placeName: string): string {
  return `
    <div style="padding:4px 10px;border-radius:9999px;background:#065F46;color:#FFFFFF;font-size:11px;font-weight:700;box-shadow:0 4px 12px rgba(6,95,70,0.35);border:2px solid #FFFFFF;white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis;">
      🏁 ${escapeHtmlText(placeName)}
    </div>
  `;
}

function createSpotPinImage(
  kakaoMaps: KakaoMapsNamespace,
  category: SpotCategory,
  isSelected: boolean,
): unknown {
  const meta = FILTER_CHIPS.find((c) => c.id === category) ?? FILTER_CHIPS[0];
  const bg = isSelected ? '#E87A54' : meta.pinBg;
  const stroke = isSelected ? '#FFFFFF' : meta.pinBorder;
  const width = isSelected ? 40 : 34;
  const height = isSelected ? 46 : 40;
  const cx = width / 2;
  const r = isSelected ? 16 : 14;
  const cy = r + 3;
  const fontSize = isSelected ? 16 : 14;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <polygon points="${cx - 6},${cy + r - 2} ${cx + 6},${cy + r - 2} ${cx},${height - 1}" fill="${stroke}" />
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${bg}" stroke="${stroke}" stroke-width="2.5" />
      <text x="${cx}" y="${cy + fontSize * 0.35}" text-anchor="middle" font-size="${fontSize}">${meta.emoji}</text>
    </svg>
  `.trim();

  const src = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  return new kakaoMaps.MarkerImage(src, new kakaoMaps.Size(width, height), {
    offset: new kakaoMaps.Point(cx, height - 1),
  });
}

/* ------------------------------------------------------------------
 * 진행 중인 산책 자동 저장 (앱이 꺼지거나 새로고침돼도 이어서 기록)
 * ------------------------------------------------------------------ */
const LIVE_WALK_DRAFT_KEY = 'mypaw_live_walk_draft_v1';
const DRAFT_MAX_AGE_MS = 12 * 60 * 60 * 1000;

interface LiveWalkDraft {
  startedAtMs: number;
  pausedAccumMs: number;
  pauseStartedAtMs: number | null;
  walkStartTime: string;
  pathCoords: GpsCoord[];
  distanceMeters: number;
  selectedDogIds: string[];
  areaLabel: string;
  savedAtMs: number;
}

function readLiveWalkDraft(): LiveWalkDraft | null {
  try {
    const raw = localStorage.getItem(LIVE_WALK_DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as LiveWalkDraft;
    if (!d || typeof d.startedAtMs !== 'number' || Date.now() - d.savedAtMs > DRAFT_MAX_AGE_MS) {
      localStorage.removeItem(LIVE_WALK_DRAFT_KEY);
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

function writeLiveWalkDraft(d: LiveWalkDraft) {
  try {
    localStorage.setItem(LIVE_WALK_DRAFT_KEY, JSON.stringify(d));
  } catch {
    // 저장 공간이 막힌 환경
  }
}

export function clearLiveWalkDraft() {
  try {
    localStorage.removeItem(LIVE_WALK_DRAFT_KEY);
  } catch {
    // 무시
  }
}

/** 앱이 꺼지기 전에 진행 중이던 산책이 있는지 */
export function hasLiveWalkDraft(): boolean {
  return readLiveWalkDraft() !== null;
}

function walkDraftSummary(d: LiveWalkDraft): string {
  const mins = Math.max(1, Math.round(draftElapsedSeconds(d) / 60));
  return `${d.walkStartTime} 시작 · ${mins}분 · ${formatDistanceLabel(d.distanceMeters)}`;
}

function draftElapsedSeconds(d: Pick<LiveWalkDraft, 'startedAtMs' | 'pausedAccumMs' | 'pauseStartedAtMs'>, now = Date.now()): number {
  const pausedNow = d.pauseStartedAtMs !== null ? now - d.pauseStartedAtMs : 0;
  return Math.max(0, Math.floor((now - d.startedAtMs - d.pausedAccumMs - pausedNow) / 1000));
}

export function LiveWalkTrackerModal({
  isOpen,
  dogs,
  initialDestinationPlace = null,
  initialStartCoord = null,
  initialSelectedDogId = null,
  onClose,
  onSaveWalk,
}: LiveWalkTrackerModalProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [currentCoord, setCurrentCoord] = useState<GpsCoord>({
    lat: SEOUL_CITY_HALL_COORDS.lat,
    lng: SEOUL_CITY_HALL_COORDS.lng,
  });
  const [isLiveGps, setIsLiveGps] = useState(false);
  const [gpsStatusNotice, setGpsStatusNotice] = useState('');
  const [areaLabel, setAreaLabel] = useState('');
  const [sdkError, setSdkError] = useState('');
  const [followUser, setFollowUser] = useState(true);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [selectedDogIds, setSelectedDogIds] = useState<string[]>([]);

  // Nearby category filter & detour navigation state
  const [activeCategory, setActiveCategory] = useState<SpotCategory | null>(null);
  const [places, setPlaces] = useState<DiscoveredPlace[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<DiscoveredPlace | null>(null);
  const [pinnedDestinationPlace, setPinnedDestinationPlace] =
    useState<DiscoveredPlace | null>(null);
  const [detourRoute, setDetourRoute] = useState<{
    place: DiscoveredPlace;
    route: WalkingRouteResult;
  } | null>(null);
  const [isRouting, setIsRouting] = useState(false);
  const [routeError, setRouteError] = useState('');

  // Refs for real-time callbacks & Kakao map instances
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const kakaoMapsRef = useRef<KakaoMapsNamespace | null>(null);
  const mapInstanceRef = useRef<KakaoMapInstance | null>(null);
  const userOverlayRef = useRef<KakaoCustomOverlayInstance | null>(null);
  const startOverlayRef = useRef<KakaoCustomOverlayInstance | null>(null);
  const walkCasingPolylineRef = useRef<KakaoPolylineInstance | null>(null);
  const walkPolylineRef = useRef<KakaoPolylineInstance | null>(null);
  const spotMarkersRef = useRef<KakaoMarkerInstance[]>([]);
  const detourCasingPolylineRef = useRef<KakaoPolylineInstance | null>(null);
  const detourPolylineRef = useRef<KakaoPolylineInstance | null>(null);
  const stopDetourAnimRef = useRef<(() => void) | null>(null);
  const detourBadgeOverlayRef = useRef<KakaoCustomOverlayInstance | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const routeAbortRef = useRef<AbortController | null>(null);
  const routeReqSeqRef = useRef(0);
  const searchReqSeqRef = useRef(0);
  const walkStartTimeRef = useRef(getCurrentTimeHHMM());
  const isPausedRef = useRef(false);
  const followUserRef = useRef(true);
  const currentCoordRef = useRef<GpsCoord>(currentCoord);
  const pathCoordsRef = useRef<GpsCoord[]>([]);
  const distanceMetersRef = useRef(0);
  const elapsedSecondsRef = useRef(0);
  const hasLiveGpsRef = useRef(false);
  const liveAreaFetchedRef = useRef(false);
  const initialDestinationRef = useRef<DiscoveredPlace | null>(initialDestinationPlace);
  const initialStartCoordRef = useRef(initialStartCoord);
  const pinnedDestinationRef = useRef<DiscoveredPlace | null>(pinnedDestinationPlace);
  const detourRouteRef = useRef(detourRoute);
  const detourBoundsRef = useRef<ReturnType<KakaoMapsNamespace['LatLngBounds']['prototype']['constructor']> | null>(null);
  const autoRouteFromLiveGpsDoneRef = useRef(false);
  // 시간은 '시작 시각부터 지금까지'로 계산해요 (화면이 꺼졌다 켜져도 정확하게)
  const startedAtMsRef = useRef(Date.now());
  const pausedAccumMsRef = useRef(0);
  const pauseStartedAtRef = useRef<number | null>(null);
  const lastFixAtRef = useRef(0);
  const areaLabelRef = useRef('');
  const selectedDogIdsRef = useRef<string[]>([]);
  const wakeLockRef = useRef<{release: () => Promise<void>} | null>(null);
  const [resumeOffer, setResumeOffer] = useState<LiveWalkDraft | null>(null);

  const primaryWalkDog =
    dogs.find((d) => selectedDogIds.includes(d.id)) ??
    dogs.find((d) => d.id === initialSelectedDogId) ??
    dogs[0] ??
    null;
  const primaryWalkDogRef = useRef<DogProfile | null>(primaryWalkDog);

  isPausedRef.current = isPaused;
  followUserRef.current = followUser;
  currentCoordRef.current = currentCoord;
  primaryWalkDogRef.current = primaryWalkDog;
  initialDestinationRef.current = initialDestinationPlace;
  initialStartCoordRef.current = initialStartCoord;
  pinnedDestinationRef.current = pinnedDestinationPlace;
  detourRouteRef.current = detourRoute;
  areaLabelRef.current = areaLabel;
  elapsedSecondsRef.current = elapsedSeconds;
  selectedDogIdsRef.current = selectedDogIds;

  // Estimated calories burned (dog-walking average ~3.6 kcal/min + ~56 kcal/km)
  const caloriesBurned = Math.max(
    0,
    Math.round((distanceMeters / 1000) * 56 + (elapsedSeconds / 60) * 3.6),
  );

  const abortDetourRequest = useCallback(() => {
    routeAbortRef.current?.abort();
    routeAbortRef.current = null;
    routeReqSeqRef.current += 1;
    setIsRouting(false);
  }, []);

  const clearDetourOverlays = useCallback(() => {
    stopDetourAnimRef.current?.();
    stopDetourAnimRef.current = null;
    detourCasingPolylineRef.current?.setMap(null);
    detourPolylineRef.current?.setMap(null);
    detourBadgeOverlayRef.current?.setMap(null);
    detourCasingPolylineRef.current = null;
    detourPolylineRef.current = null;
    detourBadgeOverlayRef.current = null;
  }, []);

  // Android hardware Back handlers (LIFO: confirm dialog -> mini card -> detour -> live walk screen)
  // 뒤로가기: 산책 중이면 바로 닫지 않고 '그만할까요?' 확인창을 띄워요
  useBackHandler(
    isOpen && !confirmCancel,
    () => {
      if (elapsedSecondsRef.current >= 8 || distanceMetersRef.current >= 15) {
        setConfirmCancel(true);
        return;
      }
      clearLiveWalkDraft();
      onClose();
    },
    'live-walk',
  );
  useBackHandler(
    isOpen && Boolean(detourRoute),
    () => {
      abortDetourRequest();
      clearDetourOverlays();
      setDetourRoute(null);
      setRouteError('');
    },
    'live-walk-detour',
  );
  useBackHandler(
    isOpen && Boolean(selectedPlace),
    () => {
      abortDetourRequest();
      setSelectedPlace(null);
      setRouteError('');
    },
    'live-walk-place',
  );
  useBackHandler(
    isOpen && confirmCancel,
    () => setConfirmCancel(false),
    'live-walk-confirm',
  );

  // Reset & initialize session whenever modal opens
  // (열리는 순간 한 번만 실행 — 산책 도중 다른 값이 바뀌어도 기록이 초기화되지 않게)
  const sessionOpenedRef = useRef(false);
  useEffect(() => {
    if (!isOpen) sessionOpenedRef.current = false;
  }, [isOpen]);
  useEffect(() => {
    if (!isOpen || sessionOpenedRef.current) return;
    sessionOpenedRef.current = true;

    walkStartTimeRef.current = getCurrentTimeHHMM();
    setElapsedSeconds(0);
    setIsPaused(false);
    setDistanceMeters(0);
    distanceMetersRef.current = 0;
    pathCoordsRef.current = [];
    startedAtMsRef.current = Date.now();
    pausedAccumMsRef.current = 0;
    pauseStartedAtRef.current = null;
    lastFixAtRef.current = 0;
    // 꺼지기 전에 진행 중이던 산책이 있으면 이어서 기록할지 물어봐요
    setResumeOffer(readLiveWalkDraft());

    const startCoord = initialStartCoord
      ? {lat: initialStartCoord.lat, lng: initialStartCoord.lng}
      : {lat: SEOUL_CITY_HALL_COORDS.lat, lng: SEOUL_CITY_HALL_COORDS.lng};
    const startIsLive = Boolean(initialStartCoord?.isLiveGps);

    hasLiveGpsRef.current = startIsLive;
    liveAreaFetchedRef.current = false;
    autoRouteFromLiveGpsDoneRef.current = startIsLive;
    detourBoundsRef.current = null;
    currentCoordRef.current = startCoord;
    setCurrentCoord(startCoord);
    setIsLiveGps(startIsLive);
    setGpsStatusNotice('');
    setAreaLabel('');
    setSdkError('');
    setFollowUser(!initialDestinationPlace);
    setConfirmCancel(false);
    setSelectedDogIds(
      initialSelectedDogId && dogs.some((d) => d.id === initialSelectedDogId)
        ? [initialSelectedDogId]
        : dogs.map((d) => d.id),
    );
    setActiveCategory(null);
    setPlaces([]);
    setPlacesLoading(false);
    setSelectedPlace(null);
    setPinnedDestinationPlace(initialDestinationPlace ?? null);
    setDetourRoute(null);
    setIsRouting(false);
    setRouteError('');
  }, [isOpen, dogs, initialDestinationPlace, initialStartCoord, initialSelectedDogId]);

  // Lock background page scroll while full-screen tracker is open (prevents iOS WebView rubber-banding)
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isOpen]);

  const currentElapsedSeconds = useCallback(
    () =>
      draftElapsedSeconds({
        startedAtMs: startedAtMsRef.current,
        pausedAccumMs: pausedAccumMsRef.current,
        pauseStartedAtMs: pauseStartedAtRef.current,
      }),
    [],
  );

  const saveDraftNow = useCallback(() => {
    // 아직 거의 아무것도 안 했으면 저장하지 않아요
    if (pathCoordsRef.current.length < 2 && currentElapsedSeconds() < 15) return;
    writeLiveWalkDraft({
      startedAtMs: startedAtMsRef.current,
      pausedAccumMs: pausedAccumMsRef.current,
      pauseStartedAtMs: pauseStartedAtRef.current,
      walkStartTime: walkStartTimeRef.current,
      pathCoords: pathCoordsRef.current,
      distanceMeters: distanceMetersRef.current,
      selectedDogIds: selectedDogIdsRef.current,
      areaLabel: areaLabelRef.current,
      savedAtMs: Date.now(),
    });
  }, [currentElapsedSeconds]);

  // 일시정지/재개 시각 기록
  useEffect(() => {
    if (!isOpen) return;
    if (isPaused && pauseStartedAtRef.current === null) {
      pauseStartedAtRef.current = Date.now();
    } else if (!isPaused && pauseStartedAtRef.current !== null) {
      pausedAccumMsRef.current += Date.now() - pauseStartedAtRef.current;
      pauseStartedAtRef.current = null;
    }
  }, [isOpen, isPaused]);

  // 시계: 1초마다 '시작 시각부터 지금까지'를 다시 계산 + 5초마다 자동 저장
  useEffect(() => {
    if (!isOpen || resumeOffer) return;
    let tick = 0;
    const timer = window.setInterval(() => {
      setElapsedSeconds(currentElapsedSeconds());
      tick += 1;
      if (tick % 5 === 0) saveDraftNow();
    }, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveDraftNow();
      else setElapsedSeconds(currentElapsedSeconds());
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', saveDraftNow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', saveDraftNow);
    };
  }, [isOpen, resumeOffer, currentElapsedSeconds, saveDraftNow]);

  // 산책 중에는 화면이 자동으로 꺼지지 않게 해요 (지원하는 폰만)
  useEffect(() => {
    if (!isOpen) return;
    const nav = navigator as Navigator & {
      wakeLock?: {request: (type: 'screen') => Promise<{release: () => Promise<void>}>};
    };
    const request = () => {
      nav.wakeLock
        ?.request('screen')
        .then((lock) => {
          wakeLockRef.current = lock;
        })
        .catch(() => undefined);
    };
    request();
    const onVisible = () => {
      if (document.visibilityState === 'visible') request();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void wakeLockRef.current?.release().catch(() => undefined);
      wakeLockRef.current = null;
    };
  }, [isOpen]);

  /** 저장해 둔 산책 이어서 기록 */
  const handleResumeDraft = () => {
    const d = resumeOffer;
    if (!d) return;
    startedAtMsRef.current = d.startedAtMs;
    pausedAccumMsRef.current = d.pausedAccumMs;
    pauseStartedAtRef.current = d.pauseStartedAtMs;
    walkStartTimeRef.current = d.walkStartTime;
    pathCoordsRef.current = d.pathCoords;
    distanceMetersRef.current = d.distanceMeters;
    lastFixAtRef.current = d.savedAtMs;
    setDistanceMeters(d.distanceMeters);
    setElapsedSeconds(draftElapsedSeconds(d));
    setIsPaused(d.pauseStartedAtMs !== null);
    if (d.areaLabel) setAreaLabel(d.areaLabel);
    const validDogs = d.selectedDogIds.filter((id) => dogs.some((dog) => dog.id === id));
    if (validDogs.length) setSelectedDogIds(validDogs);
    const kakaoMaps = kakaoMapsRef.current;
    if (kakaoMaps && d.pathCoords.length) {
      const kPath = d.pathCoords.map((pt) => new kakaoMaps.LatLng(pt.lat, pt.lng));
      walkCasingPolylineRef.current?.setPath(kPath);
      walkPolylineRef.current?.setPath(kPath);
      if (!startOverlayRef.current && mapInstanceRef.current) {
        startOverlayRef.current = new kakaoMaps.CustomOverlay({
          position: kPath[0],
          content: createStartPinHtml(),
          xAnchor: 0.5,
          yAnchor: 1.9,
          zIndex: 14,
          map: mapInstanceRef.current,
        });
      }
    }
    setResumeOffer(null);
  };

  const handleDiscardDraft = () => {
    clearLiveWalkDraft();
    startedAtMsRef.current = Date.now();
    pausedAccumMsRef.current = 0;
    pauseStartedAtRef.current = null;
    setElapsedSeconds(0);
    setResumeOffer(null);
  };

  /** 산책을 저장하지 않고 닫기 */
  const closeAndDiscard = () => {
    clearLiveWalkDraft();
    setConfirmCancel(false);
    onClose();
  };

  // Initialize Kakao Map immediately at Seoul City Hall, call relayout() after 300ms, then stream GPS non-blockingly
  useEffect(() => {
    if (!isOpen) return;
    const container = mapContainerRef.current;
    if (!container) return;

    let cancelled = false;
    let relayoutTimerId: number | null = null;

    const appendGpsFix = (lat: number, lng: number, live: boolean) => {
      const map = mapInstanceRef.current;
      const kakaoMaps = kakaoMapsRef.current;
      const nextCoord: GpsCoord = {lat, lng};
      currentCoordRef.current = nextCoord;
      setCurrentCoord(nextCoord);
      setIsLiveGps(live);

      if (map && kakaoMaps) {
        const kakaoLatLng = new kakaoMaps.LatLng(lat, lng);
        userOverlayRef.current?.setPosition(kakaoLatLng);
        userOverlayRef.current?.setContent(
          createLiveUserMarkerHtml(live, primaryWalkDogRef.current),
        );

        if (followUserRef.current) {
          map.panTo(kakaoLatLng);
        }
      }

      if (!live || isPausedRef.current) return;

      const prevCoords = pathCoordsRef.current;
      if (prevCoords.length === 0) {
        const initialList = [nextCoord];
        pathCoordsRef.current = initialList;

        if (map && kakaoMaps) {
          const kakaoLatLng = new kakaoMaps.LatLng(lat, lng);
          if (!startOverlayRef.current) {
            startOverlayRef.current = new kakaoMaps.CustomOverlay({
              position: kakaoLatLng,
              content: createStartPinHtml(),
              xAnchor: 0.5,
              yAnchor: 1.9,
              zIndex: 14,
              map,
            });
          }
          walkCasingPolylineRef.current?.setPath([kakaoLatLng]);
          walkPolylineRef.current?.setPath([kakaoLatLng]);
        }
        return;
      }

      const lastPt = prevCoords[prevCoords.length - 1];
      const stepMeters = haversineMeters(lastPt.lat, lastPt.lng, lat, lng);

      // Record realistic walking movement (>= 4m to filter GPS drift, <= 300m jump)
      // 화면이 꺼졌다 켜진 경우처럼 30초 넘게 위치가 끊겼다면, 멀리 떨어진 지점도 이어서 기록해요
      const nowMs = Date.now();
      const longGap = lastFixAtRef.current > 0 && nowMs - lastFixAtRef.current > 30000;
      lastFixAtRef.current = nowMs;
      if (stepMeters >= 4 && (stepMeters <= 300 || (longGap && stepMeters <= 5000))) {
        const updatedCoords = [...prevCoords, nextCoord];
        pathCoordsRef.current = updatedCoords;

        const nextTotalDist = distanceMetersRef.current + stepMeters;
        distanceMetersRef.current = nextTotalDist;
        setDistanceMeters(nextTotalDist);

        if (kakaoMaps && walkPolylineRef.current && walkCasingPolylineRef.current) {
          const kakaoPath = updatedCoords.map(
            (pt) => new kakaoMaps.LatLng(pt.lat, pt.lng),
          );
          walkCasingPolylineRef.current.setPath(kakaoPath);
          walkPolylineRef.current.setPath(kakaoPath);
        }
      }
    };

    const drawWalkingRouteToPlace = async (
      place: DiscoveredPlace,
      originCoord: GpsCoord,
    ) => {
      const map = mapInstanceRef.current;
      const kakaoMaps = kakaoMapsRef.current;
      if (!map || !kakaoMaps) return;

      abortDetourRequest();
      clearDetourOverlays();
      setRouteError('');
      setPinnedDestinationPlace(place);

      const controller = new AbortController();
      routeAbortRef.current = controller;
      const reqSeq = ++routeReqSeqRef.current;
      setIsRouting(true);

      try {
        const route = await fetchWalkingRoute(
          originCoord.lat,
          originCoord.lng,
          place.lat,
          place.lng,
          controller.signal,
        );

        if (cancelled || controller.signal.aborted || reqSeq !== routeReqSeqRef.current) {
          return;
        }

        clearDetourOverlays();
        const kakaoPath = route.path.map(
          (pt) => new kakaoMaps.LatLng(pt.lat, pt.lng),
        );

        const casingLine = new kakaoMaps.Polyline({
          map,
          path: kakaoPath,
          strokeWeight: 8,
          strokeColor: '#ECFDF5',
          strokeOpacity: 0.78,
          strokeStyle: 'dash',
        });

        const detourLine = new kakaoMaps.Polyline({
          map,
          path: kakaoPath,
          strokeWeight: 5,
          strokeColor: '#059669',
          strokeOpacity: 0.96,
          strokeStyle: 'dash',
        });

        const destBadge = new kakaoMaps.CustomOverlay({
          position: new kakaoMaps.LatLng(place.lat, place.lng),
          content: createDetourBadgeHtml(place.name),
          xAnchor: 0.5,
          yAnchor: 2.25,
          zIndex: 20,
          map,
        });

        detourCasingPolylineRef.current = casingLine;
        detourPolylineRef.current = detourLine;
        detourBadgeOverlayRef.current = destBadge;

        // 추천 경로를 출발점에서 목적지까지 그려 나가요
        stopDetourAnimRef.current?.();
        stopDetourAnimRef.current = animatePolylineDraw(kakaoMaps, [casingLine, detourLine], route.path, {
          delay: 300,
          head: new kakaoMaps.CustomOverlay({
            position: kakaoPath[0],
            content: routeHeadDotHtml('#059669'),
            xAnchor: 0.5,
            yAnchor: 0.5,
            zIndex: 19,
            map,
          }),
        });

        const bounds = new kakaoMaps.LatLngBounds();
        bounds.extend(new kakaoMaps.LatLng(originCoord.lat, originCoord.lng));
        bounds.extend(new kakaoMaps.LatLng(place.lat, place.lng));
        route.path.forEach((pt) => {
          bounds.extend(new kakaoMaps.LatLng(pt.lat, pt.lng));
        });
        detourBoundsRef.current = bounds;
        followUserRef.current = false;
        setFollowUser(false);
        map.setBounds(bounds, 125, 36, 110, 36);

        setDetourRoute({place, route});
        setSelectedPlace(null);
      } catch (err) {
        if (cancelled || controller.signal.aborted || reqSeq !== routeReqSeqRef.current) {
          return;
        }
        setRouteError(
          err instanceof Error ? err.message : '경로를 찾지 못했어요. 다시 시도해 주세요.',
        );
      } finally {
        if (!cancelled && reqSeq === routeReqSeqRef.current) {
          setIsRouting(false);
          routeAbortRef.current = null;
        }
      }
    };

    const handleLiveGpsFix = (lat: number, lng: number) => {
      hasLiveGpsRef.current = true;
      setGpsStatusNotice('');
      appendGpsFix(lat, lng, true);

      // If a recommended course route was opened before live GPS arrived, re-draw route from real GPS once
      const activeDest =
        detourRouteRef.current?.place ?? pinnedDestinationRef.current;
      if (activeDest && !autoRouteFromLiveGpsDoneRef.current) {
        autoRouteFromLiveGpsDoneRef.current = true;
        void drawWalkingRouteToPlace(activeDest, {lat, lng});
      }

      if (!liveAreaFetchedRef.current) {
        liveAreaFetchedRef.current = true;
        void reverseGeocodeArea(lat, lng).then((area) => {
          if (!cancelled && area?.shortArea) {
            setAreaLabel(area.shortArea);
          }
        });
      }
    };

    void (async () => {
      try {
        const kakaoMaps = await loadKakaoMapsSdk();
        if (cancelled || !mapContainerRef.current) return;

        kakaoMapsRef.current = kakaoMaps;

        const seedCoord = initialStartCoordRef.current ?? SEOUL_CITY_HALL_COORDS;
        const seedIsLive = Boolean(initialStartCoordRef.current?.isLiveGps);

        // 1. Immediately create Kakao Map without blocking on GPS
        const defaultLatLng = new kakaoMaps.LatLng(seedCoord.lat, seedCoord.lng);
        const map = new kakaoMaps.Map(mapContainerRef.current, {
          center: defaultLatLng,
          level: 4,
        });

        map.addControl(
          new kakaoMaps.ZoomControl(),
          kakaoMaps.ControlPosition.LEFT ?? kakaoMaps.ControlPosition.TOPLEFT,
        );

        const userOverlay = new kakaoMaps.CustomOverlay({
          position: defaultLatLng,
          content: createLiveUserMarkerHtml(seedIsLive, primaryWalkDogRef.current),
          xAnchor: 0.5,
          yAnchor: 0.6,
          zIndex: 25,
          map,
        });

        const walkCasingPolyline = new kakaoMaps.Polyline({
          map,
          path: [],
          strokeWeight: 10,
          strokeColor: '#FFFFFF',
          strokeOpacity: 0.85,
          strokeStyle: 'solid',
        });

        const walkPolyline = new kakaoMaps.Polyline({
          map,
          path: [],
          strokeWeight: 6,
          strokeColor: '#EA580C',
          strokeOpacity: 0.96,
          strokeStyle: 'solid',
        });

        kakaoMaps.event.addListener(map, 'dragstart', () => {
          setFollowUser(false);
        });

        kakaoMaps.event.addListener(map, 'click', () => {
          setSelectedPlace(null);
          setRouteError('');
        });

        mapInstanceRef.current = map;
        userOverlayRef.current = userOverlay;
        walkCasingPolylineRef.current = walkCasingPolyline;
        walkPolylineRef.current = walkPolyline;

        // If launched from a recommended course card, immediately draw destination pin + walking route
        if (initialDestinationRef.current) {
          void drawWalkingRouteToPlace(initialDestinationRef.current, {
            lat: seedCoord.lat,
            lng: seedCoord.lng,
          });
        }

        // 2. Call map.relayout() 0.3s after mount so iOS WebView renders map tiles crisply
        relayoutTimerId = window.setTimeout(() => {
          if (cancelled || !mapInstanceRef.current) return;
          mapInstanceRef.current.relayout();
          if (detourBoundsRef.current) {
            mapInstanceRef.current.setBounds(
              detourBoundsRef.current as never,
              125,
              36,
              110,
              36,
            );
            return;
          }
          const latest = currentCoordRef.current;
          if (followUserRef.current) {
            mapInstanceRef.current.setCenter(
              new kakaoMaps.LatLng(latest.lat, latest.lng),
            );
          }
        }, 300);

        // 3. Fetch GPS in the background and smoothly pan once location is acquired
        void getBrowserGpsCoords(5000, true).then((initialGps) => {
          if (cancelled) return;
          if (initialGps.isLiveGps) {
            handleLiveGpsFix(initialGps.lat, initialGps.lng);
          } else if (!hasLiveGpsRef.current) {
            setGpsStatusNotice(
              '위치 권한이 꺼져 있어 기본 위치로 지도를 열었어요. GPS 허용 시 이동 경로가 기록돼요.',
            );
          }
        });

        if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
          watchIdRef.current = navigator.geolocation.watchPosition(
            (pos) => {
              if (cancelled) return;
              const {latitude, longitude, accuracy} = pos.coords;
              // Skip extremely coarse fixes once we already have a live fix
              if (
                pathCoordsRef.current.length > 1 &&
                Number.isFinite(accuracy) &&
                accuracy > 120
              ) {
                return;
              }
              handleLiveGpsFix(latitude, longitude);
            },
            () => {
              if (cancelled || hasLiveGpsRef.current) return;
              setGpsStatusNotice('실시간 GPS 수신을 확인하고 있어요.');
            },
            {
              enableHighAccuracy: true,
              maximumAge: 3000,
              timeout: 10000,
            },
          );
        }
      } catch (err) {
        if (cancelled) return;
        setSdkError(
          err instanceof Error
            ? err.message
            : '카카오맵을 불러오지 못했어요. 네트워크 상태를 확인해주세요.',
        );
      }
    })();

    return () => {
      cancelled = true;
      if (relayoutTimerId !== null) {
        window.clearTimeout(relayoutTimerId);
      }
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      routeAbortRef.current?.abort();
      routeAbortRef.current = null;
      spotMarkersRef.current.forEach((m) => m.setMap(null));
      spotMarkersRef.current = [];
      detourCasingPolylineRef.current?.setMap(null);
      detourPolylineRef.current?.setMap(null);
      detourBadgeOverlayRef.current?.setMap(null);
      stopDetourAnimRef.current?.();
      stopDetourAnimRef.current = null;
      walkCasingPolylineRef.current?.setMap(null);
      walkPolylineRef.current?.setMap(null);
      userOverlayRef.current?.setMap(null);
      startOverlayRef.current?.setMap(null);
      mapInstanceRef.current = null;
      userOverlayRef.current = null;
      startOverlayRef.current = null;
      walkCasingPolylineRef.current = null;
      walkPolylineRef.current = null;
      detourCasingPolylineRef.current = null;
      detourPolylineRef.current = null;
      detourBadgeOverlayRef.current = null;
    };
  }, [isOpen]);

  // Keep Kakao Map dimensions synced when mobile browser chrome / dvh resizes
  useEffect(() => {
    if (!isOpen) return;
    const container = mapContainerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      mapInstanceRef.current?.relayout();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [isOpen]);

  // Keep live user location marker synced when companion dog selection changes
  useEffect(() => {
    if (!isOpen || !userOverlayRef.current) return;
    userOverlayRef.current.setContent(
      createLiveUserMarkerHtml(isLiveGps, primaryWalkDog),
    );
  }, [isOpen, primaryWalkDog, isLiveGps]);

  // Search Kakao Places whenever a filter chip is toggled ON
  useEffect(() => {
    if (!isOpen) return;
    if (!activeCategory) {
      setPlaces([]);
      setPlacesLoading(false);
      setSelectedPlace(null);
      return;
    }

    const reqId = ++searchReqSeqRef.current;
    setPlacesLoading(true);
    setSelectedPlace(null);

    const pos = currentCoordRef.current;
    const mapCenter = mapInstanceRef.current?.getCenter();
    const searchLat = mapCenter ? mapCenter.getLat() : pos.lat;
    const searchLng = mapCenter ? mapCenter.getLng() : pos.lng;

    void searchKakaoPlacesByCategory(
      activeCategory,
      searchLat,
      searchLng,
      pos.lat,
      pos.lng,
    ).then((res) => {
      if (reqId !== searchReqSeqRef.current) return;
      setPlaces(res.places);
      setPlacesLoading(false);
    });
  }, [isOpen, activeCategory]);

  // Render nearby store markers & active course destination pin on top of the live walk map
  useEffect(() => {
    if (!isOpen) return;
    const map = mapInstanceRef.current;
    const kakaoMaps = kakaoMapsRef.current;
    if (!map || !kakaoMaps) return;

    spotMarkersRef.current.forEach((m) => m.setMap(null));
    spotMarkersRef.current = [];

    const destinationPin = detourRoute?.place ?? pinnedDestinationPlace;
    const markersToRender: DiscoveredPlace[] = [...places];
    if (
      destinationPin &&
      !markersToRender.some((p) => p.id === destinationPin.id)
    ) {
      markersToRender.push(destinationPin);
    }

    markersToRender.forEach((place) => {
      const isSelected =
        selectedPlace?.id === place.id ||
        detourRoute?.place.id === place.id ||
        pinnedDestinationPlace?.id === place.id;
      const position = new kakaoMaps.LatLng(place.lat, place.lng);
      const image = createSpotPinImage(kakaoMaps, place.category, isSelected);
      const marker = new kakaoMaps.Marker({
        position,
        image,
        title: place.name,
        zIndex: isSelected ? 16 : 6,
        map,
      });

      kakaoMaps.event.addListener(marker, 'click', () => {
        playPopSound();
        abortDetourRequest();
        setRouteError('');
        setSelectedPlace(place);
        setFollowUser(false);
        map.panTo(position);
      });

      spotMarkersRef.current.push(marker);
    });
  }, [
    isOpen,
    places,
    selectedPlace,
    detourRoute,
    pinnedDestinationPlace,
    abortDetourRequest,
  ]);

  const handleStartDetourNavigation = async (place: DiscoveredPlace) => {
    const map = mapInstanceRef.current;
    const kakaoMaps = kakaoMapsRef.current;
    if (!map || !kakaoMaps) return;

    abortDetourRequest();
    clearDetourOverlays();
    setDetourRoute(null);
    setRouteError('');

    const controller = new AbortController();
    routeAbortRef.current = controller;
    const reqSeq = ++routeReqSeqRef.current;
    setIsRouting(true);

    try {
      const pos = currentCoordRef.current;
      const route = await fetchWalkingRoute(
        pos.lat,
        pos.lng,
        place.lat,
        place.lng,
        controller.signal,
      );

      if (controller.signal.aborted || reqSeq !== routeReqSeqRef.current) {
        return;
      }

      clearDetourOverlays();
      const kakaoPath = route.path.map(
        (pt) => new kakaoMaps.LatLng(pt.lat, pt.lng),
      );

      const casingLine = new kakaoMaps.Polyline({
        map,
        path: kakaoPath,
        strokeWeight: 8,
        strokeColor: '#ECFDF5',
        strokeOpacity: 0.78,
        strokeStyle: 'dash',
      });

      // Green dashed recommended path drawn alongside the existing orange walked path
      const detourLine = new kakaoMaps.Polyline({
        map,
        path: kakaoPath,
        strokeWeight: 5,
        strokeColor: '#059669',
        strokeOpacity: 0.96,
        strokeStyle: 'dash',
      });

      const destBadge = new kakaoMaps.CustomOverlay({
        position: new kakaoMaps.LatLng(place.lat, place.lng),
        content: createDetourBadgeHtml(place.name),
        xAnchor: 0.5,
        yAnchor: 2.25,
        zIndex: 20,
        map,
      });

      detourCasingPolylineRef.current = casingLine;
      detourPolylineRef.current = detourLine;
      detourBadgeOverlayRef.current = destBadge;

      // 추천 경로를 출발점에서 목적지까지 그려 나가요
      stopDetourAnimRef.current?.();
      stopDetourAnimRef.current = animatePolylineDraw(kakaoMaps, [casingLine, detourLine], route.path, {
        delay: 300,
        head: new kakaoMaps.CustomOverlay({
          position: kakaoPath[0],
          content: routeHeadDotHtml('#059669'),
          xAnchor: 0.5,
          yAnchor: 0.5,
          zIndex: 19,
          map,
        }),
      });

      const bounds = new kakaoMaps.LatLngBounds();
      bounds.extend(new kakaoMaps.LatLng(pos.lat, pos.lng));
      bounds.extend(new kakaoMaps.LatLng(place.lat, place.lng));
      route.path.forEach((pt) => {
        bounds.extend(new kakaoMaps.LatLng(pt.lat, pt.lng));
      });
      detourBoundsRef.current = bounds;
      followUserRef.current = false;
      setFollowUser(false);
      map.setBounds(bounds, 135, 36, 120, 36);

      setPinnedDestinationPlace(place);
      setDetourRoute({place, route});
      setSelectedPlace(null);
    } catch (err) {
      if (controller.signal.aborted || reqSeq !== routeReqSeqRef.current) {
        return;
      }
      setRouteError(
        err instanceof Error ? err.message : '경로를 찾지 못했어요. 다시 시도해 주세요.',
      );
    } finally {
      if (reqSeq === routeReqSeqRef.current) {
        setIsRouting(false);
        routeAbortRef.current = null;
      }
    }
  };

  const handleClearDetour = () => {
    abortDetourRequest();
    clearDetourOverlays();
    detourBoundsRef.current = null;
    setPinnedDestinationPlace(null);
    setDetourRoute(null);
    setRouteError('');
  };

  const handleRecenter = () => {
    const map = mapInstanceRef.current;
    const kakaoMaps = kakaoMapsRef.current;
    if (!map || !kakaoMaps) return;
    setFollowUser(true);
    const pos = currentCoordRef.current;
    map.panTo(new kakaoMaps.LatLng(pos.lat, pos.lng));

    if (!hasLiveGpsRef.current) {
      void getBrowserGpsCoords(5000, true).then((gps) => {
        if (!gps.isLiveGps || !mapInstanceRef.current || !kakaoMapsRef.current) return;
        hasLiveGpsRef.current = true;
        setGpsStatusNotice('');
        const nextCoord: GpsCoord = {lat: gps.lat, lng: gps.lng};
        currentCoordRef.current = nextCoord;
        setCurrentCoord(nextCoord);
        setIsLiveGps(true);
        const kakaoLatLng = new kakaoMapsRef.current.LatLng(gps.lat, gps.lng);
        userOverlayRef.current?.setPosition(kakaoLatLng);
        userOverlayRef.current?.setContent(
          createLiveUserMarkerHtml(true, primaryWalkDogRef.current),
        );
        mapInstanceRef.current.panTo(kakaoLatLng);
      });
    }
  };

  const handleStopAndSave = () => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    abortDetourRequest();

    const finalCoords: GpsCoord[] =
      pathCoordsRef.current.length > 0
        ? pathCoordsRef.current
        : [currentCoordRef.current];

    const finalMeters = distanceMetersRef.current;
    const distanceKm = Math.round((finalMeters / 1000) * 100) / 100;
    const durationMinutes = Math.max(1, Math.round(currentElapsedSeconds() / 60));
    const formattedDist = formatDistanceLabel(finalMeters);

    const routeName = detourRoute
      ? `${areaLabel || '동네'} · ${detourRoute.place.name} 경유 산책`
      : `${areaLabel || '우리 동네'} 실시간 산책`;

    clearLiveWalkDraft();
    onSaveWalk({
      date: getTodayDateString(),
      walkTime: walkStartTimeRef.current,
      durationMinutes,
      dogIds: selectedDogIds,
      routeName,
      routeDistanceKm: distanceKm,
      routePath: normalizeGpsPathToRoutePoints(finalCoords),
      pathCoords: finalCoords,
      caloriesBurned,
      memo: `실시간 GPS 이동 기록 · ${formattedDist} · 예상 ${caloriesBurned}kcal 소모`,
    });
  };

  const handleRequestClose = () => {
    if (elapsedSeconds >= 8 || distanceMeters >= 15) {
      setConfirmCancel(true);
      return;
    }
    closeAndDiscard();
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="실시간 GPS 산책 기록 지도"
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        position: 'fixed',
        inset: 0,
        background: '#ffffff',
        zIndex: 9990,
        overflow: 'hidden',
      }}
    >
      {/* 주의: <header>/<footer> 태그를 쓰면 앱 빌더(AppMySite)의 '웹사이트 헤더/푸터 숨기기'에 같이 숨겨져요. div 유지 */}
      {/* 1. First Block: Top Dedicated Box (flex-shrink: 0, white background, sibling above map) */}
      <div
        style={{
          flexShrink: 0,
          width: '100%',
          background: '#ffffff',
          padding: '12px',
          // 아이폰 노치/상태바 아래로 숨지 않도록 안전 영역만큼 띄움
          paddingTop: 'calc(12px + env(safe-area-inset-top, 0px))',
          borderBottom: '1px solid #f1f5f9',
        }}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          <div className="grid grid-cols-3 gap-2 sm:gap-4 flex-1 min-w-0">
            <div className="bg-[#FFF6EE] border border-[#F5DAC6] rounded-2xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-w-0">
              <p className="text-[10px] sm:text-[11px] font-semibold text-[#B9522F] flex items-center gap-1 whitespace-nowrap">
                <Timer size={11} aria-hidden="true" />
                <span>경과 시간</span>
              </p>
              <p className="text-sm sm:text-lg font-bold text-[#2D2622] tabular-nums leading-tight mt-0.5">
                {formatElapsedClock(elapsedSeconds)}
              </p>
            </div>

            <div className="bg-[#EEF6F0] border border-[#CBE5D1] rounded-2xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-w-0">
              <p className="text-[10px] sm:text-[11px] font-semibold text-[#225536] flex items-center gap-1 whitespace-nowrap">
                <Route size={11} aria-hidden="true" />
                <span>이동 거리</span>
              </p>
              <p className="text-sm sm:text-lg font-bold text-[#2D2622] tabular-nums leading-tight mt-0.5 truncate">
                {distanceMeters >= 1000
                  ? `${(distanceMeters / 1000).toFixed(2)}km`
                  : `${distanceMeters}m`}
              </p>
            </div>

            <div className="bg-[#FFF8EB] border border-[#F3DFC1] rounded-2xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-w-0">
              <p className="text-[10px] sm:text-[11px] font-semibold text-[#9C5C16] flex items-center gap-1 whitespace-nowrap">
                <Flame size={11} aria-hidden="true" />
                <span>예상 칼로리</span>
              </p>
              <p className="text-sm sm:text-lg font-bold text-[#2D2622] tabular-nums leading-tight mt-0.5 truncate">
                {caloriesBurned} kcal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="산책 창 닫기"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-[#6B6058] hover:text-[#2D2622] flex items-center justify-center shrink-0"
          >
            <X size={17} />
          </button>
        </div>

        {/* Category Filter Chips + Companion Dog Selector */}
        <div className="max-w-5xl mx-auto mt-2.5 flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5">
          {FILTER_CHIPS.map((chip) => {
            const isActive = activeCategory === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={isActive}
                onClick={() =>
                  setActiveCategory((prev) => (prev === chip.id ? null : chip.id))
                }
                className={`min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-2xl border text-xs font-bold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#E87A54] border-[#E87A54] text-white shadow-xs'
                    : 'bg-[#FBF8F4] border-[#EFE7DD] text-[#4A4039] hover:border-[#E87A54]/60'
                }`}
              >
                <span aria-hidden="true">{chip.emoji}</span>
                <span>{chip.label}</span>
              </button>
            );
          })}

          {dogs.length > 0 && (
            <div className="flex items-center gap-1 pl-1.5 ml-1 border-l border-[#EFE7DD] shrink-0">
              {dogs.map((dog) => {
                const active = selectedDogIds.includes(dog.id);
                return (
                  <button
                    key={dog.id}
                    type="button"
                    onClick={() =>
                      setSelectedDogIds((prev) =>
                        prev.includes(dog.id)
                          ? prev.filter((id) => id !== dog.id)
                          : [...prev, dog.id],
                      )
                    }
                    className={`min-h-[34px] pl-1.5 pr-2.5 py-1 rounded-xl border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#FFF3EB] border-[#E87A54] text-[#B9522F]'
                        : 'bg-[#FBF8F4] border-[#E5D9CB] text-[#7A6F67]'
                    }`}
                  >
                    <DogAvatar
                      name={dog.name}
                      size={dog.size}
                      breed={dog.breed}
                      character={dog.character}
                      avatarMode={dog.avatarMode}
                      photoUrl={dog.photoUrl}
                      dimension="xs"
                      shape="circle"
                    />
                    <span>{dog.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {placesLoading && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B6058] whitespace-nowrap pl-1 shrink-0">
              <Loader2 size={12} className="animate-spin text-[#E87A54]" aria-hidden="true" />
              주변 검색 중...
            </span>
          )}
        </div>
      </div>

      {/* 2. Second Block: Middle Kakao Map Viewport (flex: 1 1 0%, minHeight: 0, isolated from top/bottom blocks) */}
      <div
        className="bg-[#EFEAE2]"
        style={{
          flex: '1 1 0%',
          width: '100%',
          minHeight: 0,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Discard Confirmation Overlay */}
        {confirmCancel && (
          <div className="absolute top-3 left-3 right-3 z-30 max-w-md mx-auto bg-white rounded-2xl border border-[#F0BEA2] shadow-xl p-3.5 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#2D2622]">
              산책 기록을 저장하지 않고 종료할까요?
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                className="px-2.5 py-1.5 rounded-lg bg-[#FBF8F4] border border-[#E5D9CB] text-xs font-semibold text-[#574D46]"
              >
                계속 걷기
              </button>
              <button
                type="button"
                onClick={closeAndDiscard}
                className="px-2.5 py-1.5 rounded-lg bg-[#C04224] text-white text-xs font-bold"
              >
                나가기
              </button>
            </div>
          </div>
        )}

        {/* Routing Loading Pill for Initial Course */}
        {!confirmCancel && !detourRoute && isRouting && pinnedDestinationPlace && (
          <div className="absolute top-3 left-14 right-3 z-20 max-w-md ml-auto bg-white/95 backdrop-blur-md rounded-2xl border border-[#CBE5D1] shadow-md px-3.5 py-2 flex items-center gap-2">
            <Loader2 size={14} className="animate-spin text-[#059669] shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold text-[#2D2622] truncate">
              {pinnedDestinationPlace.name} · 도보 경로 연결 중...
            </span>
          </div>
        )}

        {/* Active Detour / Recommended Course Banner */}
        {!confirmCancel && detourRoute && (
          <div className="absolute top-3 left-14 right-3 z-20 max-w-md ml-auto bg-white/95 backdrop-blur-md rounded-2xl border-2 border-[#10B981] shadow-lg px-3.5 py-2.5 flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#047857] flex items-center gap-1">
                <Footprints size={12} aria-hidden="true" />
                <span>
                  {initialDestinationPlace?.id === detourRoute.place.id
                    ? '추천 코스 안내'
                    : '경유 안내'}{' '}
                  · {detourRoute.route.distanceLabel} ({detourRoute.route.durationLabel})
                </span>
              </p>
              <p className="text-xs sm:text-sm font-bold text-[#2D2622] truncate">
                {detourRoute.place.name}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearDetour}
              aria-label="경유 경로 닫기"
              className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#2D2622] text-white text-[11px] font-bold whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <span>경로 닫기</span>
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* GPS Status Notice Pill (only if GPS unavailable/warning) */}
        {!confirmCancel && !detourRoute && gpsStatusNotice && (
          <div className="absolute top-3 left-14 right-3 z-20 flex justify-end pointer-events-none">
            <div className="pointer-events-auto max-w-xs rounded-xl bg-white/92 backdrop-blur-sm border border-[#EFE7DD] px-3 py-1.5 text-[11px] font-medium text-[#574D46] shadow-sm">
              {gpsStatusNotice}
            </div>
          </div>
        )}

        {/* SDK Error Fallback */}
        {sdkError && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#FBF8F4]/92">
            <div className="max-w-sm rounded-2xl bg-white border border-[#F0BEA2] shadow-md p-5 text-center space-y-2">
              <p className="text-sm font-bold text-[#2D2622]">카카오맵을 불러오지 못했어요</p>
              <p className="text-xs text-[#6B6058] leading-relaxed">{sdkError}</p>
            </div>
          </div>
        )}

        {/* Compact [내 위치 추적 중 / 내 위치로] Button at Bottom-Right of Map */}
        {!sdkError && (
          <button
            type="button"
            onClick={handleRecenter}
            aria-label="내 실시간 위치로 지도 이동"
            className={`absolute right-3 z-20 min-h-[36px] px-3 py-1.5 rounded-2xl bg-white/95 backdrop-blur-sm border shadow-md text-[11px] font-bold transition-all flex items-center gap-1 ${
              followUser
                ? 'border-[#EA580C] text-[#C2410C]'
                : 'border-[#DCE6F5] text-[#1D4ED8]'
            } ${selectedPlace ? 'bottom-[156px] sm:bottom-[160px]' : 'bottom-3'}`}
          >
            <Crosshair size={13} aria-hidden="true" />
            <span>{isLiveGps ? '내 위치 추적 중' : '내 위치로'}</span>
          </button>
        )}

        {/* Mini Store Card on Pin Click with [여기 들르기 (경로 안내)] inside map */}
        <AnimatePresence>
          {selectedPlace && (
            <motion.div
              key={selectedPlace.id}
              initial={{y: '100%', opacity: 0.4}}
              animate={{y: 0, opacity: 1}}
              exit={{y: '100%', opacity: 0}}
              transition={{type: 'spring', stiffness: 360, damping: 32}}
              className="absolute bottom-3 left-3 right-3 z-30 max-w-lg mx-auto bg-white rounded-2xl border border-[#EFE7DD] shadow-2xl p-3.5 sm:p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-sm sm:text-base font-bold text-[#2D2622] truncate">
                      {selectedPlace.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md bg-[#FFF3EB] border border-[#F5D6C3] text-[#C85A32] text-[10px] font-bold shrink-0">
                      {selectedPlace.categoryLabel}
                    </span>
                    <span className="text-xs font-bold text-[#2563EB] tabular-nums shrink-0">
                      {selectedPlace.distanceLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B6058] truncate flex items-center gap-1">
                    <MapPin size={12} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {selectedPlace.roadAddress || selectedPlace.address || '주소 정보 없음'}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    abortDetourRequest();
                    setSelectedPlace(null);
                    setRouteError('');
                  }}
                  aria-label="매장 미니 카드 닫기"
                  className="min-h-[34px] min-w-[34px] rounded-xl text-[#8E8279] hover:bg-[#FBF8F4] flex items-center justify-center shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              {routeError && (
                <p className="text-[11px] font-semibold text-[#C04224] bg-[#FFF2EE] border border-[#F5C5B8] rounded-xl px-3 py-1.5">
                  {routeError}
                </p>
              )}

              <button
                type="button"
                onClick={() => void handleStartDetourNavigation(selectedPlace)}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs"
              >
                {isRouting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                    <span>도보 경로 탐색 중...</span>
                  </>
                ) : (
                  <>
                    <Footprints size={15} aria-hidden="true" />
                    <span>여기 들르기 (경로 안내)</span>
                  </>
                )}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 3. Third Block: Bottom Dedicated Button Box (flex-shrink: 0, white background, sibling below map) */}
      <div
        style={{
          flexShrink: 0,
          width: '100%',
          background: '#ffffff',
          padding: '14px 16px 24px 16px',
          // 아이폰 홈 바에 버튼이 가리지 않도록 안전 영역만큼 띄움
          paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
          borderTop: '1px solid #f1f5f9',
        }}
      >
        <div className="max-w-lg mx-auto grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            aria-label={isPaused ? '산책 재개' : '산책 일시정지'}
            data-haptic="12"
            className={`col-span-1 min-h-[48px] px-3 sm:px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
              isPaused
                ? 'bg-[#356F4B] border-[#356F4B] text-white'
                : 'bg-[#FBF8F4] border-[#E5D9CB] text-[#2D2622] hover:bg-[#FFF3EB]'
            }`}
          >
            {isPaused ? (
              <Play size={15} fill="currentColor" aria-hidden="true" />
            ) : (
              <Pause size={15} aria-hidden="true" />
            )}
            <span>{isPaused ? '재개' : '일시정지'}</span>
          </button>

          <button
            type="button"
            onClick={handleStopAndSave}
            data-haptic="25"
            className="col-span-2 min-h-[48px] px-4 sm:px-6 py-2.5 rounded-2xl bg-[#E87A54] hover:bg-[#D96943] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <span>⏹️ 산책 종료 및 저장</span>
          </button>
        </div>
        <p className="max-w-lg mx-auto mt-2 text-center text-[10.5px] text-[#9E9086]">
          화면이 꺼지거나 다른 앱으로 가면 위치 기록이 멈출 수 있어요. 산책 중에는 앱을 켜두세요.
        </p>
      </div>

      {resumeOffer && (
        <div className="absolute inset-0 z-[80] bg-black/50 flex items-center justify-center p-6">
          <div className="w-full max-w-xs bg-white rounded-3xl p-5 space-y-4 text-center">
            <div className="text-3xl" aria-hidden="true">🐾</div>
            <p className="text-base font-bold text-[#2D2622]">진행 중이던 산책이 있어요</p>
            <p className="text-sm text-[#574D46]">
              {walkDraftSummary(resumeOffer)}
              <br />
              이어서 기록할까요?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDiscardDraft}
                className="min-h-[46px] rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-sm font-bold text-[#8E8279]"
              >
                새로 시작
              </button>
              <button
                type="button"
                onClick={handleResumeDraft}
                className="min-h-[46px] rounded-xl bg-[#E87A54] text-white text-sm font-bold"
              >
                이어서 기록
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
