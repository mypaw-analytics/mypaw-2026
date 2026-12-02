import {
  Check,
  Compass,
  Flag,
  LocateFixed,
  MapPin,
  Navigation,
  Pause,
  Play,
  Route,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import {FormEvent, MouseEvent, useEffect, useMemo, useRef, useState} from 'react';
import {DogProfile, MapSpot, RoutePoint} from '../types';
import {
  RECOMMENDED_TRAIL_PRESETS,
  RecommendedTrailPreset,
  buildSvgRoutePath,
  estimateRouteDistanceKm,
  getRoutePathForLog,
} from '../utils/routePath';
import {getTodayDateString} from '../utils/storage';
import {
  SEOUL_CITY_HALL_COORDS,
  getBrowserGpsCoords,
  reverseGeocodeArea,
} from '../utils/weatherService';
import {DogAvatar} from './DogAvatar';

export interface CompletedWalkSubmission {
  date: string;
  walkTime: string;
  durationMinutes: number;
  dogIds: string[];
  routeName?: string;
  routeDistanceKm?: number;
  routePath?: RoutePoint[];
  memo: string;
  recommendedTrail?: {
    name: string;
    detail: string;
    memo: string;
    routePath: RoutePoint[];
    distanceKm: number;
  };
}

interface WalkSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  dogs: DogProfile[];
  mapSpots: MapSpot[];
  initialPresetTrail?: RecommendedTrailPreset | null;
  onCompleteWalk: (submission: CompletedWalkSubmission) => void;
}

type SessionStep = 'select' | 'walking' | 'finish';
type WalkMode = 'guided' | 'free';

interface SelectableTrail {
  id: string;
  name: string;
  distanceKm: number;
  detail: string;
  guidanceSteps: string[];
  routePath: RoutePoint[];
  isUserRecommended: boolean;
}

