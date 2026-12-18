import {RoutePoint} from '../types';
import {ChallengeBadge} from './badges';

export type WalkCardThemeId = 'sunset' | 'forest' | 'dusk';

export interface WalkCardTheme {
  id: WalkCardThemeId;
  label: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  accentSoft: string;
  textPrimary: string;
  textSecondary: string;
  surfaceBg: string;
  borderColor: string;
  isDark: boolean;
}

export const WALK_CARD_THEMES: Record<WalkCardThemeId, WalkCardTheme> = {
  sunset: {
    id: 'sunset',
    label: '따뜻한 노을',
    bgStart: '#FFF6ED',
    bgEnd: '#FCE4D0',
    accent: '#E87A54',
    accentSoft: '#FDE9DC',
    textPrimary: '#2D2622',
    textSecondary: '#6B5D54',
    surfaceBg: '#FFFFFF',
    borderColor: '#F0D7C2',
    isDark: false,
  },
  forest: {
    id: 'forest',
    label: '싱그러운 숲',
    bgStart: '#F2F9F4',
    bgEnd: '#DFF0E4',
    accent: '#356F4B',
    accentSoft: '#E3F2E7',
    textPrimary: '#1F3126',
    textSecondary: '#4E6557',
    surfaceBg: '#FFFFFF',
    borderColor: '#C8E1CF',
    isDark: false,
  },
  dusk: {
    id: 'dusk',
    label: '포근한 밤산책',
    bgStart: '#2D2622',
    bgEnd: '#433832',
    accent: '#F59E7A',
    accentSoft: '#4E413A',
    textPrimary: '#FFF9F3',
    textSecondary: '#D8CBC0',
    surfaceBg: '#39302B',
    borderColor: '#584B43',
    isDark: true,
  },
};

export interface EmotionalWalkCardData {
  date: string;
  formattedDate: string;
  dogNamesText: string;
  routeTitle: string;
  totalMinutes: number;
  totalDistanceKm: number;
  walkCountThatDay: number;
  streakDays: number;
  memo?: string;
  photoUrl?: string;
  routePoints: RoutePoint[];
  unlockedBadges: ChallengeBadge[];
}

/** 이름 뒤에 받침에 맞는 '와/과'를 붙여요 (예: 우리 반려견과, 코코와) */
export function withWa(name: string): string {
  const trimmed = name.trim();
  const last = trimmed.charCodeAt(trimmed.length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) {
    return `${trimmed}${(last - 0xac00) % 28 === 0 ? '와' : '과'}`;
  }
  return `${trimmed}와`;
}

export function formatKoreanCardDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return dateStr;
  }
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  const dayLabel = weekdays[dt.getDay()] ?? '';
  return `${y}년 ${m}월 ${d}일 ${dayLabel}요일`;
}

