-- Lets the site start the user's own Claude task. One row per user who set it up.
-- key_sealed is encrypted by the website before it is saved. The database never holds the readable key.
create table public.claude_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  task_id text not null check (task_id ~ '^trig_[A-Za-z0-9]{8,100}$'),
  key_sealed text not null check (length(key_sealed) between 1 and 2000),
  last_started_at timestamptz,
  problem text not null default '' check (length(problem) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.claude_tasks enable row level security;
revoke all on public.claude_tasks from anon, authenticated;
grant select, insert, update, delete on public.claude_tasks to authenticated;
grant all on public.claude_tasks to service_role;
create policy "read own rows" on public.claude_tasks for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own rows" on public.claude_tasks for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own rows" on public.claude_tasks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own rows" on public.claude_tasks for delete to authenticated using ((select auth.uid()) = user_id);
-- A connected app, such as Claude through the connector, has no business here at all.
create policy "not for connected apps" on public.claude_tasks as restrictive for all to authenticated
  using ((select auth.jwt()) ->> 'client_id' is null) with check ((select auth.jwt()) ->> 'client_id' is null);
create trigger set_updated_at before update on public.claude_tasks for each row execute function public.set_updated_at();
