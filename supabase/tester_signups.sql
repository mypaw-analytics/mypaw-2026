-- 안드로이드 테스터 모집 팝업용 (한 번만 실행)
create table if not exists public.tester_signups (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) between 5 and 200),
  device_id text,
  created_at timestamptz not null default now()
);
alter table public.tester_signups enable row level security;

-- 앱(익명)은 추가만 가능하고, 목록은 볼 수 없어요. 목록은 Supabase Table Editor에서 확인하세요.
grant insert on public.tester_signups to anon, authenticated;
drop policy if exists "anyone can sign up" on public.tester_signups;
create policy "anyone can sign up" on public.tester_signups
  for insert to anon, authenticated
  with check (true);
