import {
  ChevronLeft,
  Search,
  X,
  Footprints,
  Loader2,
  LocateFixed,
  Repeat,
  Spline,
  Trash2,
  Undo2,
} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useBackHandler} from '../utils/backHistory';
import {
  KakaoCustomOverlayInstance,
  KakaoKeywordPlaceResult,
  KakaoLatLng,
  KakaoMapInstance,
  KakaoMapsNamespace,
  KakaoPolylineInstance,
  WalkingRouteCoord,
  fetchWalkingRoute,
  formatDistanceLabel,
  formatWalkingDurationLabel,
  haversineMeters,
  loadKakaoMapsSdk,
} from '../utils/petPlacesService';
import {liveUserDotHtml, loadLastLocation, saveLastLocation} from '../utils/trailGuide';
import {useCardExpand} from '../utils/useCardExpand';

/**
 * 나만의 산책로 그리기
 * - 지도를 누를 때마다 지점이 찍히고, 지점 사이를 선으로 이어요.
 * - "길 따라" 모드: 실제 보행 길을 따라 선을 이어요 (길 찾기 서버가 응답하지 않으면 직선으로 대신해요).
 * - "직선" 모드: 누른 지점끼리 곧게 이어요. 공원 안처럼 지도에 길이 없는 곳에 좋아요.
 * - readOnly: 저장한 산책로를 지도에서 보기만 해요.
 */

export interface DrawnRoute {
  path: WalkingRouteCoord[];
  distanceMeters: number;
  isLoop: boolean;
}

interface Segment {
  coords: WalkingRouteCoord[];
  meters: number;
}

const WALK_METERS_PER_MIN = 65;

function pathMeters(coords: WalkingRouteCoord[]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i += 1) {
    total += haversineMeters(coords[i - 1].lat, coords[i - 1].lng, coords[i].lat, coords[i].lng);
  }
  return total;
}

function pointDotHtml(label: string | null, color: string): string {
  if (label) {
    return `<div style="transform:translateY(-4px);display:flex;flex-direction:column;align-items:center;pointer-events:none">
      <span style="padding:3px 8px;border-radius:9999px;background:${color};color:#fff;font-size:11px;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,.25);white-space:nowrap">${label}</span>
      <span style="width:12px;height:12px;margin-top:2px;border-radius:9999px;background:#fff;border:3px solid ${color};box-shadow:0 1px 4px rgba(0,0,0,.3)"></span>
    </div>`;
  }
  return `<span style="display:block;width:12px;height:12px;border-radius:9999px;background:#fff;border:3px solid ${color};box-shadow:0 1px 4px rgba(0,0,0,.3);pointer-events:none"></span>`;
}

