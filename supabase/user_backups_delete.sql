-- '내 데이터 모두 삭제' 기능용: 본인 백업만 삭제할 수 있게 허용 (한 번만 실행)
grant delete on public.user_backups to authenticated;
drop policy if exists "own backup delete" on public.user_backups;
create policy "own backup delete" on public.user_backups
  for delete to authenticated
  using (auth.uid() = user_id);
