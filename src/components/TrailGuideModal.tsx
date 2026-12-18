import {
  AlertTriangle,
  Flag,
  LocateFixed,
  Navigation,
  Pause,
  Play,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {DogProfile, GpsCoord, MapSpot} from '../types';
import {useBackHandler} from '../utils/backHistory';
import {
  KakaoCustomOverlayInstance,
  KakaoMapInstance,
  KakaoMapsNamespace,
  KakaoPolylineInstance,
  formatDistanceLabel,
  haversineMeters,
  loadKakaoMapsSdk,
} from '../utils/petPlacesService';
import {normalizeGpsPathToRoutePoints} from '../utils/routePath';
import {getTodayDateString} from '../utils/storage';
import {cumulativeMeters, liveUserDotHtml, projectOnPath} from '../utils/trailGuide';
import type {LiveWalkSavePayload} from './LiveWalkTrackerModal';

/**
 * 내가 그린 산책로를 따라 걷기 안내
 * - 주황 선: 내가 그린 코스 / 초록 선: 지금 실제로 걸은 길 / 파란 점: 내 위치
 * - 경로에서 35m 넘게 벗어나면 알려주고, 코스로 돌아가는 방향을 점선으로 보여줘요.
 * - 도착점 근처에 오면 완주를 알려줘요.
 * - 웹 앱 특성상 화면이 꺼지면 위치 기록이 멈출 수 있어서, 지원되는 폰에서는 화면이 꺼지지 않게 해요.
 */

const OFF_ROUTE_METERS = 35;
const ARRIVE_METERS = 30;

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  const h = Math.floor(m / 60);
  if (h > 0) return `${h}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function currentTimeHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // 진동을 지원하지 않는 폰은 넘어가요
  }
}

function labelHtml(text: string, color: string): string {
  return `<div style="display:flex;flex-direction:column;align-items:center;pointer-events:none">
    <span style="padding:3px 8px;border-radius:9999px;background:${color};color:#fff;font-size:11px;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,.25);white-space:nowrap">${text}</span>
    <span style="width:12px;height:12px;margin-top:2px;border-radius:9999px;background:#fff;border:3px solid ${color}"></span>
  </div>`;
}

type WakeLockSentinelLike = {release: () => Promise<void>};

export function TrailGuideModal({
  trail,
  dogs,
  defaultDogId,
  onClose,
  onSave,
}: {
  trail: MapSpot | null;
  dogs: DogProfile[];
  defaultDogId: string | null;
  onClose: () => void;
  onSave: (payload: LiveWalkSavePayload) => void;
}) {
  const open = Boolean(trail && trail.geoPath && trail.geoPath.length >= 2);
  const plan = trail?.geoPath ?? [];

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<KakaoMapInstance | null>(null);
  const kakaoRef = useRef<KakaoMapsNamespace | null>(null);
  const walkedLineRef = useRef<KakaoPolylineInstance | null>(null);
  const doneLineRef = useRef<KakaoPolylineInstance | null>(null);
  const backLineRef = useRef<KakaoPolylineInstance | null>(null);
  const userDotRef = useRef<KakaoCustomOverlayInstance | null>(null);
  const overlaysRef = useRef<Array<{setMap: (m: KakaoMapInstance | null) => void}>>([]);
  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  const cumRef = useRef<number[]>([]);
  const alongRef = useRef(0);
  const offCountRef = useRef(0);
  const walkedRef = useRef<GpsCoord[]>([]);
  const walkedMetersRef = useRef(0);
  const followRef = useRef(true);
  const pausedRef = useRef(false);
  const arrivedRef = useRef(false);
  const startTimeRef = useRef(currentTimeHHMM());

  const [selectedDogIds, setSelectedDogIds] = useState<string[]>([]);
  const [hasFix, setHasFix] = useState(false);
  const [gpsNotice, setGpsNotice] = useState('내 위치를 찾고 있어요...');
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [walkedMeters, setWalkedMeters] = useState(0);
  const [alongMeters, setAlongMeters] = useState(0);
  const [offRouteMeters, setOffRouteMeters] = useState<number | null>(null);
  const [toStartMeters, setToStartMeters] = useState<number | null>(null);
  const [arrived, setArrived] = useState(false);
  const [follow, setFollow] = useState(true);
  const [confirmExit, setConfirmExit] = useState(false);

  pausedRef.current = paused;
  followRef.current = follow;
  const trailPathRef = useRef(plan);
  trailPathRef.current = plan;

  const totalMeters = cumRef.current.length ? cumRef.current[cumRef.current.length - 1] : 0;
  const progress = totalMeters > 0 ? Math.min(1, alongMeters / totalMeters) : 0;
  const remaining = Math.max(0, totalMeters - alongMeters);

  // 열릴 때 초기화
  useEffect(() => {
    if (!open) return;
    cumRef.current = cumulativeMeters(plan);
    alongRef.current = 0;
    offCountRef.current = 0;
    walkedRef.current = [];
    walkedMetersRef.current = 0;
    arrivedRef.current = false;
    startTimeRef.current = currentTimeHHMM();
    setSelectedDogIds(defaultDogId ? [defaultDogId] : dogs[0] ? [dogs[0].id] : []);
    setHasFix(false);
    setGpsNotice('내 위치를 찾고 있어요...');
    setElapsed(0);
    setPaused(false);
    setWalkedMeters(0);
    setAlongMeters(0);
    setOffRouteMeters(null);
    setToStartMeters(null);
    setArrived(false);
    setFollow(true);
    setConfirmExit(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, trail?.id]);

  // 타이머
  useEffect(() => {
    if (!open || paused) return;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [open, paused]);

  // 화면 꺼짐 방지 (지원하는 폰만)
  useEffect(() => {
    if (!open) return;
    const nav = navigator as Navigator & {
      wakeLock?: {request: (type: 'screen') => Promise<WakeLockSentinelLike>};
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
  }, [open]);

  const handleFix = useCallback((lat: number, lng: number) => {
    const kakaoMaps = kakaoRef.current;
    const map = mapRef.current;
    setHasFix(true);
    setGpsNotice('');
    const pos = {lat, lng};

    if (kakaoMaps && map) {
      const ll = new kakaoMaps.LatLng(lat, lng);
      if (!userDotRef.current) {
        userDotRef.current = new kakaoMaps.CustomOverlay({
          position: ll,
          content: liveUserDotHtml(),
          xAnchor: 0.5,
          yAnchor: 0.5,
          zIndex: 30,
          map,
        });
      } else {
        userDotRef.current.setPosition(ll);
      }
      if (followRef.current) map.panTo(ll);
    }

    if (pausedRef.current) return;

    // 실제로 걸은 거리 (GPS 흔들림은 3m 미만 무시, 순간이동 같은 100m 이상 점프도 무시)
    const last = walkedRef.current[walkedRef.current.length - 1];
    if (!last) {
      walkedRef.current = [pos];
    } else {
      const step = haversineMeters(last.lat, last.lng, lat, lng);
      if (step >= 3 && step <= 100) {
        walkedRef.current = [...walkedRef.current, pos];
        walkedMetersRef.current += step;
        setWalkedMeters(walkedMetersRef.current);
      }
    }
    if (kakaoMaps) {
      walkedLineRef.current?.setPath(walkedRef.current.map((p) => new kakaoMaps.LatLng(p.lat, p.lng)));
    }

    // 코스 위 내 위치
    const path = trailPathRef.current;
    const cum = cumRef.current;
    const proj = projectOnPath(pos, path, cum, alongRef.current);
    if (!proj) return;

    const notStartedYet = alongRef.current < 15;
    const startGap = haversineMeters(lat, lng, path[0].lat, path[0].lng);

    if (notStartedYet && startGap > OFF_ROUTE_METERS && proj.offsetMeters > OFF_ROUTE_METERS) {
      // 아직 코스에 들어가기 전: 출발점까지 안내
      setToStartMeters(startGap);
      setOffRouteMeters(null);
      if (kakaoMaps) {
        backLineRef.current?.setPath([
          new kakaoMaps.LatLng(lat, lng),
          new kakaoMaps.LatLng(path[0].lat, path[0].lng),
        ]);
      }
      return;
    }
    setToStartMeters(null);

    if (proj.offsetMeters > OFF_ROUTE_METERS) {
      offCountRef.current += 1;
      // GPS가 한 번 튀는 건 무시하고, 두 번 연속 벗어나면 알려줘요
      if (offCountRef.current === 2) vibrate([120, 80, 120]);
      if (offCountRef.current >= 2) {
        setOffRouteMeters(proj.offsetMeters);
        if (kakaoMaps) {
          backLineRef.current?.setPath([
            new kakaoMaps.LatLng(lat, lng),
            new kakaoMaps.LatLng(proj.point.lat, proj.point.lng),
          ]);
        }
      }
      return;
    }

    offCountRef.current = 0;
    setOffRouteMeters(null);
    backLineRef.current?.setPath([]);

    // 진행 거리는 앞으로만 (뒤로 살짝 흔들리는 건 무시)
    if (proj.alongMeters > alongRef.current) {
      alongRef.current = proj.alongMeters;
      setAlongMeters(proj.alongMeters);
      if (kakaoMaps) {
        const done: {lat: number; lng: number}[] = [];
        for (let i = 0; i < path.length && cum[i] <= proj.alongMeters; i += 1) done.push(path[i]);
        done.push(proj.point);
        doneLineRef.current?.setPath(done.map((p) => new kakaoMaps.LatLng(p.lat, p.lng)));
      }
    }

    const total = cum[cum.length - 1];
    const end = path[path.length - 1];
    const endGap = haversineMeters(lat, lng, end.lat, end.lng);
    if (!arrivedRef.current && alongRef.current >= total - ARRIVE_METERS && endGap <= ARRIVE_METERS) {
      arrivedRef.current = true;
      setArrived(true);
      vibrate([200, 100, 200, 100, 300]);
    }
  }, []);

  const handleFixRef = useRef(handleFix);
  handleFixRef.current = handleFix;

  // 지도 + GPS
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let relayoutTimer: number | null = null;
    const path = trailPathRef.current;

    void (async () => {
      try {
        const kakaoMaps = await loadKakaoMapsSdk();
        if (cancelled || !mapContainerRef.current) return;
        kakaoRef.current = kakaoMaps;
        const toLL = (p: {lat: number; lng: number}) => new kakaoMaps.LatLng(p.lat, p.lng);
        const map = new kakaoMaps.Map(mapContainerRef.current, {center: toLL(path[0]), level: 3});
        mapRef.current = map;

        // 그린 코스 (연한 주황 바탕 + 주황 점선)
        overlaysRef.current.push(
          new kakaoMaps.Polyline({map, path: path.map(toLL), strokeWeight: 11, strokeColor: '#E87A54', strokeOpacity: 0.18}),
          new kakaoMaps.Polyline({map, path: path.map(toLL), strokeWeight: 5, strokeColor: '#E87A54', strokeOpacity: 0.85, strokeStyle: 'shortdash'}),
        );
        // 코스 중 지나온 부분 (진한 주황)
        doneLineRef.current = new kakaoMaps.Polyline({map, path: [], strokeWeight: 6, strokeColor: '#C2410C', strokeOpacity: 0.95});
        // 실제로 걸은 길 (초록)
        walkedLineRef.current = new kakaoMaps.Polyline({map, path: [], strokeWeight: 4, strokeColor: '#10B981', strokeOpacity: 0.9});
        // 코스로 돌아가는 방향 (파란 점선)
        backLineRef.current = new kakaoMaps.Polyline({map, path: [], strokeWeight: 4, strokeColor: '#2563EB', strokeOpacity: 0.9, strokeStyle: 'dash'});

        const start = path[0];
        const end = path[path.length - 1];
        const isLoop = haversineMeters(start.lat, start.lng, end.lat, end.lng) < 20;
        overlaysRef.current.push(
          new kakaoMaps.CustomOverlay({position: toLL(start), content: labelHtml(isLoop ? '출발·도착' : '출발', '#356F4B'), xAnchor: 0.5, yAnchor: 1, zIndex: 12, map}),
        );
        if (!isLoop) {
          overlaysRef.current.push(
            new kakaoMaps.CustomOverlay({position: toLL(end), content: labelHtml('도착', '#C2410C'), xAnchor: 0.5, yAnchor: 1, zIndex: 12, map}),
          );
        }

        // 지도를 손으로 움직이면 따라가기를 꺼요
        kakaoMaps.event.addListener(map, 'dragstart', () => setFollow(false));

        relayoutTimer = window.setTimeout(() => {
          map.relayout();
          const bounds = new kakaoMaps.LatLngBounds();
          path.forEach((p) => bounds.extend(toLL(p)));
          map.setBounds(bounds, 80, 40, 80, 40);
        }, 350);

        if ('geolocation' in navigator) {
          watchIdRef.current = navigator.geolocation.watchPosition(
            (pos) => {
              if (cancelled) return;
              const {latitude, longitude, accuracy} = pos.coords;
              if (Number.isFinite(accuracy) && accuracy > 80 && walkedRef.current.length > 0) return;
              handleFixRef.current(latitude, longitude);
            },
            (err) => {
              if (cancelled) return;
              setGpsNotice(
                err.code === err.PERMISSION_DENIED
                  ? '위치 권한이 꺼져 있어 안내를 할 수 없어요. 폰 설정에서 위치 권한을 허용해 주세요.'
                  : '위치 신호를 찾고 있어요. 하늘이 트인 곳에서 더 잘 잡혀요.',
              );
            },
            {enableHighAccuracy: true, maximumAge: 2000, timeout: 15000},
          );
        } else {
          setGpsNotice('이 기기에서는 위치를 사용할 수 없어요.');
        }
      } catch {
        if (!cancelled) setGpsNotice('지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
      }
    })();

    return () => {
      cancelled = true;
      if (relayoutTimer !== null) window.clearTimeout(relayoutTimer);
      if (watchIdRef.current !== null) navigator.geolocation?.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      overlaysRef.current.forEach((o) => o.setMap(null));
      overlaysRef.current = [];
      [doneLineRef, walkedLineRef, backLineRef].forEach((r) => {
        r.current?.setMap(null);
        r.current = null;
      });
      userDotRef.current?.setMap(null);
      userDotRef.current = null;
      mapRef.current = null;
    };
  }, [open, trail?.id]);

  const handleRecenter = () => {
    setFollow(true);
    const kakaoMaps = kakaoRef.current;
    const map = mapRef.current;
    const last = walkedRef.current[walkedRef.current.length - 1];
    if (kakaoMaps && map && last) map.panTo(new kakaoMaps.LatLng(last.lat, last.lng));
  };

  const requestExit = () => {
    if (elapsed >= 10 || walkedMeters >= 20) {
      setConfirmExit(true);
      return;
    }
    onClose();
  };
  // 뒤로가기: 산책 중이면 '그만할까요?' 확인창을 띄우고, 확인창에서 뒤로가기는 확인창만 닫아요
  useBackHandler(open && !confirmExit, requestExit, 'trail-guide');
  useBackHandler(open && confirmExit, () => setConfirmExit(false), 'trail-guide-confirm');

  const handleFinish = () => {
    if (!trail) return;
    const coords = walkedRef.current.length ? walkedRef.current : [plan[0]];
    const km = Math.round((walkedMetersRef.current / 1000) * 100) / 100;
    const minutes = Math.max(1, Math.round(elapsed / 60));
    const kcal = Math.max(0, Math.round(km * 56 + (elapsed / 60) * 3.6));
    const pct = Math.round(progress * 100);
    onSave({
      date: getTodayDateString(),
      walkTime: startTimeRef.current,
      durationMinutes: minutes,
      dogIds: selectedDogIds,
      routeName: trail.name,
      routeDistanceKm: km,
      routePath: normalizeGpsPathToRoutePoints(coords),
      pathCoords: coords,
      caloriesBurned: kcal,
      memo: `나만의 산책로 '${trail.name}' 따라 걷기 · ${arrived ? '완주' : `코스 ${pct}% 진행`} · ${formatDistanceLabel(walkedMetersRef.current)}`,
    });
  };

  if (!open || !trail) return null;

  const statusBanner = (() => {
    if (arrived) {
      return (
        <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 flex items-center gap-2.5">
          <Flag size={18} className="text-[#047857] shrink-0" aria-hidden="true" />
          <p className="text-sm font-bold text-[#065F46]">도착했어요! 코스를 완주했어요 🐾</p>
        </div>
      );
    }
    if (!hasFix) {
      return (
        <div className="rounded-2xl bg-white/95 border border-[#EFE7DD] px-4 py-3 text-xs font-semibold text-[#574D46]">
          {gpsNotice}
        </div>
      );
    }
    if (toStartMeters !== null) {
      return (
        <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-3 flex items-center gap-2.5">
          <Navigation size={18} className="text-[#2563EB] shrink-0" aria-hidden="true" />
          <p className="text-sm font-bold text-[#1E3A8A]">
            출발점까지 {formatDistanceLabel(toStartMeters)} · 파란 점선을 따라가세요
          </p>
        </div>
      );
    }
    if (offRouteMeters !== null) {
      return (
        <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 flex items-center gap-2.5">
          <AlertTriangle size={18} className="text-[#DC2626] shrink-0" aria-hidden="true" />
          <p className="text-sm font-bold text-[#991B1B]">
            코스에서 {formatDistanceLabel(offRouteMeters)} 벗어났어요 · 파란 점선 쪽으로 돌아가요
          </p>
        </div>
      );
    }
    return (
      <div className="rounded-2xl bg-white/95 border border-[#EFE7DD] px-4 py-3 flex items-center gap-2.5">
        <Navigation size={18} className="text-[#E87A54] shrink-0" aria-hidden="true" />
        <p className="text-sm font-bold text-[#2D2622]">
          코스 위에 있어요 · 남은 거리 {formatDistanceLabel(remaining)}
        </p>
      </div>
    );
  })();

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${trail.name} 따라 걷기`} className="fixed inset-0 z-[60] bg-[#FBF8F4] flex flex-col">
      {/* 상단 */}
      <div
        className="shrink-0 bg-white border-b border-[#EFE7DD] px-3 h-14 flex items-center gap-2"
        style={{boxSizing: 'content-box', paddingTop: 'env(safe-area-inset-top, 0px)'}}
      >
        <button
          type="button"
          onClick={requestExit}
          aria-label="안내 닫기"
          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#574D46]"
        >
          <X size={20} aria-hidden="true" />
        </button>
        <div className="flex-1 min-w-0 text-center pr-10">
          <p className="text-[11px] font-bold text-[#C85A32]">내 코스 따라 걷기</p>
          <p className="text-sm font-bold text-[#2D2622] truncate">{trail.name}</p>
        </div>
      </div>

      {/* 지도 */}
      <div className="relative flex-1 min-h-0">
        <div ref={mapContainerRef} className="absolute inset-0" />
        <div className="absolute top-3 inset-x-3">{statusBanner}</div>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="내 위치로 이동"
          className={`absolute right-3 bottom-3 w-12 h-12 rounded-full shadow-md border flex items-center justify-center ${
            follow ? 'bg-[#2563EB] border-[#2563EB] text-white' : 'bg-white border-[#EFE7DD] text-[#2563EB]'
          }`}
        >
          <LocateFixed size={20} aria-hidden="true" />
        </button>
      </div>

      {/* 하단 */}
      <div
        className="shrink-0 bg-white border-t border-[#EFE7DD] px-4 pt-3 space-y-3"
        style={{paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))'}}
      >
        <div>
          <div className="flex items-center justify-between text-[11px] font-bold text-[#8E8279] mb-1">
            <span>코스 진행</span>
            <span className="tabular-nums text-[#C85A32]">{Math.round(progress * 100)}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#F3ECE4] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#E87A54] transition-[width] duration-500"
              style={{width: `${progress * 100}%`}}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-[11px] text-[#8E8279]">시간</p>
            <p className="text-lg font-extrabold text-[#2D2622] tabular-nums">{formatClock(elapsed)}</p>
          </div>
          <div>
            <p className="text-[11px] text-[#8E8279]">걸은 거리</p>
            <p className="text-lg font-extrabold text-[#2D2622] tabular-nums">{formatDistanceLabel(walkedMeters)}</p>
          </div>
          <div>
            <p className="text-[11px] text-[#8E8279]">남은 거리</p>
            <p className="text-lg font-extrabold text-[#2D2622] tabular-nums">{formatDistanceLabel(remaining)}</p>
          </div>
        </div>

        {dogs.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto">
            {dogs.map((dog) => {
              const on = selectedDogIds.includes(dog.id);
              return (
                <button
                  key={dog.id}
                  type="button"
                  onClick={() =>
                    setSelectedDogIds((ids) =>
                      on ? (ids.length > 1 ? ids.filter((id) => id !== dog.id) : ids) : [...ids, dog.id],
                    )
                  }
                  className={`min-h-[34px] px-3 rounded-full border text-xs font-bold whitespace-nowrap ${
                    on ? 'bg-[#FFF0E5] border-[#E87A54] text-[#C85A32]' : 'bg-white border-[#EFE7DD] text-[#8E8279]'
                  }`}
                >
                  {on ? '✓ ' : ''}
                  {dog.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="min-h-[50px] px-4 rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] text-sm font-bold text-[#574D46] inline-flex items-center gap-1.5"
          >
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            {paused ? '다시 시작' : '일시정지'}
          </button>
          <button
            type="button"
            data-haptic="20"
            onClick={handleFinish}
            className="min-h-[50px] rounded-2xl bg-[#E87A54] text-white text-sm font-bold"
          >
            산책 끝내고 기록 저장
          </button>
        </div>
        <p className="text-[10px] text-[#9E9086] text-center">
          화면이 꺼지거나 다른 앱으로 가면 위치 기록이 멈출 수 있어요. 산책 중에는 앱을 켜둬 주세요.
        </p>
      </div>

      {confirmExit && (
        <div className="absolute inset-0 z-10 bg-black/45 flex items-center justify-center p-6" onClick={() => setConfirmExit(false)}>
          <div className="w-full max-w-xs bg-white rounded-3xl p-5 space-y-4 text-center" onClick={(e) => e.stopPropagation()}>
            <p className="text-base font-bold text-[#2D2622]">산책을 그만할까요?</p>
            <p className="text-xs text-[#6B6058]">저장하지 않으면 이번 산책 기록은 사라져요.</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-sm font-bold text-[#8E8279]"
              >
                저장 안 함
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmExit(false);
                  handleFinish();
                }}
                className="min-h-[44px] rounded-xl bg-[#E87A54] text-white text-sm font-bold"
              >
                저장하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
