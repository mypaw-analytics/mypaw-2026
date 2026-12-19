/**
 * 상품 이미지에서 "제품이 있는 영역"만 찾아내요.
 *
 * 쿠팡 제휴 배너처럼 위아래에 빈 여백, 상품명·가격·로고 글씨 줄이 붙은 이미지가 많아요.
 * 1) 테두리 색으로 배경색을 알아내고
 * 2) 줄(가로 한 줄)마다 배경과 다른 픽셀이 있는지 세서 "내용 덩어리(띠)"로 묶은 뒤
 * 3) 가장 큰 덩어리(= 제품 사진)를 고르고, 바로 붙어 있는 큰 덩어리만 합쳐요.
 *    얇은 글씨 줄(가격·상품명·로고)은 높이가 작아서 빠져요.
 * 4) 그 영역 안에서 좌우 여백도 잘라내고, 제품이 잘리지 않게 여유를 조금 둬요.
 */

export interface CropRect {
  /** 모두 0~1 비율 */
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Band {
  start: number;
  end: number; // 포함
}

function colorDistance(data: Uint8ClampedArray, i: number, bg: [number, number, number]): number {
  return Math.max(
    Math.abs(data[i] - bg[0]),
    Math.abs(data[i + 1] - bg[1]),
    Math.abs(data[i + 2] - bg[2]),
  );
}

/** 테두리 픽셀 중 가장 흔한 색 = 배경색 */
function detectBackground(data: Uint8ClampedArray, width: number, height: number): [number, number, number] {
  const counts = new Map<string, {n: number; rgb: [number, number, number]}>();
  const add = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    // 비슷한 색끼리 묶으려고 16단계로 뭉개요
    const key = `${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`;
    const item = counts.get(key);
    if (item) item.n += 1;
    else counts.set(key, {n: 1, rgb: [data[i], data[i + 1], data[i + 2]]});
  };
  for (let x = 0; x < width; x += 1) {
    add(x, 0);
    add(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    add(0, y);
    add(width - 1, y);
  }
  let best: [number, number, number] = [255, 255, 255];
  let bestN = -1;
  counts.forEach(({n, rgb}) => {
    if (n > bestN) {
      bestN = n;
      best = rgb;
    }
  });
  return best;
}

export function findProductCrop(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): CropRect | null {
  if (width < 8 || height < 8) return null;
  // 배너에 흔한 얇은 테두리선은 내용이 아니라서, 가장자리 2%는 빼고 봐요
  const m = Math.max(2, Math.round(Math.min(width, height) * 0.02));
  if (width - 2 * m < 8 || height - 2 * m < 8) return null;
  const inner = new Uint8ClampedArray((width - 2 * m) * (height - 2 * m) * 4);
  for (let y = m; y < height - m; y += 1) {
    const from = (y * width + m) * 4;
    inner.set(data.subarray(from, from + (width - 2 * m) * 4), (y - m) * (width - 2 * m) * 4);
  }
  const r = findCropInner(inner, width - 2 * m, height - 2 * m);
  if (!r) return null;
  if (r.w >= 1 && r.h >= 1) return r;
  const iw = width - 2 * m;
  const ih = height - 2 * m;
  return {
    x: (m + r.x * iw) / width,
    y: (m + r.y * ih) / height,
    w: (r.w * iw) / width,
    h: (r.h * ih) / height,
  };
}

function findCropInner(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): CropRect | null {
  const bg = detectBackground(data, width, height);
  const THRESHOLD = 24;

  // 줄마다 "내용 픽셀" 비율
  const rowInk = new Array<number>(height).fill(0);
  for (let y = 0; y < height; y += 1) {
    let n = 0;
    for (let x = 0; x < width; x += 1) {
      if (colorDistance(data, (y * width + x) * 4, bg) > THRESHOLD) n += 1;
    }
    rowInk[y] = n / width;
  }

  // 아주 작은 점(노이즈)은 빈 줄로 봐요
  const isInkRow = (y: number) => rowInk[y] > 0.006;

  // 띠로 묶기 (사이 빈 줄이 높이의 1% 이하면 같은 띠)
  const smallGap = Math.max(1, Math.round(height * 0.01));
  const bands: Band[] = [];
  let cur: Band | null = null;
  let gap = 0;
  for (let y = 0; y < height; y += 1) {
    if (isInkRow(y)) {
      if (cur && gap <= smallGap) {
        cur.end = y;
      } else {
        if (cur) bands.push(cur);
        cur = {start: y, end: y};
      }
      gap = 0;
    } else if (cur) {
      gap += 1;
    }
  }
  if (cur) bands.push(cur);
  if (!bands.length) return null;

  const bandHeight = (b: Band) => b.end - b.start + 1;
  let mainIdx = 0;
  bands.forEach((b, i) => {
    if (bandHeight(b) > bandHeight(bands[mainIdx])) mainIdx = i;
  });

  // 제품 사진 덩어리가 중간에 빈 줄로 나뉜 경우(예: 제품 두 개가 위아래로 놓인 사진) 합쳐요.
  // 붙어 있고(간격 6% 이하) 충분히 큰(높이 12% 이상) 덩어리만 합치고, 얇은 글씨 줄은 빼요.
  const mergeGap = height * 0.06;
  const bigEnough = height * 0.12;
  let top = bands[mainIdx].start;
  let bottom = bands[mainIdx].end;
  for (let i = mainIdx - 1; i >= 0; i -= 1) {
    if (top - bands[i].end <= mergeGap && bandHeight(bands[i]) >= bigEnough) top = bands[i].start;
    else break;
  }
  for (let i = mainIdx + 1; i < bands.length; i += 1) {
    if (bands[i].start - bottom <= mergeGap && bandHeight(bands[i]) >= bigEnough) bottom = bands[i].end;
    else break;
  }

  // 덩어리가 너무 작으면(이미지 높이의 25% 미만) 판단을 믿기 어려워서 전체를 보여줘요
  if (bottom - top + 1 < height * 0.25 && bands.length > 1) {
    top = bands[0].start;
    bottom = bands[bands.length - 1].end;
  }

  // 좌우 여백
  let left = width;
  let right = -1;
  for (let y = top; y <= bottom; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (colorDistance(data, (y * width + x) * 4, bg) > THRESHOLD) {
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }
  }
  if (right < left) return null;

  // 제품이 잘리지 않게 여유 두기 (긴 변의 4%)
  const pad = Math.round(Math.max(bottom - top, right - left) * 0.04);
  top = Math.max(0, top - pad);
  bottom = Math.min(height - 1, bottom + pad);
  left = Math.max(0, left - pad);
  right = Math.min(width - 1, right + pad);

  const rect = {
    x: left / width,
    y: top / height,
    w: (right - left + 1) / width,
    h: (bottom - top + 1) / height,
  };

  // 거의 안 잘리면 그대로 보여주는 게 나아요
  if (rect.w > 0.97 && rect.h > 0.97) return {x: 0, y: 0, w: 1, h: 1};
  return rect;
}
