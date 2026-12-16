/**
 * 산책 완료 공유 카드 이미지 만들기 (1080 x 1350, 인스타 피드 비율)
 * 캔버스로 그려서 PNG Blob을 돌려줘요.
 */

export interface WalkShareCardData {
  dogNames: string[];
  dogPhotoUrl?: string;
  durationMinutes: number;
  distanceKm?: number;
  streakDays: number;
  dateLabel: string; // 예: 12월 17일 (수)
  pathCoords?: {lat: number; lng: number}[];
  /** 실제 지도 배경을 그릴지 (기본 true). 끄면 경로 모양만 그려요 */
  showMap?: boolean;
}

const W = 1080;
const H = 1350;
const FONT = "'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
const COLORS = {
  bgTop: '#FFF3EA',
  bgBottom: '#FDF8F2',
  accent: '#E87A54',
  accentSoft: '#F4C3A9',
  text: '#2D2622',
  sub: '#7A6F67',
  card: '#FFFFFF',
  line: '#F2DFCD',
};
const LOGO_SRC = '/assets/aistudio/logo-horizontal-1200w_86df970e.png';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function ensureFonts(): Promise<void> {
  try {
    if (typeof document === 'undefined' || !document.fonts) return;
    await Promise.race([
      Promise.all([
        document.fonts.load(`700 64px ${FONT}`),
        document.fonts.load(`500 32px ${FONT}`),
      ]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {
    // 시스템 글꼴로 그려요
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 이름 뒤에 '와/과'를 받침에 맞게 붙여요 */
function withWa(name: string): string {
  const code = name.trim().slice(-1).charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return `${name}와`;
  return `${name}${code % 28 === 0 ? '와' : '과'}`;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startSize: number, weight: number): number {
  let size = startSize;
  ctx.font = `${weight} ${size}px ${FONT}`;
  while (ctx.measureText(text).width > maxWidth && size > 28) {
    size -= 2;
    ctx.font = `${weight} ${size}px ${FONT}`;
  }
  return size;
}

function drawPaw(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.25, s * 0.42, s * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  const toes: [number, number][] = [
    [-0.42, -0.2],
    [-0.15, -0.45],
    [0.15, -0.45],
    [0.42, -0.2],
  ];
  for (const [dx, dy] of toes) {
    ctx.beginPath();
    ctx.ellipse(cx + dx * s, cy + dy * s, s * 0.15, s * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- 사는 곳 보호: 출발·도착 주변 가리기 ----
export const PRIVACY_TRIM_METERS = 200;

function distanceMeters(a: {lat: number; lng: number}, b: {lat: number; lng: number}): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * 경로의 앞뒤를 각각 trimMeters만큼 잘라내요 (운동 기록 앱의 '개인정보 보호 구역'과 같은 방식).
 * 집에서 출발해 집으로 돌아오는 산책이라도 집 위치가 경로 끝점으로 드러나지 않아요.
 * 잘라낸 뒤 남는 경로가 없으면 빈 배열을 돌려줘요.
 */
export function trimRouteEnds(
  coords: {lat: number; lng: number}[],
  trimMeters = PRIVACY_TRIM_METERS,
): {lat: number; lng: number}[] {
  if (coords.length < 2) return [];
  const cumulative: number[] = [0];
  for (let i = 1; i < coords.length; i += 1) {
    cumulative.push(cumulative[i - 1] + distanceMeters(coords[i - 1], coords[i]));
  }
  const total = cumulative[cumulative.length - 1];
  if (total <= trimMeters * 2 + 50) return [];
  return coords.filter((_, i) => cumulative[i] >= trimMeters && cumulative[i] <= total - trimMeters);
}

// ---- 실제 지도 배경 (OpenStreetMap 타일) ----
const TILE_SIZE = 256;
const TILE_URL = (z: number, x: number, y: number) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;

function lngToWorldX(lng: number, z: number) {
  return ((lng + 180) / 360) * TILE_SIZE * 2 ** z;
}
function latToWorldY(lat: number, z: number) {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE_SIZE * 2 ** z;
}

/**
 * 경로가 들어가는 범위의 지도 타일만 받아서 박스 크기의 캔버스로 그려요.
 * 타일을 못 받거나(오프라인 등) 캔버스로 쓸 수 없으면 null을 돌려줘서 기존 그림으로 대체해요.
 * 지도 이미지 안에 OpenStreetMap 출처 표기를 함께 넣어요.
 */
async function renderMapBackground(
  coords: {lat: number; lng: number}[],
  w: number,
  h: number,
): Promise<{canvas: HTMLCanvasElement; project: (c: {lat: number; lng: number}) => [number, number]} | null> {
  try {
    const pad = 90;
    const lats = coords.map((c) => c.lat);
    const lngs = coords.map((c) => c.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    // 경로가 박스 안에 들어가는 가장 큰 확대 수준 (너무 가까우면 지도가 휑해서 17까지만)
    let z = 17;
    for (; z > 3; z -= 1) {
      const spanX = lngToWorldX(maxLng, z) - lngToWorldX(minLng, z);
      const spanY = latToWorldY(minLat, z) - latToWorldY(maxLat, z);
      if (spanX <= w - pad * 2 && spanY <= h - pad * 2) break;
    }

    const cx = (lngToWorldX(minLng, z) + lngToWorldX(maxLng, z)) / 2;
    const cy = (latToWorldY(maxLat, z) + latToWorldY(minLat, z)) / 2;
    const left = cx - w / 2;
    const top = cy - h / 2;
    const maxTile = 2 ** z;

    const tiles: {x: number; y: number}[] = [];
    for (let tx = Math.floor(left / TILE_SIZE); tx <= Math.floor((left + w) / TILE_SIZE); tx += 1) {
      for (let ty = Math.floor(top / TILE_SIZE); ty <= Math.floor((top + h) / TILE_SIZE); ty += 1) {
        if (ty >= 0 && ty < maxTile) tiles.push({x: tx, y: ty});
      }
    }
    if (tiles.length > 16) return null;

    const images = await Promise.race([
      Promise.all(
        tiles.map(
          (t) =>
            new Promise<HTMLImageElement | null>((resolve) => {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.onload = () => resolve(img);
              img.onerror = () => resolve(null);
              img.src = TILE_URL(z, ((t.x % maxTile) + maxTile) % maxTile, t.y);
            }),
        ),
      ),
      new Promise<null>((r) => setTimeout(() => r(null), 6000)),
    ]);
    if (!images || images.some((img) => img === null)) return null;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    tiles.forEach((t, i) => {
      ctx.drawImage(images[i] as HTMLImageElement, t.x * TILE_SIZE - left, t.y * TILE_SIZE - top);
    });
    // 캔버스가 '오염'되었는지(교차 출처 제한) 확인 - 오염되면 이미지 저장이 막혀요
    ctx.getImageData(0, 0, 1, 1);

    // 카드 분위기에 맞게 살짝 따뜻하고 밝게
    ctx.fillStyle = 'rgba(255, 243, 234, 0.28)';
    ctx.fillRect(0, 0, w, h);

    // 출처 표기
    ctx.font = `500 22px ${FONT}`;
    const credit = '© OpenStreetMap contributors';
    const tw = ctx.measureText(credit).width;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(w - tw - 36, h - 44, tw + 20, 32);
    ctx.fillStyle = '#5B524C';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(credit, w - 26, h - 28);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    const project = (c: {lat: number; lng: number}): [number, number] => [
      lngToWorldX(c.lng, z) - left,
      latToWorldY(c.lat, z) - top,
    ];
    return {canvas, project};
  } catch {
    return null;
  }
}

function strokeRoute(ctx: CanvasRenderingContext2D, points: [number, number][]) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 24;
  ctx.stroke();
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 12;
  ctx.stroke();
  const [sx, sy] = points[0];
  const [ex, ey] = points[points.length - 1];
  // 출발: 흰 원, 도착: 주황 원
  ctx.lineWidth = 6;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = COLORS.accent;
  ctx.beginPath();
  ctx.arc(sx, sy, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.accent;
  ctx.strokeStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ex, ey, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawRoute(
  ctx: CanvasRenderingContext2D,
  coords: {lat: number; lng: number}[],
  box: {x: number; y: number; w: number; h: number},
) {
  const lats = coords.map((c) => c.lat);
  const lngs = coords.map((c) => c.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const midLat = (minLat + maxLat) / 2;
  // 경도는 위도에 따라 길이가 달라서 보정
  const lngScale = Math.cos((midLat * Math.PI) / 180);
  const spanX = Math.max((maxLng - minLng) * lngScale, 1e-6);
  const spanY = Math.max(maxLat - minLat, 1e-6);
  const pad = 40;
  const scale = Math.min((box.w - pad * 2) / spanX, (box.h - pad * 2) / spanY);
  const offX = box.x + (box.w - spanX * scale) / 2;
  const offY = box.y + (box.h - spanY * scale) / 2;
  const toXY = (c: {lat: number; lng: number}) => [
    offX + (c.lng - minLng) * lngScale * scale,
    offY + (maxLat - c.lat) * scale,
  ];

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COLORS.accentSoft;
  ctx.lineWidth = 22;
  ctx.beginPath();
  coords.forEach((c, i) => {
    const [x, y] = toXY(c);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 10;
  ctx.stroke();

  const [sx, sy] = toXY(coords[0]);
  const [ex, ey] = toXY(coords[coords.length - 1]);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 6;
  for (const [x, y] of [
    [sx, sy],
    [ex, ey],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export async function drawWalkShareCard(data: WalkShareCardData): Promise<Blob> {
  await ensureFonts();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');

  // 배경
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, COLORS.bgTop);
  bg.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.06;
  drawPaw(ctx, 930, 170, 150, COLORS.accent);
  drawPaw(ctx, 140, 1180, 120, COLORS.accent);
  ctx.globalAlpha = 1;

  // 상단: 날짜
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.sub;
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(data.dateLabel, 80, 120);

  // 강아지 사진 또는 발바닥
  const avatarCx = 180;
  const avatarCy = 250;
  const avatarR = 100;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 8, 0, Math.PI * 2);
  ctx.fill();
  const photo = data.dogPhotoUrl ? await loadImage(data.dogPhotoUrl) : null;
  if (photo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
    ctx.clip();
    const s = Math.max((avatarR * 2) / photo.width, (avatarR * 2) / photo.height);
    const dw = photo.width * s;
    const dh = photo.height * s;
    ctx.drawImage(photo, avatarCx - dw / 2, avatarCy - dh / 2, dw, dh);
    ctx.restore();
  } else {
    ctx.fillStyle = '#FFF1E8';
    ctx.beginPath();
    ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
    ctx.fill();
    drawPaw(ctx, avatarCx, avatarCy + 6, 110, COLORS.accent);
  }

  // 제목
  const names = data.dogNames.filter(Boolean);
  const nameLine =
    names.length === 0
      ? '오늘의 산책'
      : names.length === 1
        ? `${withWa(names[0])} 함께한`
        : `${names.slice(0, -1).join(', ')}, ${withWa(names[names.length - 1])} 함께한`;
  ctx.fillStyle = COLORS.text;
  const nameSize = fitText(ctx, nameLine, W - 320 - 80, 52, 700);
  ctx.font = `700 ${nameSize}px ${FONT}`;
  ctx.fillText(nameLine, 320, names.length === 0 ? 270 : 235);
  if (names.length > 0) {
    ctx.font = `700 52px ${FONT}`;
    ctx.fillStyle = COLORS.accent;
    ctx.fillText('오늘의 산책 완료!', 320, 305);
  }

  // 경로 영역
  const routeBox = {x: 80, y: 400, w: W - 160, h: 500};
  ctx.fillStyle = COLORS.card;
  roundRect(ctx, routeBox.x, routeBox.y, routeBox.w, routeBox.h, 48);
  ctx.fill();
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.stroke();
  const coords = (data.pathCoords ?? []).filter(
    (c) => Number.isFinite(c.lat) && Number.isFinite(c.lng),
  );
  const hasRoute =
    coords.length >= 2 &&
    Math.max(...coords.map((c) => c.lat)) - Math.min(...coords.map((c) => c.lat)) +
      (Math.max(...coords.map((c) => c.lng)) - Math.min(...coords.map((c) => c.lng))) >
      0.0002;
  // 지도를 보여줄 땐 출발·도착 200m를 잘라낸 경로만 써요 (지도 범위도 잘라낸 경로 기준)
  const mapCoords = data.showMap !== false ? trimRouteEnds(coords) : [];
  const map =
    mapCoords.length >= 2 ? await renderMapBackground(mapCoords, routeBox.w, routeBox.h) : null;
  if (map) {
    ctx.save();
    roundRect(ctx, routeBox.x, routeBox.y, routeBox.w, routeBox.h, 48);
    ctx.clip();
    ctx.drawImage(map.canvas, routeBox.x, routeBox.y);
    strokeRoute(
      ctx,
      mapCoords.map((c) => {
        const [x, y] = map.project(c);
        return [x + routeBox.x, y + routeBox.y] as [number, number];
      }),
    );
    ctx.restore();
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 3;
    roundRect(ctx, routeBox.x, routeBox.y, routeBox.w, routeBox.h, 48);
    ctx.stroke();
  } else if (hasRoute) {
    drawRoute(ctx, coords, routeBox);
  } else {
    ctx.globalAlpha = 0.9;
    drawPaw(ctx, W / 2, routeBox.y + routeBox.h / 2 - 20, 170, COLORS.accentSoft);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.sub;
    ctx.textAlign = 'center';
    ctx.font = `500 34px ${FONT}`;
    ctx.fillText('오늘도 즐거운 산책 완료', W / 2, routeBox.y + routeBox.h - 70);
    ctx.textAlign = 'left';
  }

  // 기록 3칸
  const stats: {label: string; value: string}[] = [
    {label: '산책 시간', value: `${data.durationMinutes}분`},
    {
      label: '산책 거리',
      value:
        data.distanceKm && data.distanceKm > 0
          ? data.distanceKm < 1
            ? `${Math.round(data.distanceKm * 1000)}m`
            : `${data.distanceKm.toFixed(2)}km`
          : '-',
    },
    {label: '연속 산책', value: `${Math.max(1, data.streakDays)}일째`},
  ];
  const gap = 24;
  const boxW = (W - 160 - gap * 2) / 3;
  const boxY = 940;
  const boxH = 200;
  stats.forEach((s, i) => {
    const x = 80 + i * (boxW + gap);
    ctx.fillStyle = COLORS.card;
    roundRect(ctx, x, boxY, boxW, boxH, 36);
    ctx.fill();
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.sub;
    ctx.font = `500 30px ${FONT}`;
    ctx.fillText(s.label, x + boxW / 2, boxY + 72);
    ctx.fillStyle = COLORS.text;
    const size = fitText(ctx, s.value, boxW - 40, 62, 800);
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.fillText(s.value, x + boxW / 2, boxY + 152);
  });
  ctx.textAlign = 'left';

  // 하단: 로고 + 주소
  const logo = await loadImage(LOGO_SRC);
  if (logo) {
    const lw = 260;
    const lh = (logo.height / logo.width) * lw;
    ctx.drawImage(logo, 80, 1235 - lh / 2, lw, lh);
  } else {
    ctx.fillStyle = COLORS.accent;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText('마이포우', 80, 1250);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.sub;
  ctx.font = `500 30px ${FONT}`;
  ctx.fillText('mypaw-2026.vercel.app', W - 80, 1248);
  ctx.textAlign = 'left';

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob failed'))), 'image/png');
  });
}

export function formatShareDateLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = y && m && d ? new Date(y, m - 1, d) : new Date();
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${days[date.getDay()]})`;
}

/** 저장한 산책 기록으로 공유 카드 데이터를 만들어요 */
export function buildWalkShareData(
  log: {
    date: string;
    durationMinutes: number;
    dogIds: string[];
    routeDistanceKm?: number;
    pathCoords?: {lat: number; lng: number}[];
  },
  dogs: {id: string; name: string; photoUrl?: string}[],
  streakDays: number,
): WalkShareCardData {
  const walkDogs = log.dogIds
    .map((id) => dogs.find((d) => d.id === id))
    .filter((d): d is {id: string; name: string; photoUrl?: string} => Boolean(d));
  return {
    dogNames: walkDogs.map((d) => d.name),
    dogPhotoUrl: walkDogs.find((d) => d.photoUrl)?.photoUrl,
    durationMinutes: log.durationMinutes,
    distanceKm: log.routeDistanceKm,
    streakDays,
    dateLabel: formatShareDateLabel(log.date),
    pathCoords: log.pathCoords,
  };
}
