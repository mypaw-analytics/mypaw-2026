import {RoutePoint, WalkLog} from '../types';

export interface RecommendedTrailPreset {
  id: string;
  name: string;
  distanceKm: number;
  detail: string;
  guidanceSteps: string[];
  routePath: RoutePoint[];
}

export const PRESET_ROUTE_PATHS: Record<string, RoutePoint[]> = {
  '햇살 공원 둘레길': [
    {x: 15, y: 34},
    {x: 24, y: 21},
    {x: 37, y: 30},
    {x: 39, y: 52},
    {x: 26, y: 63},
    {x: 16, y: 49},
  ],
  '천변 나무데크 산책로': [
    {x: 14, y: 76},
    {x: 30, y: 68},
    {x: 47, y: 72},
    {x: 64, y: 62},
    {x: 82, y: 53},
  ],
  '동네 작은 숲길 코스': [
    {x: 58, y: 27},
    {x: 70, y: 18},
    {x: 84, y: 30},
    {x: 80, y: 52},
    {x: 64, y: 57},
    {x: 56, y: 41},
  ],
};

export const RECOMMENDED_TRAIL_PRESETS: RecommendedTrailPreset[] = [
  {
    id: 'preset-sunshine-park',
    name: '햇살 공원 둘레길',
    distanceKm: 2.1,
    detail: '2.1km · 완만한 잔디·흙길 · 약 30분',
    guidanceSteps: [
      '햇살 공원 서쪽 입구에서 출발해 북쪽 잔디광장을 따라 걸어요.',
      '그늘 쉼터와 음수대를 지나 남쪽 둘레길로 한 바퀴 회전해요.',
      '처음 출발한 공원 입구 벤치로 안전하게 돌아오면 완주예요.',
    ],
    routePath: PRESET_ROUTE_PATHS['햇살 공원 둘레길'],
  },
  {
    id: 'preset-stream-deck',
    name: '천변 나무데크 산책로',
    distanceKm: 2.6,
    detail: '2.6km · 평탄한 데크길 · 약 40분',
    guidanceSteps: [
      '천변 서측 데크 진입로에서 개울 물소리를 따라 출발해요.',
      '중앙 징검다리 쉼터를 지나 오른쪽 나무데크 구간을 쭉 걸어요.',
      '동측 공원 연결 계단 앞 공터에서 산책을 마무리해요.',
    ],
    routePath: PRESET_ROUTE_PATHS['천변 나무데크 산책로'],
  },
  {
    id: 'preset-forest-trail',
    name: '동네 작은 숲길 코스',
    distanceKm: 1.4,
    detail: '1.4km · 시원한 나무 그늘 · 약 25분',
    guidanceSteps: [
      '작은 숲길 들머리에서 시원한 나무 그늘 아래로 걸어 들어가요.',
      '솔잎길 능선을 따라 여유롭게 노즈워크를 즐기며 이동해요.',
      '남쪽 쉼터 갈림길을 돌아 입구 쪽으로 가볍게 내려와요.',
    ],
    routePath: PRESET_ROUTE_PATHS['동네 작은 숲길 코스'],
  },
];

function simpleHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

const FALLBACK_TEMPLATES: RoutePoint[][] = [
  [
    {x: 18, y: 44},
    {x: 29, y: 28},
    {x: 46, y: 33},
    {x: 52, y: 52},
    {x: 34, y: 61},
  ],
  [
    {x: 24, y: 68},
    {x: 38, y: 55},
    {x: 54, y: 44},
    {x: 69, y: 47},
    {x: 76, y: 32},
  ],
  [
    {x: 44, y: 24},
    {x: 62, y: 22},
    {x: 74, y: 38},
    {x: 63, y: 61},
    {x: 47, y: 56},
  ],
];

/**
 * Returns the saved walk path or resolves a realistic neighborhood path
 * based on preset route names or deterministic seed from the log metadata.
 */
