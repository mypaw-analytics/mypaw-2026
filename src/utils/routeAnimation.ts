/**
 * 지도 위 경로를 출발점에서 도착점까지 그려 나가는 애니메이션 (카카오맵 Polyline)
 * - 경로 길이를 따라 일정한 속도로 선이 자라나고, 선 끝에 움직이는 점(head)을 붙일 수 있어요.
 * - '동작 줄이기' 설정이면 바로 전체 경로를 보여줘요.
 * - 돌려받은 함수를 호출하면 애니메이션을 멈추고 전체 경로를 그려요 (화면을 닫을 때 정리용).
 */
import type {
  KakaoCustomOverlayInstance,
  KakaoLatLng,
  KakaoMapsNamespace,
  KakaoPolylineInstance,
} from './petPlacesService';

interface AnimateOptions {
  /** 전체 그리는 시간(ms). 기본: 경로 길이에 따라 1.2~2.4초 */
  duration?: number;
  /** 선 끝을 따라 움직일 오버레이 (작은 점 등) */
  head?: KakaoCustomOverlayInstance | null;
  /** 시작 전 대기(ms). 지도가 자리 잡은 뒤 시작하도록 */
  delay?: number;
  onDone?: () => void;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function animatePolylineDraw(
  kakaoMaps: KakaoMapsNamespace,
  lines: KakaoPolylineInstance[],
  coords: {lat: number; lng: number}[],
  options: AnimateOptions = {},
): () => void {
  const latLngs: KakaoLatLng[] = coords.map((c) => new kakaoMaps.LatLng(c.lat, c.lng));

  const finish = () => {
    lines.forEach((line) => line.setPath(latLngs));
    options.head?.setMap(null);
    options.onDone?.();
  };

  if (coords.length < 2 || prefersReducedMotion()) {
    finish();
    return () => undefined;
  }

  // 누적 거리 (경도는 위도에 따라 길이가 달라서 보정)
  const cosLat = Math.cos((coords[0].lat * Math.PI) / 180);
  const cumulative: number[] = [0];
  for (let i = 1; i < coords.length; i += 1) {
    const dx = (coords[i].lng - coords[i - 1].lng) * cosLat;
    const dy = coords[i].lat - coords[i - 1].lat;
    cumulative.push(cumulative[i - 1] + Math.hypot(dx, dy));
  }
  const total = cumulative[cumulative.length - 1];
  if (total <= 0) {
    finish();
    return () => undefined;
  }

  const duration = options.duration ?? Math.min(2400, Math.max(1200, coords.length * 12));
  lines.forEach((line) => line.setPath([latLngs[0], latLngs[0]]));
  options.head?.setPosition(latLngs[0]);

  let rafId = 0;
  let timerId = 0;
  let startTime = 0;
  let seg = 0;
  let stopped = false;

  const step = (now: number) => {
    if (stopped) return;
    if (!startTime) startTime = now;
    const t = Math.min(1, (now - startTime) / duration);
    const target = easeInOutCubic(t) * total;

    while (seg < cumulative.length - 2 && cumulative[seg + 1] < target) seg += 1;
    const segLen = cumulative[seg + 1] - cumulative[seg] || 1;
    const ratio = Math.min(1, Math.max(0, (target - cumulative[seg]) / segLen));
    const a = coords[seg];
    const b = coords[seg + 1];
    const headLatLng = new kakaoMaps.LatLng(
      a.lat + (b.lat - a.lat) * ratio,
      a.lng + (b.lng - a.lng) * ratio,
    );
    const partial = latLngs.slice(0, seg + 1);
    partial.push(headLatLng);
    lines.forEach((line) => line.setPath(partial));
    options.head?.setPosition(headLatLng);

    if (t < 1) {
      rafId = requestAnimationFrame(step);
    } else {
      stopped = true;
      finish();
    }
  };

  timerId = window.setTimeout(() => {
    rafId = requestAnimationFrame(step);
  }, options.delay ?? 0);

  return () => {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(timerId);
    cancelAnimationFrame(rafId);
    finish();
  };
}

/** 선 끝을 따라 움직이는 작은 점 HTML */
export function routeHeadDotHtml(color = '#EA580C'): string {
  return `<div style="width:16px;height:16px;border-radius:9999px;background:${color};border:3px solid #FFFFFF;box-shadow:0 0 0 4px ${color}33,0 2px 6px rgba(0,0,0,0.25);"></div>`;
}
