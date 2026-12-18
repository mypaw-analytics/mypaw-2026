import {
  Award,
  Calendar,
  Camera,
  Check,
  Clock,
  Flag,
  Flame,
  Heart,
  ImagePlus,
  MapPin,
  Maximize2,
  Play,
  Route,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {ChangeEvent, useCallback, useEffect, useRef, useState} from 'react';
import {DogProfile, WalkFeedPost, WalkLog} from '../types';
import {ChallengeBadge} from '../utils/badges';
import {
  KakaoCustomOverlayInstance,
  KakaoMapInstance,
  KakaoMapsNamespace,
  KakaoPolylineInstance,
  loadKakaoMapsSdk,
} from '../utils/petPlacesService';
import {
  buildSvgRoutePath,
  estimateRouteDistanceKm,
  getRoutePathForLog,
} from '../utils/routePath';
import {compressImageFile} from '../utils/storage';
import {useBackHandler} from '../utils/backHistory';
import {
  EmotionalWalkCardData,
  formatKoreanCardDate,
} from '../utils/walkCardCanvas';
import {DogAvatar} from './DogAvatar';
import {EmotionalWalkCardModal} from './EmotionalWalkCardModal';
import {animatePolylineDraw, routeHeadDotHtml} from '../utils/routeAnimation';
import {CountUp} from './CountUp';
import {useCardExpand} from '../utils/useCardExpand';

interface WalkRouteDetailModalProps {
  log: WalkLog | null;
  logs: WalkLog[];
  dogs: DogProfile[];
  badges: ChallengeBadge[];
  streakDays: number;
  nickname: string;
  onClose: () => void;
  onUpdateLog: (id: string, updates: Partial<WalkLog>) => void;
  onAddFeedPost: (post: Omit<WalkFeedPost, 'id' | 'createdAt' | 'likes' | 'likedByMe'>) => void;
  onNavigateToFeed: () => void;
}

export function WalkRouteDetailModal({
  log,
  logs,
  dogs,
  badges,
  streakDays,
  nickname,
  onClose,
  onUpdateLog,
  onAddFeedPost,
  onNavigateToFeed,
}: WalkRouteDetailModalProps) {
  const [replaySeed, setReplaySeed] = useState(0);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [sharedToFeed, setSharedToFeed] = useState(false);
  const [showEmotionalCard, setShowEmotionalCard] = useState(false);
  const [kakaoMiniFailed, setKakaoMiniFailed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const miniMapContainerRef = useRef<HTMLDivElement | null>(null);
  const miniMapRef = useRef<KakaoMapInstance | null>(null);
  const miniKakaoMapsRef = useRef<KakaoMapsNamespace | null>(null);
  const miniPolylinesRef = useRef<KakaoPolylineInstance[]>([]);
  const stopRouteAnimRef = useRef<(() => void) | null>(null);
  const miniOverlaysRef = useRef<KakaoCustomOverlayInstance[]>([]);

  const hasRealGpsCoords = Boolean(log?.pathCoords && log.pathCoords.length > 0);

  const {rootRef, requestClose} = useCardExpand(Boolean(log), onClose);
  useBackHandler(Boolean(log), requestClose, 'route-detail');
  useBackHandler(
    Boolean(log) && showEmotionalCard,
    () => setShowEmotionalCard(false),
    'emotional-card',
  );

  const fitMiniMapBounds = useCallback(
    (
      map: KakaoMapInstance,
      kakaoMaps: KakaoMapsNamespace,
      coords: Array<{lat: number; lng: number}>,
    ) => {
      if (coords.length === 0) return;
      if (coords.length === 1) {
        map.setCenter(new kakaoMaps.LatLng(coords[0].lat, coords[0].lng));
        map.setLevel(4);
        return;
      }
      const bounds = new kakaoMaps.LatLngBounds();
      coords.forEach((pt) => {
        bounds.extend(new kakaoMaps.LatLng(pt.lat, pt.lng));
      });
      map.setBounds(bounds, 44, 44, 44, 44);
    },
    [],
  );

  useEffect(() => {
    if (!log) return;
    setReplaySeed((prev) => prev + 1);
    setPhotoError('');
    setSharedToFeed(false);
    setShowEmotionalCard(false);
    setKakaoMiniFailed(false);
  }, [log?.id]);

  // Render Kakao mini map when log has real recorded GPS pathCoords
  useEffect(() => {
    const coords = log?.pathCoords;
    if (!log || !coords || coords.length === 0) return;
    const container = miniMapContainerRef.current;
    if (!container) return;

    let cancelled = false;

    void (async () => {
      try {
        const kakaoMaps = await loadKakaoMapsSdk();
        if (cancelled || !miniMapContainerRef.current) return;

        miniKakaoMapsRef.current = kakaoMaps;
        const firstLatLng = new kakaoMaps.LatLng(coords[0].lat, coords[0].lng);
        const map = new kakaoMaps.Map(miniMapContainerRef.current, {
          center: firstLatLng,
          level: 4,
        });
        miniMapRef.current = map;

        const pathLatLngs = coords.map(
          (pt) => new kakaoMaps.LatLng(pt.lat, pt.lng),
        );

        if (pathLatLngs.length >= 2) {
          const haloLine = new kakaoMaps.Polyline({
            map,
            path: pathLatLngs,
            strokeWeight: 9,
            strokeColor: '#FFFFFF',
            strokeOpacity: 0.85,
            strokeStyle: 'solid',
          });
          const mainLine = new kakaoMaps.Polyline({
            map,
            path: pathLatLngs,
            strokeWeight: 5,
            strokeColor: '#EA580C',
            strokeOpacity: 0.96,
            strokeStyle: 'solid',
          });
          miniPolylinesRef.current = [haloLine, mainLine];
        }

        const startOverlay = new kakaoMaps.CustomOverlay({
          position: pathLatLngs[0],
          content:
            '<div style="padding:3px 8px;border-radius:9999px;background:#356F4B;color:#FFFFFF;font-size:10px;font-weight:700;border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.22);white-space:nowrap;">출발</div>',
          xAnchor: 0.5,
          yAnchor: 1.4,
          zIndex: 10,
          map,
        });

        // '도착' 표시는 경로가 끝까지 그려진 뒤에 나타나요
        const endOverlay =
          pathLatLngs.length >= 2
            ? new kakaoMaps.CustomOverlay({
                position: pathLatLngs[pathLatLngs.length - 1],
                content:
                  '<div style="padding:3px 8px;border-radius:9999px;background:#EA580C;color:#FFFFFF;font-size:10px;font-weight:700;border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.22);white-space:nowrap;">도착</div>',
                xAnchor: 0.5,
                yAnchor: 1.4,
                zIndex: 12,
              })
            : null;
        // 선 끝을 따라 출발점에서 도착점까지 움직이는 점
        const headOverlay =
          pathLatLngs.length >= 2
            ? new kakaoMaps.CustomOverlay({
                position: pathLatLngs[0],
                content: routeHeadDotHtml(),
                xAnchor: 0.5,
                yAnchor: 0.5,
                zIndex: 11,
                map,
              })
            : null;

        miniOverlaysRef.current = [startOverlay, endOverlay, headOverlay].filter(
          (ov): ov is KakaoCustomOverlayInstance => ov !== null,
        );

        window.setTimeout(() => {
          if (!cancelled) {
            map.relayout();
            fitMiniMapBounds(map, kakaoMaps, coords);
            if (pathLatLngs.length >= 2) {
              stopRouteAnimRef.current = animatePolylineDraw(
                kakaoMaps,
                miniPolylinesRef.current,
                coords,
                {
                  head: headOverlay,
                  delay: 150,
                  onDone: () => {
                    if (!cancelled) endOverlay?.setMap(map);
                  },
                },
              );
            }
          }
        }, 80);
      } catch {
        if (!cancelled) {
          setKakaoMiniFailed(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      stopRouteAnimRef.current?.();
      stopRouteAnimRef.current = null;
      miniPolylinesRef.current.forEach((line) => line.setMap(null));
      miniPolylinesRef.current = [];
      miniOverlaysRef.current.forEach((ov) => ov.setMap(null));
      miniOverlaysRef.current = [];
      miniMapRef.current = null;
    };
  }, [log, fitMiniMapBounds]);

  useEffect(() => {
    if (!log || showEmotionalCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [log, showEmotionalCard, onClose]);

  if (!log) return null;

  const points = getRoutePathForLog(log);
  const svgPath = buildSvgRoutePath(points, 800, 380);
  const startPoint = points[0];
  const endPoint = points[points.length - 1];
  const distanceKm = log.routeDistanceKm ?? estimateRouteDistanceKm(points);
  const paceMinPerKm =
    distanceKm > 0 ? Math.round((log.durationMinutes / distanceKm) * 10) / 10 : null;
  const walkDogs = dogs.filter((d) => log.dogIds.includes(d.id));

  // Aggregate daily totals across all walks logged on log.date
  const sameDayLogs = logs.filter((item) => item.date === log.date);
  const dayLogs = sameDayLogs.length > 0 ? sameDayLogs : [log];
  const dayTotalMinutes = dayLogs.reduce((sum, item) => sum + item.durationMinutes, 0);
  const dayTotalDistanceKm =
    Math.round(
      dayLogs.reduce((sum, item) => {
        const pts = getRoutePathForLog(item);
        return sum + (item.routeDistanceKm ?? estimateRouteDistanceKm(pts));
      }, 0) * 10,
    ) / 10;

  const dayDogIds = Array.from(new Set(dayLogs.flatMap((item) => item.dogIds)));
  const dayDogs = dogs.filter((d) => dayDogIds.includes(d.id));
  const dogNamesText =
    dayDogs.length > 0
      ? dayDogs.map((d) => d.name).join(', ')
      : walkDogs.length > 0
        ? walkDogs.map((d) => d.name).join(', ')
        : '우리 반려견';
  const unlockedBadges = badges.filter((b) => b.unlocked);

  const emotionalCardData: EmotionalWalkCardData = {
    date: log.date,
    formattedDate: formatKoreanCardDate(log.date),
    dogNamesText,
    routeTitle: log.routeName || '오늘의 동네 산책길',
    totalMinutes: dayTotalMinutes,
    totalDistanceKm: dayTotalDistanceKm,
    walkCountThatDay: dayLogs.length,
    streakDays,
    memo: log.memo,
    photoUrl: log.photoUrl ?? dayLogs.find((item) => item.photoUrl)?.photoUrl,
    routePoints: points,
    unlockedBadges,
  };

  const handlePhotoSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setPhotoError('');
    try {
      const dataUrl = await compressImageFile(file, 720);
      onUpdateLog(log.id, {photoUrl: dataUrl});
      setSharedToFeed(false);
    } catch {
      setPhotoError('사진을 불러오는 중 문제가 발생했어요. 다른 이미지를 선택해주세요.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleShareToFeed = () => {
    if (!log.photoUrl) {
      setPhotoError('먼저 산책 중 찍은 사진을 한 장 추가해주세요.');
      return;
    }

    const dogSummary =
      walkDogs.length > 0
        ? walkDogs.map((d) => `${d.name} (${d.breed})`).join(', ')
        : '우리 강아지';

    const caption = log.memo?.trim()
      ? `${log.memo.trim()} (${log.durationMinutes}분 · ${distanceKm.toFixed(1)}km 산책)`
      : `${log.routeName || '동네 산책길'}에서 ${log.durationMinutes}분(${distanceKm.toFixed(1)}km) 즐겁게 산책했어요!`;

    onAddFeedPost({
      authorName: nickname.trim() || '산책 메이트',
      dogName: dogSummary,
      photoUrl: log.photoUrl,
      locationName: log.routeName || '오늘의 동네 산책길',
      mapX: endPoint ? Math.min(86, Math.max(14, Math.round(endPoint.x))) : 50,
      mapY: endPoint ? Math.min(82, Math.max(18, Math.round(endPoint.y))) : 50,
      caption,
      isMine: true,
    });
    setSharedToFeed(true);
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="route-detail-title"
      onClick={requestClose}
      className="fixed inset-0 z-50 bg-[#2D2622]/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl bg-[#FFFDF9] rounded-t-3xl sm:rounded-3xl border border-[#EFE7DD] shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Top Modal Header */}
        <div className="px-5 py-4 border-b border-[#EFE7DD] flex items-center justify-between gap-3 bg-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#7A6F67] tabular-nums">
              <Calendar size={13} className="text-[#E87A54] shrink-0" aria-hidden="true" />
              <span className="font-semibold text-[#2D2622]">{log.date}</span>
              {log.walkTime && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{log.walkTime} 출발</span>
                </>
              )}
            </div>
            <h2
              id="route-detail-title"
              className="text-base sm:text-lg font-bold text-[#2D2622] mt-0.5 truncate"
            >
              {log.routeName || '동네 산책 코스'}
            </h2>
          </div>

          <button
            type="button"
            onClick={requestClose}
            aria-label="산책 경로 상세 닫기"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FBF8F4] text-[#574D46] hover:bg-[#EFE7DD] flex items-center justify-center shrink-0 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Interactive Neighborhood Route Map (Real Kakao GPS Mini-Map when pathCoords saved, else SVG fallback) */}
          {hasRealGpsCoords && !kakaoMiniFailed ? (
            <div className="relative rounded-2xl border border-[#EFE7DD] overflow-hidden bg-[#EFEAE2]">
              <div ref={miniMapContainerRef} className="w-full h-56 sm:h-64" />
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-10">
                <div className="bg-white/94 backdrop-blur-sm px-3 py-1.5 rounded-xl border border-[#EFE7DD] text-[11px] font-semibold text-[#4A4039] flex items-center gap-2.5 shadow-xs">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#356F4B] inline-block" />
                    출발
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C] inline-block" />
                    도착
                  </span>
                  <span className="text-[#8E8279] tabular-nums">
                    GPS {log.pathCoords?.length ?? 0}점
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (
                      miniMapRef.current &&
                      miniKakaoMapsRef.current &&
                      log.pathCoords
                    ) {
                      fitMiniMapBounds(
                        miniMapRef.current,
                        miniKakaoMapsRef.current,
                        log.pathCoords,
                      );
                    }
                  }}
                  className="pointer-events-auto min-h-[34px] px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-sm border border-[#EFE7DD] text-xs font-semibold text-[#C85A32] hover:bg-[#FFF3EB] transition-colors flex items-center gap-1 shadow-sm"
                >
                  <Maximize2 size={12} aria-hidden="true" />
                  <span>경로 전체보기</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="relative rounded-2xl border border-[#EFE7DD] overflow-hidden bg-[#F4EFE6]">
            <svg
              viewBox="0 0 800 380"
              className="w-full h-52 sm:h-64 block"
              role="img"
              aria-label={`${log.routeName || '산책'} 이동 경로 지도`}
              preserveAspectRatio="xMidYMid slice"
            >
              {/* Warm Neighborhood Terrain */}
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

              {/* Subtle Neighborhood Labels */}
              <text x="148" y="138" fontSize="13" fontWeight="600" fill="#5A8363" opacity="0.8">
                햇살 공원
              </text>
              <text x="580" y="132" fontSize="13" fontWeight="600" fill="#5A8363" opacity="0.8">
                작은 숲길
              </text>
              <text x="365" y="305" fontSize="13" fontWeight="600" fill="#4A7EA8" opacity="0.85">
                동네 천변길
              </text>

              {/* Soft Halo Under Route Path */}
              <path
                d={svgPath}
                fill="none"
                stroke="#FFD9C8"
                strokeWidth="13"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.85"
              />

              {/* Animated Primary Route Path */}
              <path
                key={replaySeed}
                d={svgPath}
                pathLength={1000}
                fill="none"
                stroke="#E87A54"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pawwalk-route-animate"
              />

              {/* Intermediate Waypoints */}
              {points.slice(1, -1).map((pt, idx) => (
                <circle
                  key={`${pt.x}-${pt.y}-${idx}`}
                  cx={(pt.x / 100) * 800}
                  cy={(pt.y / 100) * 380}
                  r="5.5"
                  fill="#FFFFFF"
                  stroke="#E87A54"
                  strokeWidth="2.5"
                />
              ))}

              {/* Start Marker (출발) */}
              {startPoint && (
                <g transform={`translate(${(startPoint.x / 100) * 800}, ${(startPoint.y / 100) * 380})`}>
                  <circle r="11" fill="#356F4B" stroke="#FFFFFF" strokeWidth="3" />
                  <circle r="3.5" fill="#FFFFFF" />
                </g>
              )}

              {/* End Marker (도착) */}
              {endPoint && (
                <g transform={`translate(${(endPoint.x / 100) * 800}, ${(endPoint.y / 100) * 380})`}>
                  <circle r="12" fill="#E87A54" stroke="#FFFFFF" strokeWidth="3" />
                  <circle r="4" fill="#FFFFFF" />
                </g>
              )}
            </svg>

            {/* Map Top Legend & Replay Control */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
              <div className="bg-white/92 backdrop-blur-sm px-3 py-1.5 rounded-xl border border-[#EFE7DD] text-[11px] font-semibold text-[#4A4039] flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#356F4B] inline-block" />
                  출발
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E87A54] inline-block" />
                  도착
                </span>
                <span className="text-[#8E8279] tabular-nums">경유 {points.length}곳</span>
              </div>

              <button
                type="button"
                onClick={() => setReplaySeed((prev) => prev + 1)}
                className="pointer-events-auto min-h-[36px] px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-sm border border-[#EFE7DD] text-xs font-semibold text-[#C85A32] hover:bg-[#FFF3EB] transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <Play size={12} fill="currentColor" aria-hidden="true" />
                <span>경로 다시 그리기</span>
              </button>
            </div>
          </div>
          )}

          {/* Metrics Row */}
          <div className={`grid gap-2.5 ${log.caloriesBurned !== undefined ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
            <div className="bg-white rounded-2xl border border-[#EFE7DD] p-3 text-center">
              <p className="text-[11px] text-[#7A6F67] flex items-center justify-center gap-1">
                <Clock size={12} className="text-[#E87A54]" aria-hidden="true" />
                <span>산책 시간</span>
              </p>
              <p className="text-base sm:text-lg font-bold text-[#2D2622] mt-0.5 tabular-nums">
                <CountUp value={log.durationMinutes} duration={1100} />분
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#EFE7DD] p-3 text-center">
              <p className="text-[11px] text-[#7A6F67] flex items-center justify-center gap-1">
                <Route size={12} className="text-[#356F4B]" aria-hidden="true" />
                <span>이동 거리</span>
              </p>
              <p className="text-base sm:text-lg font-bold text-[#2D2622] mt-0.5 tabular-nums">
                {distanceKm < 1 ? (
                  <>
                    <CountUp value={Math.round(distanceKm * 1000)} duration={1100} />m
                  </>
                ) : (
                  <>
                    <CountUp value={distanceKm} decimals={2} duration={1100} />km
                  </>
                )}
              </p>
            </div>

            {log.caloriesBurned !== undefined && (
              <div className="bg-white rounded-2xl border border-[#EFE7DD] p-3 text-center">
                <p className="text-[11px] text-[#7A6F67] flex items-center justify-center gap-1">
                  <Flame size={12} className="text-[#D97706]" aria-hidden="true" />
                  <span>소모 칼로리</span>
                </p>
                <p className="text-base sm:text-lg font-bold text-[#2D2622] mt-0.5 tabular-nums">
                  <CountUp value={log.caloriesBurned} duration={1100} />kcal
                </p>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-[#EFE7DD] p-3 text-center">
              <p className="text-[11px] text-[#7A6F67] flex items-center justify-center gap-1">
                <Flag size={12} className="text-[#E87A54]" aria-hidden="true" />
                <span>평균 페이스</span>
              </p>
              <p className="text-base sm:text-lg font-bold text-[#2D2622] mt-0.5 tabular-nums">
                {paceMinPerKm ? `${paceMinPerKm}분/km` : '-'}
              </p>
            </div>
          </div>

          {/* Companion Dogs & Memo */}
          <div className="bg-white rounded-2xl border border-[#EFE7DD] p-4 space-y-3">
            {walkDogs.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#7A6F67]">함께한 아이</span>
                {walkDogs.map((dog) => (
                  <div
                    key={dog.id}
                    className="inline-flex items-center gap-1.5 bg-[#FFF6EE] border border-[#F3DEC9] rounded-xl px-2.5 py-1 text-xs font-semibold text-[#2D2622]"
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
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1">
              <p className="text-xs font-medium text-[#7A6F67] flex items-center gap-1">
                <MapPin size={12} className="text-[#E87A54]" aria-hidden="true" />
                <span>산책 메모</span>
              </p>
              <p className="text-sm text-[#3A302A] leading-relaxed">
                {log.memo || '메모 없이 깔끔하게 산책을 완료했어요.'}
              </p>
            </div>
          </div>

          {/* Walk Photo (1 Photo) & Instant Share to Walk Feed */}
          <section
            aria-label="오늘의 산책 사진 및 피드 공유"
            className="bg-gradient-to-br from-[#FFF8F1] via-white to-[#F2FAF5] rounded-2xl border border-[#EFE7DD] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Camera size={15} className="text-[#E87A54]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#2D2622]">오늘 산책 사진 (1장)</h3>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                className="hidden"
              />

              {log.photoUrl && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white border border-[#E5D9CB] text-xs font-semibold text-[#574D46] hover:border-[#E87A54] transition-colors"
                  >
                    {uploadingPhoto ? '불러오는 중...' : '사진 변경'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateLog(log.id, {photoUrl: undefined});
                      setSharedToFeed(false);
                    }}
                    aria-label="첨부한 산책 사진 삭제"
                    className="min-h-[34px] min-w-[34px] rounded-xl bg-white border border-[#E5D9CB] text-[#8E8279] hover:text-[#C04224] flex items-center justify-center transition-colors"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {!log.photoUrl ? (
              <div className="rounded-2xl border border-dashed border-[#E2D6C8] bg-white/80 p-5 text-center space-y-3">
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-semibold text-[#2D2622]">
                    산책 중 찍은 사진을 1장 추가해 보세요
                  </p>
                  <p className="text-xs text-[#7A6F67]">
                    사진을 올리면 ‘산책 피드’에 바로 공유할 수 있어요.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E87A54] text-white text-xs sm:text-sm font-semibold hover:bg-[#D96943] transition-colors inline-flex items-center gap-1.5"
                  >
                    <ImagePlus size={15} aria-hidden="true" />
                    <span>{uploadingPhoto ? '불러오는 중...' : '산책 사진 1장 추가'}</span>
                  </button>

                  {walkDogs.find((d) => d.photoUrl) && (
                    <button
                      type="button"
                      onClick={() => {
                        const dogWithPhoto = walkDogs.find((d) => d.photoUrl);
                        if (dogWithPhoto?.photoUrl) {
                          onUpdateLog(log.id, {photoUrl: dogWithPhoto.photoUrl});
                          setSharedToFeed(false);
                        }
                      }}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-xs font-semibold text-[#574D46] hover:border-[#E87A54] transition-colors"
                    >
                      반려견 프로필 사진 사용
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#EFE7DD] border border-[#EFE7DD]">
                  <img
                    src={log.photoUrl}
                    alt={`${log.routeName || '산책'} 중 찍은 사진`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>

                {sharedToFeed ? (
                  <div className="rounded-xl bg-[#EEF6F0] border border-[#C4DEC9] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#225536] flex items-center gap-1.5">
                      <Check size={15} aria-hidden="true" />
                      <span>‘산책 피드’에 즉시 공유되었어요!</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateToFeed();
                      }}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#356F4B] text-white text-xs font-semibold hover:bg-[#2B5C3E] transition-colors"
                    >
                      산책 피드 보러가기
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleShareToFeed}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#356F4B] text-white text-xs sm:text-sm font-semibold hover:bg-[#2B5C3E] transition-colors flex items-center justify-center gap-2"
                  >
                    <Share2 size={15} aria-hidden="true" />
                    <span>이 사진을 ‘산책 피드’에 즉시 공유하기</span>
                  </button>
                )}
              </div>
            )}

            {photoError && <p className="text-xs font-medium text-[#C04224]">{photoError}</p>}
          </section>

          {/* Emotional Daily Walk Summary Card CTA */}
          <section
            aria-label="하루 감성 산책 카드 요약 및 공유"
            className="rounded-2xl bg-gradient-to-r from-[#FFF3EA] via-[#FFF8F1] to-[#F1F8F3] border border-[#F0D6C1] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-semibold text-[#B9522F] flex items-center gap-1.5">
                <Heart size={13} fill="currentColor" aria-hidden="true" />
                <span>하루 산책 마무리 요약</span>
              </p>
              <h3 className="text-sm sm:text-base font-bold text-[#2D2622]">
                오늘의 ‘감성 산책 카드’ 만들기
              </h3>
              <p className="text-xs text-[#6B6058] tabular-nums">
                총 {dayTotalMinutes}분 · {dayTotalDistanceKm.toFixed(1)}km · 획득 배지{' '}
                {unlockedBadges.length}개 한 장에 요약
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowEmotionalCard(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E87A54] text-white text-xs sm:text-sm font-semibold hover:bg-[#D96943] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm"
            >
              <Award size={16} aria-hidden="true" />
              <span>감성 산책 카드 공유</span>
            </button>
          </section>
        </div>
      </div>

      <EmotionalWalkCardModal
        open={showEmotionalCard}
        data={emotionalCardData}
        onClose={() => setShowEmotionalCard(false)}
      />
    </div>
  );
}