export function RouteDrawModal({
  open,
  center,
  initialPath,
  readOnly = false,
  title,
  onClose,
  onComplete,
  onStartGuide,
}: {
  open: boolean;
  center: {lat: number; lng: number};
  initialPath?: WalkingRouteCoord[];
  readOnly?: boolean;
  title?: string;
  onClose: () => void;
  onComplete?: (route: DrawnRoute) => void;
  /** 보기 모드에서 '이 코스로 산책 시작' */
  onStartGuide?: () => void;
}) {
  const {rootRef, requestClose} = useCardExpand(open, onClose);
  useBackHandler(open, requestClose, 'route-draw');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<KakaoMapInstance | null>(null);
  const kakaoRef = useRef<KakaoMapsNamespace | null>(null);
  const casingRef = useRef<KakaoPolylineInstance | null>(null);
  const lineRef = useRef<KakaoPolylineInstance | null>(null);
  const dotsRef = useRef<KakaoCustomOverlayInstance[]>([]);
  const userDotRef = useRef<KakaoCustomOverlayInstance | null>(null);
  const myPosRef = useRef<WalkingRouteCoord | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const centeredOnMeRef = useRef(false);
  // 사용자가 지도를 직접 움직였거나 장소를 검색했으면 내 위치로 자동 이동하지 않아요
  const userMovedMapRef = useRef(false);
  const searchPinRef = useRef<KakaoCustomOverlayInstance | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<KakaoKeywordPlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState('');

  const [points, setPoints] = useState<WalkingRouteCoord[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [snapToRoad, setSnapToRoad] = useState(true);
  const [isLoop, setIsLoop] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [mapError, setMapError] = useState('');

  // 지도 클릭 핸들러가 항상 최신 상태를 보도록 ref에 담아둬요
  const stateRef = useRef({points, snapToRoad, pending, isLoop, readOnly});
  stateRef.current = {points, snapToRoad, pending, isLoop, readOnly};

  const buildSegment = useCallback(
    async (from: WalkingRouteCoord, to: WalkingRouteCoord, snap: boolean): Promise<Segment> => {
      if (snap) {
        try {
          const route = await fetchWalkingRoute(from.lat, from.lng, to.lat, to.lng);
          if (!route.isFallback) {
            return {coords: route.path, meters: route.distanceMeters};
          }
          setNotice('길 찾기가 잠시 안 돼서 이 구간은 직선으로 이었어요.');
        } catch {
          setNotice('길 찾기가 잠시 안 돼서 이 구간은 직선으로 이었어요.');
        }
      }
      const coords = [from, to];
      return {coords, meters: pathMeters(coords)};
    },
    [],
  );

  const addPoint = useCallback(
    async (pt: WalkingRouteCoord) => {
      const s = stateRef.current;
      if (s.readOnly || s.pending) return;
      if (s.isLoop) {
        setNotice('한 바퀴 코스가 완성됐어요. 더 그리려면 되돌리기를 눌러주세요.');
        return;
      }
      setNotice('');
      const prev = s.points[s.points.length - 1];
      if (!prev) {
        setPoints([pt]);
        return;
      }
      setPending(true);
      setPoints((p) => [...p, pt]);
      const seg = await buildSegment(prev, pt, s.snapToRoad);
      setSegments((list) => [...list, seg]);
      setPending(false);
    },
    [buildSegment],
  );

  const addPointRef = useRef(addPoint);
  addPointRef.current = addPoint;

  // 열릴 때 상태 초기화
  useEffect(() => {
    if (!open) return;
    setNotice('');
    setPending(false);
    if (initialPath && initialPath.length >= 2) {
      setPoints([initialPath[0], initialPath[initialPath.length - 1]]);
      setSegments([{coords: initialPath, meters: pathMeters(initialPath)}]);
    } else {
      setPoints([]);
      setSegments([]);
    }
    setIsLoop(false);
  }, [open, initialPath]);

  // 지도 만들기
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let relayoutTimer: number | null = null;

    void (async () => {
      try {
        const kakaoMaps = await loadKakaoMapsSdk();
        if (cancelled || !mapContainerRef.current) return;
        kakaoRef.current = kakaoMaps;
        // 새로 그릴 때는 마지막으로 확인한 내 위치에서 바로 시작해요
        const hasInitial = Boolean(initialPath && initialPath.length >= 2);
        const startAt = (!hasInitial && !readOnly && loadLastLocation()) || center;
        const map = new kakaoMaps.Map(mapContainerRef.current, {
          center: new kakaoMaps.LatLng(startAt.lat, startAt.lng),
          level: 3,
        });
        mapRef.current = map;
        kakaoMaps.event.addListener(map, 'dragstart', () => {
          userMovedMapRef.current = true;
        });

        casingRef.current = new kakaoMaps.Polyline({
          map,
          path: [],
          strokeWeight: 10,
          strokeColor: '#9A3412',
          strokeOpacity: 0.25,
          strokeStyle: 'solid',
        });
        lineRef.current = new kakaoMaps.Polyline({
          map,
          path: [],
          strokeWeight: 6,
          strokeColor: '#E87A54',
          strokeOpacity: 0.95,
          strokeStyle: 'solid',
        });

        if (!readOnly) {
          // 카카오 지도 클릭 이벤트는 누른 위치(latLng)를 넘겨줘요
          (kakaoMaps.event.addListener as unknown as (
            target: unknown,
            type: string,
            handler: (e: {latLng: KakaoLatLng}) => void,
          ) => void)(map, 'click', (e) => {
            void addPointRef.current({lat: e.latLng.getLat(), lng: e.latLng.getLng()});
          });
        }

        relayoutTimer = window.setTimeout(() => {
          map.relayout();
          if (!userMovedMapRef.current) {
            const me = myPosRef.current;
            const target = !hasInitial && !readOnly && me ? me : startAt;
            map.setCenter(new kakaoMaps.LatLng(target.lat, target.lng));
          }
          if (initialPath && initialPath.length >= 2) {
            const bounds = new kakaoMaps.LatLngBounds();
            initialPath.forEach((p) => bounds.extend(new kakaoMaps.LatLng(p.lat, p.lng)));
            map.setBounds(bounds, 60, 40, 60, 40);
          }
        }, 420);
        setMapError('');

        // 내 위치 표시 (파란 점) — 지도를 그리는 동안 계속 따라와요
        if ('geolocation' in navigator) {
          watchIdRef.current = navigator.geolocation.watchPosition(
            (pos) => {
              if (cancelled || !mapRef.current) return;
              const me = {lat: pos.coords.latitude, lng: pos.coords.longitude};
              myPosRef.current = me;
              const ll = new kakaoMaps.LatLng(me.lat, me.lng);
              if (!userDotRef.current) {
                userDotRef.current = new kakaoMaps.CustomOverlay({
                  position: ll,
                  content: liveUserDotHtml(),
                  xAnchor: 0.5,
                  yAnchor: 0.5,
                  zIndex: 9,
                  map: mapRef.current,
                });
              } else {
                userDotRef.current.setPosition(ll);
              }
              // 새로 그릴 때는 처음 한 번 내 위치로 지도를 옮겨줘요
              saveLastLocation(me);
              if (
                !centeredOnMeRef.current &&
                !userMovedMapRef.current &&
                !readOnly &&
                !(initialPath && initialPath.length >= 2)
              ) {
                centeredOnMeRef.current = true;
                mapRef.current.setCenter(ll);
              }
            },
            () => undefined,
            {enableHighAccuracy: true, maximumAge: 5000, timeout: 15000},
          );
        }
      } catch {
        if (!cancelled) setMapError('지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
      }
    })();

    return () => {
      cancelled = true;
      if (relayoutTimer !== null) window.clearTimeout(relayoutTimer);
      if (watchIdRef.current !== null) navigator.geolocation?.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      userDotRef.current?.setMap(null);
      userDotRef.current = null;
      myPosRef.current = null;
      centeredOnMeRef.current = false;
      userMovedMapRef.current = false;
      searchPinRef.current?.setMap(null);
      searchPinRef.current = null;
      dotsRef.current.forEach((d) => d.setMap(null));
      dotsRef.current = [];
      casingRef.current?.setMap(null);
      lineRef.current?.setMap(null);
      casingRef.current = null;
      lineRef.current = null;
      mapRef.current = null;
    };
    // center/initialPath는 열릴 때 한 번만 반영해요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, readOnly]);

  // 선·지점 다시 그리기
  const fullPath: WalkingRouteCoord[] = segments.length
    ? segments.reduce<WalkingRouteCoord[]>(
        (acc, seg, i) => acc.concat(i === 0 ? seg.coords : seg.coords.slice(1)),
        [],
      )
    : points.slice(0, 1);

  useEffect(() => {
    const kakaoMaps = kakaoRef.current;
    const map = mapRef.current;
    if (!kakaoMaps || !map) return;
    const kPath = fullPath.map((p) => new kakaoMaps.LatLng(p.lat, p.lng));
    casingRef.current?.setPath(kPath);
    lineRef.current?.setPath(kPath);

    dotsRef.current.forEach((d) => d.setMap(null));
    dotsRef.current = [];
    const shown = readOnly && fullPath.length >= 2 ? [fullPath[0], fullPath[fullPath.length - 1]] : points;
    shown.forEach((p, i) => {
      const isStart = i === 0;
      const isEnd = i === shown.length - 1 && shown.length > 1;
      let label: string | null = null;
      if (isStart) label = isLoop ? '출발·도착' : '출발';
      else if (isEnd && !isLoop) label = readOnly ? '도착' : null;
      const overlay = new kakaoMaps.CustomOverlay({
        position: new kakaoMaps.LatLng(p.lat, p.lng),
        content: pointDotHtml(label, isStart ? '#356F4B' : '#E87A54'),
        xAnchor: 0.5,
        yAnchor: label ? 1 : 0.5,
        zIndex: isStart ? 12 : 11,
        map,
      });
      dotsRef.current.push(overlay);
    });
    // fullPath는 points/segments에서 나와요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, segments, isLoop, readOnly]);

  const distanceMeters = segments.reduce((sum, s) => sum + s.meters, 0);
  const minutes = Math.max(1, Math.round(distanceMeters / WALK_METERS_PER_MIN));

  const handleUndo = () => {
    if (pending) return;
    setNotice('');
    if (isLoop) {
      setIsLoop(false);
      setSegments((list) => list.slice(0, -1));
      return;
    }
    setPoints((p) => p.slice(0, -1));
    setSegments((list) => list.slice(0, -1));
  };

  const handleClear = () => {
    if (pending) return;
    setPoints([]);
    setSegments([]);
    setIsLoop(false);
    setNotice('');
  };

  const handleCloseLoop = async () => {
    if (pending || isLoop || points.length < 2) return;
    setPending(true);
    const seg = await buildSegment(points[points.length - 1], points[0], snapToRoad);
    setSegments((list) => [...list, seg]);
    setIsLoop(true);
    setPending(false);
  };

  const handleSearch = () => {
    const kakaoMaps = kakaoRef.current;
    const map = mapRef.current;
    const keyword = query.trim();
    if (!kakaoMaps || !map || !keyword) return;
    setSearching(true);
    setSearchMsg('');
    const ps = new kakaoMaps.services.Places();
    ps.keywordSearch(
      keyword,
      (data, status) => {
        setSearching(false);
        if (status === kakaoMaps.services.Status.OK) {
          setResults(data.slice(0, 6));
        } else {
          setResults([]);
          setSearchMsg(
            status === kakaoMaps.services.Status.ZERO_RESULT
              ? '검색 결과가 없어요. 다른 이름으로 찾아보세요.'
              : '검색이 잠시 안 돼요. 다시 시도해 주세요.',
          );
        }
      },
      {location: map.getCenter(), sort: kakaoMaps.services.SortBy.ACCURACY, size: 6},
    );
  };

  const handlePickResult = (place: KakaoKeywordPlaceResult) => {
    const kakaoMaps = kakaoRef.current;
    const map = mapRef.current;
    if (!kakaoMaps || !map) return;
    const lat = Number(place.y);
    const lng = Number(place.x);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    userMovedMapRef.current = true;
    const ll = new kakaoMaps.LatLng(lat, lng);
    map.setLevel(3);
    map.setCenter(ll);
    searchPinRef.current?.setMap(null);
    const safeName = place.place_name.replace(/[<>&"]/g, '');
    searchPinRef.current = new kakaoMaps.CustomOverlay({
      position: ll,
      content: `<div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;transform:translateY(-2px)"><span style="padding:3px 8px;border-radius:9999px;background:#2563EB;color:#fff;font-size:11px;font-weight:800;white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 6px rgba(0,0,0,.25)">📍 ${safeName}</span><span style="width:2px;height:10px;background:#2563EB"></span></div>`,
      xAnchor: 0.5,
      yAnchor: 1,
      zIndex: 8,
      map,
    });
    setResults([]);
    setQuery(place.place_name);
    setNotice('지도를 눌러 이 근처에 지점을 찍어주세요.');
  };

  const handleRecenter = () => {
    const kakaoMaps = kakaoRef.current;
    const map = mapRef.current;
    if (!kakaoMaps || !map) return;
    const me = myPosRef.current;
    if (!me) {
      setNotice('아직 내 위치를 찾는 중이에요. 위치 권한이 켜져 있는지 확인해 주세요.');
      return;
    }
    map.setLevel(3);
    map.panTo(new kakaoMaps.LatLng(me.lat, me.lng));
  };

  const handleDone = () => {
    if (fullPath.length < 2 || pending) return;
    onComplete?.({path: fullPath, distanceMeters: Math.round(distanceMeters), isLoop});
    requestClose();
  };

  if (!open) return null;

  // 탭 화면 안쪽 레이아웃의 영향을 받지 않도록 화면 맨 위(body)에 띄워요
  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={readOnly ? '산책로 지도 보기' : '산책로 직접 그리기'}
      className="fixed inset-0 z-50 bg-[#FBF8F4] flex flex-col"
    >
      {/* 상단 바 */}
      <div
        className="shrink-0 bg-white/95 backdrop-blur-md border-b border-[#EFE7DD] px-3 h-14 flex items-center gap-2"
        style={{boxSizing: 'content-box', paddingTop: 'env(safe-area-inset-top, 0px)'}}
      >
        <button
          type="button"
          onClick={requestClose}
          aria-label="뒤로가기"
          className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-sm font-bold text-[#2D2622] inline-flex items-center gap-1"
        >
          <ChevronLeft size={20} className="text-[#E87A54]" aria-hidden="true" />
          <span>뒤로가기</span>
        </button>
        <h2 className="flex-1 text-center text-sm font-bold text-[#2D2622] truncate pr-16">
          {title ?? (readOnly ? '산책로 보기' : '산책로 그리기')}
        </h2>
      </div>

      {/* 지도 */}
      <div className="relative flex-1 min-h-0">
        <div ref={mapContainerRef} className="absolute inset-0" />

        {mapError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#FBF8F4] px-6 text-center text-sm text-[#6B6058]">
            {mapError}
          </div>
        )}

        {!readOnly && (
          <div className="absolute top-3 inset-x-3 flex flex-col items-center gap-2 pointer-events-none">
            {/* 장소 검색 */}
            <div className="pointer-events-auto w-full max-w-md">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSearch();
                }}
                className="flex items-center gap-2 h-11 pl-3 pr-1 rounded-xl bg-white shadow-md border border-[#EFE7DD]"
              >
                <Search size={16} className="text-[#9E9086] shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="장소 검색 (예: 올림픽공원)"
                  aria-label="장소 검색"
                  className="flex-1 min-w-0 bg-transparent text-sm text-[#2D2622] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setResults([]);
                      setSearchMsg('');
                    }}
                    aria-label="검색어 지우기"
                    className="w-8 h-8 flex items-center justify-center text-[#B8ABA0]"
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="submit"
                  className="h-9 px-3 rounded-lg bg-[#2D2622] text-white text-xs font-bold shrink-0"
                >
                  {searching ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : '검색'}
                </button>
              </form>
              {(results.length > 0 || searchMsg) && (
                <div className="mt-1 rounded-xl bg-white shadow-lg border border-[#EFE7DD] overflow-hidden max-h-[45vh] overflow-y-auto">
                  {searchMsg && <p className="px-3 py-3 text-xs text-[#8E8279]">{searchMsg}</p>}
                  {results.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handlePickResult(r)}
                      className="w-full text-left px-3 py-2.5 border-b last:border-b-0 border-[#F3ECE4]"
                    >
                      <p className="text-sm font-bold text-[#2D2622] truncate">{r.place_name}</p>
                      <p className="text-[11px] text-[#8E8279] truncate">
                        {r.road_address_name || r.address_name}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="pointer-events-auto inline-flex p-1 rounded-xl bg-white/95 shadow-md border border-[#EFE7DD]">
              <button
                type="button"
                onClick={() => setSnapToRoad(true)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                  snapToRoad ? 'bg-[#E87A54] text-white' : 'text-[#6B6058]'
                }`}
              >
                <Footprints size={13} aria-hidden="true" />
                길 따라
              </button>
              <button
                type="button"
                onClick={() => setSnapToRoad(false)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                  !snapToRoad ? 'bg-[#E87A54] text-white' : 'text-[#6B6058]'
                }`}
              >
                <Spline size={13} aria-hidden="true" />
                직선
              </button>
            </div>
            <p className="px-3 py-1.5 rounded-xl bg-[#2D2622]/80 text-white text-[11px] font-semibold text-center">
              {points.length === 0
                ? '출발할 곳을 지도에서 눌러주세요'
                : isLoop
                  ? '한 바퀴 코스 완성! 아래에서 완료를 눌러주세요'
                  : '다음으로 갈 곳을 차례로 눌러주세요'}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleRecenter}
          aria-label="내 위치로 이동"
          className="absolute right-3 bottom-3 h-11 px-4 rounded-full bg-white shadow-md border border-[#EFE7DD] inline-flex items-center gap-1.5 text-sm font-bold text-[#2563EB]"
        >
          <LocateFixed size={17} aria-hidden="true" />
          내 위치로
        </button>

        {pending && (
          <div className="absolute left-3 bottom-3 px-3 py-2 rounded-xl bg-white shadow-md border border-[#EFE7DD] text-xs font-semibold text-[#574D46] inline-flex items-center gap-1.5">
            <Loader2 size={14} className="animate-spin text-[#E87A54]" aria-hidden="true" />
            길 찾는 중...
          </div>
        )}
      </div>

      {/* 하단 패널 */}
      <div
        className="shrink-0 bg-white border-t border-[#EFE7DD] px-4 pt-3 space-y-3"
        style={{paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))'}}
      >
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] text-[#8E8279]">{readOnly ? '코스 거리' : '지금까지 그린 거리'}</p>
            <p className="text-xl font-extrabold text-[#2D2622] tabular-nums">
              {distanceMeters > 0 ? formatDistanceLabel(distanceMeters) : '0m'}
              {distanceMeters > 0 && (
                <span className="ml-2 text-sm font-bold text-[#356F4B]">
                  약 {formatWalkingDurationLabel(minutes)}
                </span>
              )}
            </p>
          </div>
          {!readOnly && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={points.length === 0 || pending}
                className="min-h-[40px] px-3 rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-xs font-bold text-[#574D46] inline-flex items-center gap-1 disabled:opacity-40"
              >
                <Undo2 size={14} aria-hidden="true" />
                되돌리기
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={points.length === 0 || pending}
                aria-label="모두 지우기"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-[#9E9086] inline-flex items-center justify-center disabled:opacity-40"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {notice && <p className="text-[11px] font-semibold text-[#A45B37]">{notice}</p>}

        {readOnly ? (
          onStartGuide ? (
            <button
              type="button"
              data-haptic="15"
              onClick={onStartGuide}
              className="w-full min-h-[48px] rounded-2xl bg-[#E87A54] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Footprints size={16} aria-hidden="true" />이 코스로 산책 시작
            </button>
          ) : (
            <button
              type="button"
              onClick={requestClose}
              className="w-full min-h-[48px] rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] text-sm font-bold text-[#2D2622]"
            >
              닫기
            </button>
          )
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleCloseLoop()}
              disabled={points.length < 2 || isLoop || pending}
              className="min-h-[48px] rounded-2xl bg-[#EEF6F0] border border-[#BBDAC5] text-sm font-bold text-[#225536] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Repeat size={15} aria-hidden="true" />
              출발점으로 돌아오기
            </button>
            <button
              type="button"
              data-haptic="15"
              onClick={handleDone}
              disabled={fullPath.length < 2 || pending}
              className="min-h-[48px] rounded-2xl bg-[#E87A54] text-white text-sm font-bold disabled:opacity-40"
            >
              이 경로로 완료
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
