-- Saves that touch several rows happen in one step, so a failure leaves the old work in place.
-- These functions run with the caller's own rights, so Row Level Security still applies.

create function public.save_guide(new_content jsonb, new_sources jsonb default '[]') returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  current_id uuid;
begin
  select id into current_id from public.guides where user_id = me and not is_previous for update;
  if current_id is null then
    insert into public.guides (content, sources) values (new_content, new_sources) returning id into current_id;
    return current_id;
  end if;
  insert into public.guides (user_id, content, sources, saved_at, is_previous)
    select user_id, content, sources, saved_at, true from public.guides where id = current_id
    on conflict on constraint guides_one_of_each do nothing;
  if not found then
    update public.guides p set content = c.content, sources = c.sources, saved_at = c.saved_at
      from public.guides c where c.id = current_id and p.user_id = me and p.is_previous;
  end if;
  update public.guides set content = new_content, sources = new_sources, saved_at = now() where id = current_id;
  return current_id;
end $$;

create function public.undo_guide() returns void
language plpgsql security invoker set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  update public.guides c set content = p.content, sources = p.sources, saved_at = p.saved_at
    from public.guides p where p.user_id = me and p.is_previous and c.user_id = me and not c.is_previous;
  if not found then raise exception 'There is no earlier guide to restore.'; end if;
  delete from public.guides where user_id = me and is_previous;
end $$;

create function public.save_theory(theory uuid, new_content jsonb, new_sources jsonb, new_name text, new_role text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.theory_versions (theory_id, content)
    select id, content || jsonb_build_object('name', name, 'role', role, 'written_at', written_at)
    from public.theories where id = theory and status = 'done';
  update public.theories
    set content = new_content, sources = new_sources, status = 'done', written_at = now(),
        name = coalesce(nullif(new_name, ''), name), role = coalesce(nullif(role, ''), new_role, '')
    where id = theory;
  if not found then raise exception 'This theory is not in the library.'; end if;
end $$;

-- Limit on connector requests: one counter per user. Users can see it but only the function can change it.
create table public.request_counts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  window_start timestamptz not null default now(),
  requests integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.request_counts enable row level security;
revoke all on public.request_counts from anon, authenticated;
grant select on public.request_counts to authenticated;
grant all on public.request_counts to service_role;
create policy "read own rows" on public.request_counts for select to authenticated using ((select auth.uid()) = user_id);

create function public.register_request() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  used integer;
begin
  if me is null then return false; end if;
  insert into public.request_counts as c (user_id, requests) values (me, 1)
    on conflict (user_id) do update set
      requests = case when c.window_start < now() - interval '1 minute' then 1 else c.requests + 1 end,
      window_start = case when c.window_start < now() - interval '1 minute' then now() else c.window_start end,
      updated_at = now()
    returning requests into used;
  return used <= 120;
end $$;

-- Uploaded text is removed after 7 days, and work that was waiting for it says so.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create function private.remove_expired_texts() returns void
language sql security definer set search_path = '' as $$
  update public.jobs j set status = 'failed', completed_at = now(),
    error = 'The uploaded text was deleted after 7 days without being read. Upload the PDF again.'
    where j.kind = 'read_text' and j.status = 'waiting'
      and exists (select 1 from public.paper_texts t where t.paper_id = j.target_id and t.expires_at <= now());
  delete from public.paper_texts where expires_at <= now();
$$;
create extension if not exists pg_cron;
select cron.schedule('remove-expired-paper-texts', '7 * * * *', 'select private.remove_expired_texts()');

revoke execute on all functions in schema public from public, anon;
grant execute on function public.save_guide, public.undo_guide, public.save_theory, public.register_request to authenticated;
grant execute on function public.json_fits, public.set_updated_at, public.remove_jobs_of_deleted_item to authenticated, service_role;
revoke all on all functions in schema private from public;

-- Open pages update by themselves. Row Level Security also applies to these messages.
alter publication supabase_realtime add table public.profiles, public.guides, public.theories, public.papers,
  public.researchers, public.radar_items, public.notes, public.jobs;
