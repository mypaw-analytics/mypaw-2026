import {ReactElement, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {CropRect, findProductCrop} from '../utils/productImageCrop';

/**
 * 상품 이미지를 "제품 부분만" 보여줘요.
 * - 처음 한 번 이미지를 분석해서 제품 영역을 찾고, 결과는 폰에 저장해 다음부터는 바로 보여줘요.
 * - 제품 영역은 항상 칸 안에 통째로 들어가게(잘리지 않게) 맞춰요.
 * - 분석이 안 되면(이미지 서버 문제 등) 원본 전체를 잘림 없이 보여줘요.
 */

type CropInfo = {rect: CropRect; ar: number} | 'none';

const STORAGE_KEY = 'mypaw_product_crop_v1';
const memoryCache = new Map<string, CropInfo>();
const inflight = new Map<string, Promise<CropInfo>>();

function readStored(): Record<string, CropInfo> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Record<string, CropInfo>;
  } catch {
    return {};
  }
}

function writeStored(src: string, info: CropInfo) {
  try {
    const all = readStored();
    all[src] = info;
    // 너무 많아지지 않게 최근 200개만 남겨요
    const keys = Object.keys(all);
    if (keys.length > 200) keys.slice(0, keys.length - 200).forEach((k) => delete all[k]);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // 저장 공간이 막혀 있으면 이번 화면에서만 써요
  }
}

function getCached(src: string): CropInfo | undefined {
  const mem = memoryCache.get(src);
  if (mem) return mem;
  const stored = readStored()[src];
  if (stored) memoryCache.set(src, stored);
  return stored;
}

function analysisUrl(src: string): string {
  try {
    const u = new URL(src);
    if (/(^|\.)coupangcdn\.com$/i.test(u.hostname)) {
      return `/api/product-image?url=${encodeURIComponent(src)}`;
    }
  } catch {
    // 상대 주소 등은 그대로
  }
  return src;
}

function analyze(src: string): Promise<CropInfo> {
  const existing = inflight.get(src);
  if (existing) return existing;

  const job = new Promise<CropInfo>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve('none'), 8000);
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const nw = img.naturalWidth;
        const nh = img.naturalHeight;
        const scale = Math.min(1, 320 / Math.max(nw, nh));
        const w = Math.max(1, Math.round(nw * scale));
        const h = Math.max(1, Math.round(nh * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', {willReadFrequently: true});
        if (!ctx) return resolve('none');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const rect = findProductCrop(ctx.getImageData(0, 0, w, h).data, w, h);
        if (!rect) return resolve('none');
        resolve({rect, ar: (rect.w * nw) / (rect.h * nh)});
      } catch {
        // 픽셀을 읽을 수 없는 이미지
        resolve('none');
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve('none');
    };
    img.src = analysisUrl(src);
  }).then((info) => {
    memoryCache.set(src, info);
    writeStored(src, info);
    inflight.delete(src);
    return info;
  });

  inflight.set(src, job);
  return job;
}

export function SmartProductImage({
  src,
  alt,
  loading,
  onError,
  className = '',
}: {
  src: string;
  alt: string;
  loading?: 'lazy' | 'eager';
  onError?: () => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [info, setInfo] = useState<CropInfo | undefined>(() => getCached(src));
  const [box, setBox] = useState<{w: number; h: number} | null>(null);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const cached = getCached(src);
    setInfo(cached);
    setTimedOut(false);
    if (cached) return;
    let alive = true;
    void analyze(src).then((result) => {
      if (alive) setInfo(result);
    });
    // 분석이 늦어지면 일단 원본을 보여줘요
    const t = window.setTimeout(() => alive && setTimedOut(true), 2500);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [src]);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setBox({w: el.clientWidth, h: el.clientHeight});
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const crop = info && info !== 'none' && !(info.rect.w >= 1 && info.rect.h >= 1) ? info : null;
  const ready = info !== undefined || timedOut;

  let content: ReactElement;
  if (crop && box && box.w > 0 && box.h > 0) {
    // 제품 영역이 칸 안에 통째로 들어가는 크기
    const fitW = box.w / box.h > crop.ar ? box.h * crop.ar : box.w;
    const fitH = fitW / crop.ar;
    const imgW = fitW / crop.rect.w;
    const imgH = fitH / crop.rect.h;
    content = (
      <div className="relative overflow-hidden" style={{width: fitW, height: fitH}}>
        <img
          src={src}
          alt={alt}
          loading={loading}
          referrerPolicy="no-referrer"
          onError={onError}
          draggable={false}
          className="absolute max-w-none"
          style={{
            width: imgW,
            height: imgH,
            left: -crop.rect.x * imgW,
            top: -crop.rect.y * imgH,
          }}
        />
      </div>
    );
  } else {
    content = (
      <img
        src={src}
        alt={alt}
        loading={loading}
        referrerPolicy="no-referrer"
        onError={onError}
        draggable={false}
        className="w-full h-full object-contain"
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={`w-full h-full flex items-center justify-center transition-opacity duration-300 ${
        ready ? 'opacity-100' : 'opacity-0'
      } ${className}`}
    >
      {content}
    </div>
  );
}