export function buildEmotionalSummaryText(data: EmotionalWalkCardData): string {
  const badgeLine =
    data.unlockedBadges.length > 0
      ? `획득 배지: ${data.unlockedBadges.map((b) => b.title).join(', ')}`
      : '오늘도 반려견과 건강한 발걸음을 채웠어요';

  return [
    `[마이포우 감성 산책 카드] ${data.formattedDate}`,
    `${withWa(data.dogNamesText)} 함께한 하루 산책 (${data.routeTitle})`,
    `총 산책 시간 ${data.totalMinutes}분 · 총 이동 거리 ${data.totalDistanceKm.toFixed(1)}km · 연속 ${data.streakDays}일`,
    badgeLine,
  ].join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const chars = Array.from(text.trim());
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    const candidate = current + ch;
    if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length === maxLines) {
        const last = lines[lines.length - 1];
        lines[lines.length - 1] =
          last.length > 1 ? `${last.slice(0, -1)}…` : `${last}…`;
        return lines;
      }
    } else {
      current = candidate;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

export async function renderWalkCardPngBlob(
  data: EmotionalWalkCardData,
  themeId: WalkCardThemeId,
): Promise<Blob> {
  const theme = WALK_CARD_THEMES[themeId];
  const width = 1080;
  const height = 1350;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // 1. Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, theme.bgStart);
  grad.addColorStop(1, theme.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient circles
  ctx.save();
  ctx.globalAlpha = theme.isDark ? 0.14 : 0.32;
  ctx.fillStyle = theme.accentSoft;
  ctx.beginPath();
  ctx.arc(920, 170, 230, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(140, 1180, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Main Editorial Postcard Frame
  const pad = 64;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  ctx.save();
  ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.38)' : 'rgba(45,38,34,0.08)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.fillStyle = theme.surfaceBg;
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.strokeStyle = theme.borderColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  const innerX = cardX + 56;
  const innerW = cardW - 112;

  // 3. Header metadata
  ctx.fillStyle = theme.accent;
  ctx.font = '700 26px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  ctx.fillText('마이포우 · 하루의 산책 요약', innerX, cardY + 78);

  ctx.fillStyle = theme.textSecondary;
  ctx.font = '500 24px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  const dateMeasure = ctx.measureText(data.formattedDate);
  ctx.fillText(data.formattedDate, innerX + innerW - dateMeasure.width, cardY + 78);

  // 4. Headline
  ctx.fillStyle = theme.textPrimary;
  ctx.font = '700 44px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  const headline = `${withWa(data.dogNamesText)} 걸은 오늘`;
  ctx.fillText(headline, innerX, cardY + 146);

  ctx.fillStyle = theme.textSecondary;
  ctx.font = '500 26px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  const subline =
    data.walkCountThatDay > 1
      ? `${data.routeTitle} 외 총 ${data.walkCountThatDay}회의 발걸음`
      : data.routeTitle;
  ctx.fillText(subline, innerX, cardY + 190);

  // 5. Visual Centerpiece (Photo if present + Route trace box)
  const mediaY = cardY + 230;
  const mediaH = 380;

  drawRoundedRect(ctx, innerX, mediaY, innerW, mediaH, 30);
  ctx.fillStyle = theme.isDark ? '#2B231F' : '#F6F1EA';
  ctx.fill();
  ctx.strokeStyle = theme.borderColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  let drewPhoto = false;
  if (data.photoUrl) {
    const img = await loadImageSafe(data.photoUrl);
    if (img) {
      ctx.save();
      drawRoundedRect(ctx, innerX, mediaY, innerW, mediaH, 30);
      ctx.clip();
      const scale = Math.max(innerW / img.width, mediaH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const drawX = innerX + (innerW - drawW) / 2;
      const drawY = mediaY + (mediaH - drawH) / 2;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      // Subtle bottom scrim
      const scrim = ctx.createLinearGradient(0, mediaY + mediaH - 120, 0, mediaY + mediaH);
      scrim.addColorStop(0, 'rgba(0,0,0,0)');
      scrim.addColorStop(1, 'rgba(24,18,15,0.52)');
      ctx.fillStyle = scrim;
      ctx.fillRect(innerX, mediaY, innerW, mediaH);
      ctx.restore();
      drewPhoto = true;
    }
  }

  // Draw Route Trace (either full frame if no photo, or sleek corner badge overlay if photo exists)
  const pts = data.routePoints;
  if (pts.length >= 2) {
    const mapBoxX = drewPhoto ? innerX + innerW - 230 : innerX + 36;
    const mapBoxY = drewPhoto ? mediaY + mediaH - 150 : mediaY + 32;
    const mapBoxW = drewPhoto ? 204 : innerW - 72;
    const mapBoxH = drewPhoto ? 124 : mediaH - 64;

    if (drewPhoto) {
      ctx.save();
      drawRoundedRect(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH, 20);
      ctx.fillStyle = 'rgba(255, 253, 249, 0.9)';
      ctx.fill();
      ctx.restore();
    }

    const padMap = 16;
    const sx = (px: number) => mapBoxX + padMap + (px / 100) * (mapBoxW - padMap * 2);
    const sy = (py: number) => mapBoxY + padMap + (py / 100) * (mapBoxH - padMap * 2);

    // Soft halo
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sx(pts[0].x), sy(pts[0].y));
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(sx(pts[i].x), sy(pts[i].y));
    }
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = drewPhoto ? 10 : 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Main route line
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sx(pts[0].x), sy(pts[0].y));
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(sx(pts[i].x), sy(pts[i].y));
    }
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = drewPhoto ? 4.5 : 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Start & end dots
    const first = pts[0];
    const last = pts[pts.length - 1];
    ctx.fillStyle = '#356F4B';
    ctx.beginPath();
    ctx.arc(sx(first.x), sy(first.y), drewPhoto ? 6 : 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(sx(last.x), sy(last.y), drewPhoto ? 6 : 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 6. Emotional Quote / Memo
  const quoteY = mediaY + mediaH + 54;
  const quoteText = data.memo?.trim()
    ? `“${data.memo.trim()}”`
    : `“오늘도 ${withWa(data.dogNamesText)} 발맞춰 걸으며 행복한 추억을 남겼어요.”`;

  ctx.fillStyle = theme.textPrimary;
  ctx.font = '600 28px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  const quoteLines = wrapTextLines(ctx, quoteText, innerW, 2);
  quoteLines.forEach((line, idx) => {
    ctx.fillText(line, innerX, quoteY + idx * 40);
  });

  // 7. Metrics Row (Total Time, Total Distance, Streak)
  const metricsY = quoteY + 106;
  const metricGap = 22;
  const metricW = (innerW - metricGap * 2) / 3;
  const metricH = 140;

  const metrics = [
    {label: '하루 총 시간', value: `${data.totalMinutes}분`},
    {label: '하루 총 거리', value: `${data.totalDistanceKm.toFixed(1)}km`},
    {label: '연속 산책', value: `${data.streakDays}일째`},
  ];

  metrics.forEach((m, idx) => {
    const mx = innerX + idx * (metricW + metricGap);
    drawRoundedRect(ctx, mx, metricsY, metricW, metricH, 24);
    ctx.fillStyle = theme.accentSoft;
    ctx.fill();

    ctx.fillStyle = theme.textSecondary;
    ctx.font = '600 22px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
    ctx.fillText(m.label, mx + 24, metricsY + 46);

    ctx.fillStyle = theme.textPrimary;
    ctx.font = '700 42px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
    ctx.fillText(m.value, mx + 24, metricsY + 106);
  });

  // 8. Earned Badges Summary Section
  const badgesY = metricsY + metricH + 44;
  ctx.fillStyle = theme.textSecondary;
  ctx.font = '600 22px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  ctx.fillText(
    `획득한 산책 배지 (${data.unlockedBadges.length})`,
    innerX,
    badgesY,
  );

  const badgeBoxY = badgesY + 24;
  const shownBadges = data.unlockedBadges.slice(0, 4);
  if (shownBadges.length === 0) {
    drawRoundedRect(ctx, innerX, badgeBoxY, innerW, 110, 24);
    ctx.fillStyle = theme.accentSoft;
    ctx.fill();
    ctx.fillStyle = theme.textSecondary;
    ctx.font = '500 24px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
    ctx.fillText(
      '첫 산책 배지를 향해 한 걸음씩 나아가고 있어요!',
      innerX + 28,
      badgeBoxY + 64,
    );
  } else {
    const colGap = 18;
    const colW = (innerW - colGap) / 2;
    const rowH = 78;
    shownBadges.forEach((badge, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = innerX + col * (colW + colGap);
      const by = badgeBoxY + row * (rowH + 16);

      drawRoundedRect(ctx, bx, by, colW, rowH, 20);
      ctx.fillStyle = theme.accentSoft;
      ctx.fill();

      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(bx + 36, by + rowH / 2, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('★', bx + 27.5, by + rowH / 2 + 6.5);

      ctx.fillStyle = theme.textPrimary;
      ctx.font = '700 23px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
      ctx.fillText(badge.title, bx + 64, by + 35);

      ctx.fillStyle = theme.textSecondary;
      ctx.font = '500 18px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
      ctx.fillText(badge.categoryLabel, bx + 64, by + 60);
    });
  }

  // Footer
  ctx.fillStyle = theme.textSecondary;
  ctx.font = '500 20px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  ctx.fillText('마이포우 · 매일의 작은 발걸음을 기록해요', innerX, cardY + cardH - 38);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to create PNG blob'));
      }
    }, 'image/png');
  });
}