function formatStopwatch(totalSeconds: number): string {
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

export function WalkSessionModal({
  isOpen,
  onClose,
  dogs,
  mapSpots,
  initialPresetTrail = null,
  onCompleteWalk,
}: WalkSessionModalProps) {
  const [step, setStep] = useState<SessionStep>('select');
  const [mode, setMode] = useState<WalkMode>('guided');
  const [selectedTrail, setSelectedTrail] = useState<SelectableTrail | null>(null);
  const [selectedDogIds, setSelectedDogIds] = useState<string[]>([]);

  // Stopwatch state
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [walkStartTime, setWalkStartTime] = useState(getCurrentTimeHHMM());

  // Free walk live tracking state (Real Browser GPS + Seoul City Hall fallback)
  const [freePath, setFreePath] = useState<RoutePoint[]>([{x: 48, y: 52}]);
  const [currentCoords, setCurrentCoords] = useState<{
    lat: number;
    lng: number;
    isLiveGps: boolean;
    label: string;
  }>({
    lat: SEOUL_CITY_HALL_COORDS.lat,
    lng: SEOUL_CITY_HALL_COORDS.lng,
    isLiveGps: false,
    label: 'GPS 위치 확인 중...',
  });

  // Finish step inputs
  const [memo, setMemo] = useState('');
  const [recommendThisRoute, setRecommendThisRoute] = useState(false);
  const [customRouteName, setCustomRouteName] = useState('');
  const [customRouteDetail, setCustomRouteDetail] = useState('');
  const [finishError, setFinishError] = useState('');

  const gpsAnchorRef = useRef<{lat: number; lng: number} | null>(null);

  const recommendedTrails: SelectableTrail[] = useMemo(() => {
    const userTrails: SelectableTrail[] = mapSpots
      .filter((s) => s.category === 'trail')
      .map((spot) => {
        const path =
          spot.routePath && spot.routePath.length >= 2
            ? spot.routePath
            : getRoutePathForLog({
                id: spot.id,
                date: spot.createdAt,
                routeName: spot.name,
              });
        const dist = spot.distanceKm ?? estimateRouteDistanceKm(path);
        return {
          id: spot.id,
          name: spot.name,
          distanceKm: dist,
          detail: spot.detail || `${dist.toFixed(1)}km · 추천 산책 경로`,
          guidanceSteps: [
            `${spot.name} 출발 지점에서 산책을 시작해요.`,
            spot.memo || spot.detail || '안내된 선을 따라 반려견과 여유롭게 걸어요.',
            '도착 지점까지 안전하게 완주한 뒤 기록을 저장하세요.',
          ],
          routePath: path,
          isUserRecommended: true,
        };
      });

    const presets: SelectableTrail[] = RECOMMENDED_TRAIL_PRESETS.map(
      (p: RecommendedTrailPreset) => ({
        ...p,
        isUserRecommended: false,
      }),
    );

    return [...userTrails, ...presets];
  }, [mapSpots]);

  // Reset modal state whenever opened (supports launching directly into tailored preset trail)
  useEffect(() => {
    if (!isOpen) return;
    setSelectedDogIds(dogs.length > 0 ? dogs.map((d) => d.id) : []);
    setElapsedSeconds(0);
    setIsPaused(false);
    setWalkStartTime(getCurrentTimeHHMM());
    setFreePath([{x: 48, y: 52}]);
    setCurrentCoords({
      lat: SEOUL_CITY_HALL_COORDS.lat,
      lng: SEOUL_CITY_HALL_COORDS.lng,
      isLiveGps: false,
      label: 'GPS 위치 확인 중...',
    });
    setMemo('');
    setRecommendThisRoute(false);
    setCustomRouteName('');
    setCustomRouteDetail('');
    setFinishError('');
    gpsAnchorRef.current = null;

    if (initialPresetTrail) {
      setMode('guided');
      setSelectedTrail({
        ...initialPresetTrail,
        isUserRecommended: false,
      });
      setStep('walking');
    } else {
      setMode('guided');
      setSelectedTrail(null);
      setStep('select');
    }
  }, [isOpen, dogs, initialPresetTrail]);

  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Stopwatch timer during walking step
  useEffect(() => {
    if (!isOpen || step !== 'walking' || isPaused) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, step, isPaused]);

  // Real Smartphone Browser GPS tracking for Free Walk ('직접 산책') with Seoul City Hall fallback
  useEffect(() => {
    if (!isOpen || step !== 'walking' || mode !== 'free' || isPaused) return;

    let cancelled = false;

    void getBrowserGpsCoords(6000).then(async (initial) => {
      if (cancelled) return;
      let label = initial.label;
      if (initial.isLiveGps) {
        const area = await reverseGeocodeArea(initial.lat, initial.lng);
        if (cancelled) return;
        label = area ? `현위치 · ${area.fullLabel || area.shortArea}` : '현재 내 동네';
      }
      setCurrentCoords({...initial, label});
      if (initial.isLiveGps && !gpsAnchorRef.current) {
        gpsAnchorRef.current = {lat: initial.lat, lng: initial.lng};
      }
    });

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return () => {
        cancelled = true;
      };
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (cancelled) return;
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;

        setCurrentCoords((prev) => ({
          lat,
          lng,
          isLiveGps: true,
          label: prev.isLiveGps && prev.label !== 'GPS 위치 확인 중...' ? prev.label : '현재 내 동네',
        }));

        void reverseGeocodeArea(lat, lng).then((area) => {
          if (cancelled || !area) return;
          setCurrentCoords((prev) => ({
            ...prev,
            label: `현위치 · ${area.fullLabel || area.shortArea}`,
          }));
        });

        if (!gpsAnchorRef.current) {
          gpsAnchorRef.current = {lat, lng};
          return;
        }

        // Convert real GPS lat/lng movement delta into map canvas coordinates
        const dLat = (pos.coords.latitude - gpsAnchorRef.current.lat) * 18000;
        const dLng = (pos.coords.longitude - gpsAnchorRef.current.lng) * 18000;
        const nextX = Math.min(90, Math.max(10, Math.round(48 + dLng)));
        const nextY = Math.min(86, Math.max(14, Math.round(52 - dLat)));

        setFreePath((prev) => {
          const last = prev[prev.length - 1];
          if (!last) return [{x: nextX, y: nextY}];
          const dist = Math.hypot(nextX - last.x, nextY - last.y);
          if (dist < 1.5) return prev;
          return [...prev, {x: nextX, y: nextY}];
        });
      },
      () => {
        if (cancelled) return;
        setCurrentCoords({
          lat: SEOUL_CITY_HALL_COORDS.lat,
          lng: SEOUL_CITY_HALL_COORDS.lng,
          isLiveGps: false,
          label: `위치 권한 거부 · 기본 위치: ${SEOUL_CITY_HALL_COORDS.label}`,
        });
      },
      {enableHighAccuracy: true, maximumAge: 3000, timeout: 8000},
    );

    return () => {
      cancelled = true;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [isOpen, step, mode, isPaused]);

  if (!isOpen) return null;

  const toggleDog = (dogId: string) => {
    setSelectedDogIds((prev) =>
      prev.includes(dogId) ? prev.filter((id) => id !== dogId) : [...prev, dogId],
    );
  };

  const startGuidedWalk = (trail: SelectableTrail) => {
    setMode('guided');
    setSelectedTrail(trail);
    setElapsedSeconds(0);
    setIsPaused(false);
    setWalkStartTime(getCurrentTimeHHMM());
    setStep('walking');
  };

  const startFreeWalk = () => {
    setMode('free');
    setSelectedTrail(null);
    setFreePath([{x: 48, y: 52}]);
    gpsAnchorRef.current = null;
    setCurrentCoords({
      lat: SEOUL_CITY_HALL_COORDS.lat,
      lng: SEOUL_CITY_HALL_COORDS.lng,
      isLiveGps: false,
      label: 'GPS 위치 확인 중...',
    });
    setElapsedSeconds(0);
    setIsPaused(false);
    setWalkStartTime(getCurrentTimeHHMM());
    setStep('walking');
  };

  const handleFreeMapTap = (e: MouseEvent<HTMLDivElement>) => {
    if (step !== 'walking' || mode !== 'free') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(90, Math.max(10, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.min(86, Math.max(14, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    setFreePath((prev) => [...prev, {x, y}]);
  };

  const handleFinishWalkClick = () => {
    setIsPaused(true);
    setFinishError('');
    if (mode === 'free') {
      const dist = estimateRouteDistanceKm(freePath);
      setCustomRouteName('');
      setCustomRouteDetail(`${dist.toFixed(1)}km · 직접 걸은 나만의 산책 코스`);
    }
    setStep('finish');
  };

  const handleSubmitCompletedWalk = (e: FormEvent) => {
    e.preventDefault();
    const durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60));

    if (mode === 'free' && recommendThisRoute && !customRouteName.trim()) {
      setFinishError('추천 경로로 등록할 코스 이름을 입력해주세요.');
      return;
    }

    const activePath =
      mode === 'guided' && selectedTrail
        ? selectedTrail.routePath
        : freePath.length >= 2
          ? freePath
          : [freePath[0] ?? {x: 48, y: 52}, {x: 54, y: 46}];

    const distanceKm =
      mode === 'guided' && selectedTrail
        ? selectedTrail.distanceKm
        : estimateRouteDistanceKm(activePath);

    const finalRouteName =
      mode === 'guided' && selectedTrail
        ? selectedTrail.name
        : recommendThisRoute && customRouteName.trim()
          ? customRouteName.trim()
          : '직접 산책 코스';

    onCompleteWalk({
      date: getTodayDateString(),
      walkTime: walkStartTime,
      durationMinutes,
      dogIds: selectedDogIds,
      routeName: finalRouteName,
      routeDistanceKm: distanceKm,
      routePath: activePath,
      memo: memo.trim(),
      recommendedTrail:
        mode === 'free' && recommendThisRoute
          ? {
              name: customRouteName.trim(),
              detail:
                customRouteDetail.trim() ||
                `${distanceKm.toFixed(1)}km · 회원 추천 산책 코스`,
              memo: memo.trim() || `${durationMinutes}분 동안 기분 좋게 완주한 산책길이에요.`,
              routePath: activePath,
              distanceKm,
            }
          : undefined,
    });
  };

  // Determine active path & dog marker coordinates for map rendering
  const activePoints =
    mode === 'guided' && selectedTrail ? selectedTrail.routePath : freePath;
  const activeSvgPath = buildSvgRoutePath(activePoints, 800, 380);
  const startPt = activePoints[0] ?? {x: 48, y: 52};

  // For guided mode, gently show the dog marker progressing along route waypoints over time
  const guidedDogIdx =
    mode === 'guided' && activePoints.length > 0
      ? Math.min(
          activePoints.length - 1,
          Math.floor(elapsedSeconds / 15) % activePoints.length,
        )
      : 0;
  const dogMarkerPt =
    mode === 'free'
      ? activePoints[activePoints.length - 1] ?? startPt
      : activePoints[guidedDogIdx] ?? startPt;

  const liveDistanceKm =
    mode === 'guided' && selectedTrail
      ? selectedTrail.distanceKm
      : estimateRouteDistanceKm(freePath);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="walk-session-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#2D2622]/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl bg-[#FFFDF9] rounded-t-3xl sm:rounded-3xl border border-[#EFE7DD] shadow-xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EFE7DD] bg-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#C85A32]">
              {step === 'select'
                ? '산책 모드 선택'
                : step === 'walking'
                  ? mode === 'guided'
                    ? '추천 경로 안내 · 스톱워치'
                    : '직접 산책 · 실시간 위치 경로 기록'
                  : '산책 완료 및 일지 저장'}
            </p>
            <h2
              id="walk-session-title"
              className="text-base sm:text-lg font-bold text-[#2D2622] truncate"
            >
              {step === 'select'
                ? '어떻게 산책을 시작할까요?'
                : step === 'walking'
                  ? mode === 'guided'
                    ? selectedTrail?.name || '추천 산책 경로'
                    : '내 발걸음 따라 실시간 산책 중'
                  : '오늘의 산책을 잘 마쳤어요!'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="산책 팝업 닫기"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FBF8F4] text-[#574D46] hover:bg-[#EFE7DD] flex items-center justify-center shrink-0 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:pb-6 space-y-4">
          {/* STEP 1: Select Recommended Route or Free Walk */}
          {step === 'select' && (
            <div className="space-y-4">
              {dogs.length > 0 && (
                <div className="bg-white rounded-2xl border border-[#EFE7DD] p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-[#574D46]">함께 산책할 아이</p>
                  <div className="flex flex-wrap gap-2">
                    {dogs.map((dog) => {
                      const active = selectedDogIds.includes(dog.id);
                      return (
                        <button
                          key={dog.id}
                          type="button"
                          onClick={() => toggleDog(dog.id)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                            active
                              ? 'bg-[#FFF3EB] border-[#E87A54] text-[#B9522F]'
                              : 'bg-[#FBF8F4] border-[#EFE7DD] text-[#6B6058]'
                          }`}
                        >
                          <DogAvatar
                            name={dog.name}
                            size={dog.size}
                            breed={dog.breed}
                            character={dog.character}
                            avatarMode={dog.avatarMode}
                            photoUrl={dog.photoUrl}
                            dimension="sm"
                          />
                          <span>{dog.name}</span>
                          {active && <Check size={13} aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Option A: Direct / Free Walk */}
              <button
                type="button"
                onClick={startFreeWalk}
                className="w-full text-left rounded-3xl border border-[#F0C8B2] bg-gradient-to-br from-[#FFF4EA] via-[#FFF9F3] to-[#F2F8F3] hover:border-[#E87A54] transition-all p-4 sm:p-5 flex items-center justify-between gap-4 group"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-[#F2DFCD] flex items-center justify-center text-2xl shrink-0">
                    <span role="img" aria-label="강아지">
                      🐶
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm sm:text-base font-bold text-[#2D2622]">
                        직접 산책 시작하기
                      </span>
                      <span className="text-[11px] font-bold text-[#C85A32]">
                        · 실시간 경로 기록
                      </span>
                    </div>
                    <p className="text-xs text-[#574D46] mt-1 leading-relaxed">
                      시작과 동시에 강아지 아이콘이 내 현위치에 표시되고, 걸어온 이동 경로가 지도 위에 자동으로 그려져요.
                    </p>
                  </div>
                </div>
                <div className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#E87A54] text-white text-xs font-semibold group-hover:bg-[#D96943] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1">
                  <Navigation size={13} aria-hidden="true" />
                  <span>바로 시작</span>
                </div>
              </button>

              {/* Option B: Recommended Routes List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#2D2622] flex items-center gap-1.5">
                    <Route size={15} className="text-[#356F4B]" aria-hidden="true" />
                    <span>추천 경로 선택 ({recommendedTrails.length})</span>
                  </h3>
                  <span className="text-[11px] text-[#7A6F67]">
                    선택 시 경로 안내도 & 스톱워치 시작
                  </span>
                </div>

                <div className="space-y-2.5">
                  {recommendedTrails.map((trail) => (
                    <button
                      key={trail.id}
                      type="button"
                      onClick={() => startGuidedWalk(trail)}
                      className="w-full text-left bg-white rounded-2xl border border-[#EFE7DD] hover:border-[#356F4B] transition-colors p-3.5 flex items-center justify-between gap-3 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Mini Route Preview SVG */}
                        <div className="w-16 h-12 rounded-xl bg-[#F4EFE6] border border-[#EFE7DD] overflow-hidden shrink-0">
                          <svg viewBox="0 0 800 380" className="w-full h-full" aria-hidden="true">
                            <rect width="800" height="380" fill="#F4EFE6" />
                            <path d="M40,40 Q180,20 260,110 T310,270 Q170,310 50,230 Z" fill="#E3EFE4" />
                            <path d="M520,30 Q690,10 760,130 T670,330 Q530,310 490,190 Z" fill="#E8F1EB" />
                            <path
                              d={buildSvgRoutePath(trail.routePath, 800, 380)}
                              fill="none"
                              stroke="#E87A54"
                              strokeWidth="22"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-[#2D2622] truncate">
                              {trail.name}
                            </span>
                            {trail.isUserRecommended && (
                              <span className="text-[11px] font-semibold text-[#356F4B]">
                                · 내가 추천한 경로
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#6B6058] mt-0.5 truncate">{trail.detail}</p>
                        </div>
                      </div>

                      <span className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#EEF6F0] text-[#2E6A47] group-hover:bg-[#356F4B] group-hover:text-white transition-colors text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1">
                        <Compass size={13} aria-hidden="true" />
                        <span>경로 안내</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Active Walking Screen (Guided Map OR Free Live Tracking + Stopwatch) */}
          {step === 'walking' && (
            <div className="space-y-4">
              {/* Live Map Canvas */}
              <div
                onClick={handleFreeMapTap}
                className={`relative rounded-2xl border border-[#EFE7DD] overflow-hidden bg-[#F4EFE6] ${
                  mode === 'free' ? 'cursor-crosshair' : ''
                }`}
              >
                <svg
                  viewBox="0 0 800 380"
                  className="w-full h-56 sm:h-68 block"
                  role="img"
                  aria-label={mode === 'guided' ? '추천 산책 경로 안내도' : '실시간 이동 경로 지도'}
                  preserveAspectRatio="xMidYMid slice"
                >
                  <rect width="800" height="380" fill="#F4EFE6" />
                  <path d="M40,40 Q180,20 260,110 T310,270 Q170,310 50,230 Z" fill="#E3EFE4" />
                  <path d="M520,30 Q690,10 760,130 T670,330 Q530,310 490,190 Z" fill="#E8F1EB" />
                  <path
                    d="M-20,295 C140,250 240,330 410,275 C560,225 680,270 820,200"
                    fill="none"
                    stroke="#D5E7F5"
                    strokeWidth="28"
                    strokeLinecap="round"
                  />
                  <path
                    d="M80,105 L320,150 L520,110 L710,155"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M230,20 L290,350"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="10"
                    strokeLinecap="round"
                  />
                  <path
                    d="M490,30 L450,360"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="10"
                    strokeLinecap="round"
                  />

                  <text x="148" y="138" fontSize="13" fontWeight="600" fill="#5A8363" opacity="0.8">
                    햇살 공원
                  </text>
                  <text x="580" y="132" fontSize="13" fontWeight="600" fill="#5A8363" opacity="0.8">
                    작은 숲길
                  </text>
                  <text x="365" y="305" fontSize="13" fontWeight="600" fill="#4A7EA8" opacity="0.85">
                    동네 천변길
                  </text>

                  {/* Route Halo + Drawn Line */}
                  {activePoints.length >= 2 && (
                    <>
                      <path
                        d={activeSvgPath}
                        fill="none"
                        stroke={mode === 'guided' ? '#CFE5D6' : '#FFD9C8'}
                        strokeWidth="14"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d={activeSvgPath}
                        fill="none"
                        stroke={mode === 'guided' ? '#356F4B' : '#E87A54'}
                        strokeWidth="6"
                        strokeDasharray={mode === 'guided' ? '12 8' : undefined}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </>
                  )}

                  {/* Start Point (출발) */}
                  <g
                    transform={`translate(${(startPt.x / 100) * 800}, ${(startPt.y / 100) * 380})`}
                  >
                    <circle r="11" fill="#356F4B" stroke="#FFFFFF" strokeWidth="3" />
                    <circle r="3.5" fill="#FFFFFF" />
                  </g>

                  {/* End Marker for Guided Mode */}
                  {mode === 'guided' && activePoints.length >= 2 && (
                    <g
                      transform={`translate(${(activePoints[activePoints.length - 1].x / 100) * 800}, ${(activePoints[activePoints.length - 1].y / 100) * 380})`}
                    >
                      <circle r="11" fill="#E87A54" stroke="#FFFFFF" strokeWidth="3" />
                      <circle r="3.5" fill="#FFFFFF" />
                    </g>
                  )}
                </svg>

                {/* Dog Emoji Current Position Marker */}
                <div
                  style={{left: `${dogMarkerPt.x}%`, top: `${dogMarkerPt.y}%`}}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-all duration-500 ease-out z-20 flex flex-col items-center"
                >
                  <div className="w-10 h-10 rounded-full bg-white border-2 border-[#E87A54] shadow-md flex items-center justify-center text-xl leading-none">
                    <span role="img" aria-label="내 강아지 현위치">
                      🐶
                    </span>
                  </div>
                  <span className="mt-0.5 px-1.5 py-0.5 rounded-md bg-[#2D2622] text-white text-[10px] font-bold whitespace-nowrap">
                    현위치
                  </span>
                </div>

                {/* Top Overlay Pill */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                  <div className="bg-white/92 backdrop-blur-sm px-3 py-1.5 rounded-xl border border-[#EFE7DD] text-[11px] font-semibold text-[#4A4039] flex items-center gap-1.5 truncate tabular-nums">
                    <LocateFixed
                      size={13}
                      className={
                        mode === 'free'
                          ? currentCoords.isLiveGps
                            ? 'text-[#356F4B] shrink-0'
                            : 'text-[#E87A54] shrink-0'
                          : 'text-[#356F4B] shrink-0'
                      }
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {mode === 'guided'
                        ? `${selectedTrail?.name} 안내 중 · 출발(초록) → 도착(주황)`
                        : currentCoords.label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Stopwatch & Distance Panel */}
              <div className="bg-white rounded-3xl border border-[#EFE7DD] p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#FFF6EE] rounded-2xl border border-[#F3DEC9] p-3.5 text-center">
                    <p className="text-[11px] font-semibold text-[#A45B37] flex items-center justify-center gap-1">
                      <Timer size={13} aria-hidden="true" />
                      <span>산책 스톱워치</span>
                    </p>
                    <p className="text-3xl sm:text-4xl font-bold text-[#2D2622] tabular-nums mt-1 tracking-tight">
                      {formatStopwatch(elapsedSeconds)}
                    </p>
                  </div>

                  <div className="bg-[#F1F7F3] rounded-2xl border border-[#DAE9DF] p-3.5 text-center">
                    <p className="text-[11px] font-semibold text-[#356F4B] flex items-center justify-center gap-1">
                      <Route size={13} aria-hidden="true" />
                      <span>{mode === 'guided' ? '코스 거리' : '이동 거리'}</span>
                    </p>
                    <p className="text-3xl sm:text-4xl font-bold text-[#2D2622] tabular-nums mt-1 tracking-tight">
                      {liveDistanceKm.toFixed(1)}
                      <span className="text-base font-semibold text-[#574D46] ml-0.5">km</span>
                    </p>
                  </div>
                </div>

                {/* Controls */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setIsPaused((prev) => !prev)}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm font-semibold text-[#2D2622] hover:bg-[#EFE7DD] transition-colors flex items-center justify-center gap-2"
                  >
                    {isPaused ? (
                      <>
                        <Play size={16} fill="currentColor" aria-hidden="true" />
                        <span>계속 걷기</span>
                      </>
                    ) : (
                      <>
                        <Pause size={16} aria-hidden="true" />
                        <span>잠시 쉬기</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleFinishWalkClick}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors flex items-center justify-center gap-2"
                  >
                    <Flag size={16} aria-hidden="true" />
                    <span>산책 끝내기</span>
                  </button>
                </div>
              </div>

              {/* Guided Trail Step-by-Step Guidance */}
              {mode === 'guided' && selectedTrail && (
                <div className="bg-white rounded-2xl border border-[#EFE7DD] p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#2D2622] flex items-center gap-1.5">
                    <Compass size={14} className="text-[#356F4B]" aria-hidden="true" />
                    <span>추천 경로 안내도</span>
                  </p>
                  <ol className="space-y-1.5">
                    {selectedTrail.guidanceSteps.map((stepText, idx) => (
                      <li
                        key={stepText}
                        className="text-xs text-[#4A4039] flex items-start gap-2 leading-relaxed"
                      >
                        <span className="w-5 h-5 rounded-full bg-[#EEF6F0] text-[#2E6A47] font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          {idx + 1}
                        </span>
                        <span>{stepText}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {mode === 'free' && (
                <p className="text-[11px] text-[#7A6F67] text-center">
                  {currentCoords.isLiveGps
                    ? `${currentCoords.label} 기준으로 이동 경로가 자동 기록되며, 지도 터치로 경유지도 추가할 수 있어요.`
                    : `위치 권한 거부 시 기본 위치(서울 중구 태평로1가)로 표시돼요. 지도를 터치해 경로를 직접 찍어 기록할 수도 있어요.`}
                </p>
              )}
            </div>
          )}

          {/* STEP 3: Finish Walk + Save Log + '이번 산책 경로 추천하기' (for Free Walk) */}
          {step === 'finish' && (
            <form onSubmit={handleSubmitCompletedWalk} className="space-y-4">
              {/* Summary Banner */}
              <div className="bg-gradient-to-br from-[#FFF6EE] to-[#F1F8F3] rounded-2xl border border-[#F2DFCD] p-4 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#C85A32]">
                    {mode === 'guided' ? selectedTrail?.name : '직접 산책 완주'}
                  </p>
                  <p className="text-lg font-bold text-[#2D2622] tabular-nums">
                    총 {Math.max(1, Math.round(elapsedSeconds / 60))}분 ({formatStopwatch(elapsedSeconds)}) ·{' '}
                    {liveDistanceKm.toFixed(1)}km
                  </p>
                </div>
                <div className="w-20 h-14 rounded-xl bg-white border border-[#EFE7DD] overflow-hidden shrink-0">
                  <svg viewBox="0 0 800 380" className="w-full h-full" aria-hidden="true">
                    <rect width="800" height="380" fill="#F4EFE6" />
                    {activePoints.length >= 2 && (
                      <path
                        d={activeSvgPath}
                        fill="none"
                        stroke="#E87A54"
                        strokeWidth="22"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </svg>
                </div>
              </div>

              {/* Recommend This Route Option ONLY for Direct/Free Walk users */}
              {mode === 'free' && (
                <div className="bg-white rounded-2xl border border-[#DAE9DF] p-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      setRecommendThisRoute((prev) => !prev);
                      setFinishError('');
                    }}
                    aria-pressed={recommendThisRoute}
                    className="w-full flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                          recommendThisRoute
                            ? 'bg-[#356F4B] text-white'
                            : 'bg-[#EEF6F0] text-[#356F4B]'
                        }`}
                      >
                        <Sparkles size={18} aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#2D2622]">
                          이번 산책 경로 추천하기
                        </p>
                        <p className="text-xs text-[#6B6058] mt-0.5">
                          방금 걸은 이동 경로를 추천 산책로 목록에 바로 업데이트해요
                        </p>
                      </div>
                    </div>

                    <div
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        recommendThisRoute
                          ? 'bg-[#356F4B] border-[#356F4B] text-white'
                          : 'bg-[#FBF8F4] border-[#D4C7B9]'
                      }`}
                    >
                      {recommendThisRoute && <Check size={14} aria-hidden="true" />}
                    </div>
                  </button>

                  {recommendThisRoute && (
                    <div className="pt-2 border-t border-[#EEF4F0] space-y-3">
                      <div>
                        <label
                          htmlFor="recommend-route-name"
                          className="block text-xs font-medium text-[#574D46] mb-1"
                        >
                          추천 경로 이름
                        </label>
                        <input
                          id="recommend-route-name"
                          type="text"
                          placeholder="예: 우리 동네 벚꽃 공원 산책길"
                          value={customRouteName}
                          onChange={(e) => setCustomRouteName(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#356F4B]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="recommend-route-detail"
                          className="block text-xs font-medium text-[#574D46] mb-1"
                        >
                          코스 특징 한 줄 소개
                        </label>
                        <input
                          id="recommend-route-detail"
                          type="text"
                          placeholder="예: 1.8km · 그늘이 많고 강아지가 걷기 편해요"
                          value={customRouteDetail}
                          onChange={(e) => setCustomRouteDetail(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#356F4B]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Optional Walk Memo */}
              <div>
                <label
                  htmlFor="finish-walk-memo"
                  className="block text-xs font-medium text-[#6B6058] mb-1.5"
                >
                  오늘 산책 메모 (선택)
                </label>
                <textarea
                  id="finish-walk-memo"
                  rows={2}
                  placeholder="오늘 산책에서 기억에 남는 순간을 남겨보세요."
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5D9CB] text-sm text-[#2D2622] placeholder:text-[#A3968B] focus:outline-none focus:border-[#E87A54] resize-none"
                />
              </div>

              {finishError && <p className="text-xs font-medium text-[#C04224]">{finishError}</p>}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsPaused(false);
                    setStep('walking');
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm font-medium text-[#574D46] hover:bg-[#EFE7DD]"
                >
                  계속 걷기
                </button>

                <button
                  type="submit"
                  data-sound="none"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors flex items-center gap-1.5"
                >
                  <MapPin size={15} aria-hidden="true" />
                  <span>
                    {mode === 'free' && recommendThisRoute
                      ? '일지 저장 & 추천 경로 등록'
                      : '산책 일지 저장하기'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
