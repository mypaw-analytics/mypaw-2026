import {haversineMeters} from './petPlacesService';

export interface LatLng {
  lat: number;
  lng: number;
}

/** 경로 각 지점까지의 누적 거리(m) */
export function cumulativeMeters(path: LatLng[]): number[] {
  const out = [0];
  for (let i = 1; i < path.length; i += 1) {
    out.push(out[i - 1] + haversineMeters(path[i - 1].lat, path[i - 1].lng, path[i].lat, path[i].lng));
  }
  return out;
}

export interface Projection {
  /** 경로 위에서 가장 가까운 지점 */
  point: LatLng;
  /** 내 위치에서 경로까지 거리(m) */
  offsetMeters: number;
  /** 출발점부터 그 지점까지 경로를 따라 간 거리(m) */
  alongMeters: number;
}

/** 짧은 구간에서는 위경도를 평면(m)으로 보고 계산해도 충분히 정확해요 */
function projectOnSegment(p: LatLng, a: LatLng, b: LatLng): {t: number; point: LatLng} {
  const k = Math.cos((p.lat * Math.PI) / 180);
  const ax = a.lng * k;
  const ay = a.lat;
  const bx = b.lng * k;
  const by = b.lat;
  const px = p.lng * k;
  const py = p.lat;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return {t, point: {lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t}};
}

/**
 * 내 위치를 경로 위에 올려요.
 * 한 바퀴 코스는 출발점과 도착점이 겹치니까, 지금까지 진행한 거리(lastAlong) 근처 구간을 먼저 찾아요.
 */
export function projectOnPath(
  pos: LatLng,
  path: LatLng[],
  cum: number[],
  lastAlong: number,
): Projection | null {
  if (path.length < 2) return null;

  const search = (minAlong: number, maxAlong: number): Projection | null => {
    let best: Projection | null = null;
    for (let i = 1; i < path.length; i += 1) {
      if (cum[i] < minAlong || cum[i - 1] > maxAlong) continue;
      const {t, point} = projectOnSegment(pos, path[i - 1], path[i]);
      const offset = haversineMeters(pos.lat, pos.lng, point.lat, point.lng);
      if (!best || offset < best.offsetMeters) {
        best = {point, offsetMeters: offset, alongMeters: cum[i - 1] + (cum[i] - cum[i - 1]) * t};
      }
    }
    return best;
  };

  // 1) 지금 진행 위치 주변(뒤로 60m ~ 앞으로 400m)
  const near = search(lastAlong - 60, lastAlong + 400);
  if (near && near.offsetMeters <= 60) return near;
  // 2) 못 찾으면 전체에서
  return search(-Infinity, Infinity);
}

/** 내 위치 점 (파란 점 + 퍼지는 링) */
export function liveUserDotHtml(): string {
  return `<div style="position:relative;width:46px;height:46px;pointer-events:none">
    <span class="pawwalk-gps-ring-anim" style="position:absolute;top:5px;left:5px;width:36px;height:36px;border-radius:9999px;background:rgba(37,99,235,.28)"></span>
    <span style="position:absolute;top:15px;left:15px;width:16px;height:16px;border-radius:9999px;background:#2563EB;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.35)"></span>
  </div>`;
}

/* 마지막으로 확인한 내 위치 (지도를 처음 열 때 바로 내 동네가 보이게) */
const LAST_LOCATION_KEY = 'mypaw_last_location_v1';

export function saveLastLocation(pos: LatLng): void {
  try {
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify({lat: pos.lat, lng: pos.lng, at: Date.now()}));
  } catch {
    // 무시
  }
}

export function loadLastLocation(): LatLng | null {
  try {
    const raw = localStorage.getItem(LAST_LOCATION_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as {lat: number; lng: number};
    return Number.isFinite(v.lat) && Number.isFinite(v.lng) ? {lat: v.lat, lng: v.lng} : null;
  } catch {
    return null;
  }
}