export function getRoutePathForLog(log: Pick<WalkLog, 'id' | 'date' | 'routeName' | 'routePath'>): RoutePoint[] {
  if (log.routePath && log.routePath.length >= 2) {
    return log.routePath;
  }

  const name = log.routeName?.trim() ?? '';
  if (name) {
    if (PRESET_ROUTE_PATHS[name]) {
      return PRESET_ROUTE_PATHS[name];
    }
    if (name.includes('천변') || name.includes('데크') || name.includes('강') || name.includes('개울')) {
      return PRESET_ROUTE_PATHS['천변 나무데크 산책로'];
    }
    if (name.includes('숲') || name.includes('산') || name.includes('둘레')) {
      return PRESET_ROUTE_PATHS['동네 작은 숲길 코스'];
    }
    if (name.includes('공원') || name.includes('햇살')) {
      return PRESET_ROUTE_PATHS['햇살 공원 둘레길'];
    }
  }

  const seed = simpleHash(`${name}-${log.date}-${log.id}`);
  const template = FALLBACK_TEMPLATES[seed % FALLBACK_TEMPLATES.length];
  const shiftX = ((seed % 7) - 3) * 1.4;
  const shiftY = (((seed >> 3) % 7) - 3) * 1.4;

  return template.map((pt) => ({
    x: Math.min(88, Math.max(12, Math.round(pt.x + shiftX))),
    y: Math.min(84, Math.max(16, Math.round(pt.y + shiftY))),
  }));
}

/**
 * Converts normalized 0..100 points into a smooth SVG Bezier path on an 800x380 viewBox.
 */
export function buildSvgRoutePath(
  points: RoutePoint[],
  width = 800,
  height = 380,
): string {
  if (points.length === 0) return '';
  const scaled = points.map((p) => ({
    x: (p.x / 100) * width,
    y: (p.y / 100) * height,
  }));

  if (scaled.length === 1) {
    return `M ${scaled[0].x.toFixed(1)} ${scaled[0].y.toFixed(1)}`;
  }

  if (scaled.length === 2) {
    return `M ${scaled[0].x.toFixed(1)} ${scaled[0].y.toFixed(1)} L ${scaled[1].x.toFixed(1)} ${scaled[1].y.toFixed(1)}`;
  }

  let d = `M ${scaled[0].x.toFixed(1)} ${scaled[0].y.toFixed(1)}`;
  for (let i = 1; i < scaled.length - 1; i += 1) {
    const curr = scaled[i];
    const next = scaled[i + 1];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    d += ` Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = scaled[scaled.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

/**
 * Estimates neighborhood walk distance (km) from normalized map waypoints.
 */
export function estimateRouteDistanceKm(points: RoutePoint[]): number {
  if (points.length < 2) return 0;
  let totalUnits = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dx = points[i].x - points[i - 1].x;
    const dy = (points[i].y - points[i - 1].y) * 0.65;
    totalUnits += Math.hypot(dx, dy);
  }
  const km = Math.max(0.3, Math.round((totalUnits * 0.025) * 10) / 10);
  return km;
}

export function normalizeGpsPathToRoutePoints(
  coords: Array<{lat: number; lng: number}>,
): RoutePoint[] {
  if (coords.length === 0) return [];
  if (coords.length === 1) {
    return [
      {x: 42, y: 54},
      {x: 58, y: 46},
    ];
  }

  // Downsample up to ~36 points while preserving start and end
  let sampled = coords;
  if (coords.length > 36) {
    const step = (coords.length - 1) / 35;
    sampled = Array.from({length: 36}, (_, idx) => {
      const targetIdx = idx === 35 ? coords.length - 1 : Math.round(idx * step);
      return coords[targetIdx];
    });
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const pt of sampled) {
    if (pt.lat < minLat) minLat = pt.lat;
    if (pt.lat > maxLat) maxLat = pt.lat;
    if (pt.lng < minLng) minLng = pt.lng;
    if (pt.lng > maxLng) maxLng = pt.lng;
  }

  const latSpan = maxLat - minLat;
  const lngSpan = maxLng - minLng;

  if (latSpan < 0.00003 && lngSpan < 0.00003) {
    return [
      {x: 38, y: 56},
      {x: 62, y: 44},
    ];
  }

  const maxSpan = Math.max(latSpan, lngSpan);
  const latPad = (maxSpan - latSpan) / 2;
  const lngPad = (maxSpan - lngSpan) / 2;

  return sampled.map((pt) => {
    const normX = (pt.lng - (minLng - lngPad)) / maxSpan;
    const normY = 1 - (pt.lat - (minLat - latPad)) / maxSpan;
    return {
      x: Math.round((14 + normX * 72) * 10) / 10,
      y: Math.round((16 + normY * 68) * 10) / 10,
    };
  });
}
