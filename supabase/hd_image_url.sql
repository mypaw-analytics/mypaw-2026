-- 마포스토어 고화질 제품 사진 칸 추가 (한 번만 실행)
alter table public.store_products add column if not exists hd_image_url text;

-- 예시: 상품 하나에 고화질 사진 주소 넣기 (상품 이름과 주소만 바꿔서 실행)
-- update public.store_products
--   set hd_image_url = 'https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/....jpg'
--   where name = '나이트가디언 충전식 LED 산책 라이트'
-- returning name, hd_image_url;
