/**
 * 상품 이미지 분석용 중계 (Vercel Edge 함수)
 * 브라우저는 다른 사이트(쿠팡 CDN) 이미지의 픽셀을 읽을 수 없어서,
 * 같은 주소(/api/product-image)로 받아와야 제품 영역을 분석할 수 있어요.
 * 아무 사이트나 중계하지 않도록 쿠팡 이미지 서버만 허용해요.
 */
export const config = {runtime: 'edge'};

const ALLOWED_HOST = /(^|\.)coupangcdn\.com$/i;

export default async function handler(request: Request): Promise<Response> {
  const target = new URL(request.url).searchParams.get('url');
  if (!target) return new Response('missing url', {status: 400});

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return new Response('bad url', {status: 400});
  }
  if (parsed.protocol !== 'https:' || !ALLOWED_HOST.test(parsed.hostname)) {
    return new Response('host not allowed', {status: 403});
  }

  const upstream = await fetch(parsed.toString(), {headers: {Accept: 'image/*'}});
  const type = upstream.headers.get('content-type') ?? '';
  if (!upstream.ok || !type.startsWith('image/')) {
    return new Response('upstream error', {status: 502});
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=86400, s-maxage=604800',
    },
  });
}
