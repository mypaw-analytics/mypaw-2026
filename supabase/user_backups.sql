-- 마이포우 익명 자동 저장용 테이블
-- Supabase 대시보드 > SQL Editor에 붙여넣고 Run 하세요. (한 번만 실행)

create table if not exists public.user_backups (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_backups enable row level security;

-- 로그인한 사용자(익명 포함)에게 테이블 접근 권한 부여 (없으면 403 에러)
grant select, insert, update on public.user_backups to authenticated;

-- 각 사용자(익명 포함)는 자기 백업만 읽고 쓸 수 있어요.
drop policy if exists "own backup select" on public.user_backups;
create policy "own backup select" on public.user_backups
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "own backup insert" on public.user_backups;
create policy "own backup insert" on public.user_backups
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "own backup update" on public.user_backups;
create policy "own backup update" on public.user_backups
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Supabase가 새 테이블을 바로 인식하도록 새로고침
notify pgrst, 'reload schema';
