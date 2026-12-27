-- A user can have several research areas. A row in profiles is now one area: its focus, its questions and its scan settings.
-- Guides, theories, new research, notes and jobs belong to one area. Papers and researchers can be in several.

alter table public.profiles drop constraint profiles_user_id_key;
alter table public.profiles add constraint profiles_user_id_id_key unique (user_id, id);
alter table public.profiles add column archived_at timestamptz;
-- Names are how the user and Claude tell areas apart. This also allows only one area without a name.
create unique index profiles_one_per_name on public.profiles (user_id, lower(name));

-- Someone may have added things before describing their research. Those need an area too.
insert into public.profiles (user_id)
  select distinct x.user_id from (
    select user_id from public.guides union select user_id from public.theories union select user_id from public.papers
    union select user_id from public.researchers union select user_id from public.radar_items
    union select user_id from public.notes union select user_id from public.jobs
  ) x where not exists (select 1 from public.profiles p where p.user_id = x.user_id);

-- The area to use when none is named: only when there is no doubt. Otherwise the save is refused.
create function public.only_area() returns uuid
language sql stable security invoker set search_path = '' as $$
  select (array_agg(id))[1] from public.profiles where user_id = (select auth.uid()) having count(*) = 1
$$;

do $$
declare t text;
begin
  foreach t in array array['guides', 'theories', 'radar_items', 'notes', 'jobs'] loop
    execute format('alter table public.%I add column area_id uuid', t);
    -- Every user has exactly one area at this moment.
    execute format('update public.%I x set area_id = p.id from public.profiles p where p.user_id = x.user_id', t);
    execute format('alter table public.%I alter column area_id set default public.only_area(), alter column area_id set not null', t);
    -- The link includes user_id, so nothing can be put in another user's area.
    execute format('alter table public.%I add foreign key (user_id, area_id) references public.profiles (user_id, id) on delete cascade', t);
    execute format('create index on public.%I (user_id, area_id)', t);
  end loop;
end $$;

alter table public.guides drop constraint guides_one_of_each;
alter table public.guides add constraint guides_one_of_each unique (area_id, is_previous);
alter table public.theories drop constraint theories_user_id_slug_key;
alter table public.theories add constraint theories_area_id_slug_key unique (area_id, slug);

alter table public.jobs drop constraint jobs_kind_check;
alter table public.jobs add constraint jobs_kind_check
  check (kind in ('read_paper', 'read_text', 'similar_papers', 'write_theory', 'profile_researcher', 'build_guide', 'scan', 'ask', 'relate'));
drop index public.jobs_one_waiting;
create unique index jobs_one_waiting on public.jobs (user_id, area_id, kind, target_id) nulls not distinct
  where status = 'waiting' and kind <> 'ask';

alter table public.researchers add constraint researchers_user_id_id_key unique (user_id, id);

-- In which areas a paper or a researcher is, and why it matters there.
create table public.paper_areas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id uuid not null,
  paper_id uuid not null,
  relevance jsonb check (jsonb_typeof(relevance) = 'object' and public.json_fits(relevance, 60000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (area_id, paper_id),
  foreign key (user_id, area_id) references public.profiles (user_id, id) on delete cascade,
  foreign key (user_id, paper_id) references public.papers (user_id, id) on delete cascade
);
create index on public.paper_areas (user_id, area_id);
create index on public.paper_areas (user_id, paper_id);

create table public.researcher_areas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id uuid not null,
  researcher_id uuid not null,
  relevance jsonb check (jsonb_typeof(relevance) = 'object' and public.json_fits(relevance, 60000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (area_id, researcher_id),
  foreign key (user_id, area_id) references public.profiles (user_id, id) on delete cascade,
  foreign key (user_id, researcher_id) references public.researchers (user_id, id) on delete cascade
);
create index on public.researcher_areas (user_id, area_id);
create index on public.researcher_areas (user_id, researcher_id);

insert into public.paper_areas (user_id, area_id, paper_id, relevance)
  select x.user_id, p.id, x.id, case when x.status = 'done' then jsonb_build_object(
    'relevance', coalesce(x.summary -> 'relevance', '""'::jsonb), 'useInMyWork', coalesce(x.summary -> 'useInMyWork', '[]'::jsonb)) end
  from public.papers x join public.profiles p on p.user_id = x.user_id;
insert into public.researcher_areas (user_id, area_id, researcher_id, relevance)
  select x.user_id, p.id, x.id, case when x.status = 'done' then jsonb_build_object(
    'relevance', coalesce(x.profile -> 'howRelates', '""'::jsonb), 'useInMyWork', '[]'::jsonb) end
  from public.researchers x join public.profiles p on p.user_id = x.user_id;

do $$
declare t text;
begin
  foreach t in array array['paper_areas', 'researcher_areas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy "read own rows" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "add own rows" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "change own rows" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "delete own rows" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "connected apps cannot delete" on public.%I as restrictive for delete to authenticated using ((select auth.jwt()) ->> ''client_id'' is null)', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Taking a paper or researcher out of an area also removes the work that was waiting for it there.
create function public.remove_jobs_of_unlinked_item() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.jobs where user_id = old.user_id and area_id = old.area_id
    and target_id = (to_jsonb(old) ->> tg_argv[0])::uuid;
  return null;
end $$;
create trigger remove_jobs after delete on public.paper_areas for each row execute function public.remove_jobs_of_unlinked_item('paper_id');
create trigger remove_jobs after delete on public.researcher_areas for each row execute function public.remove_jobs_of_unlinked_item('researcher_id');

drop function public.save_guide(jsonb, jsonb);
create function public.save_guide(area uuid, new_content jsonb, new_sources jsonb default '[]') returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  current_id uuid;
begin
  select id into current_id from public.guides where user_id = me and area_id = area and not is_previous for update;
  if current_id is null then
    insert into public.guides (area_id, content, sources) values (area, new_content, new_sources) returning id into current_id;
    return current_id;
  end if;
  insert into public.guides (user_id, area_id, content, sources, saved_at, is_previous)
    select user_id, area_id, content, sources, saved_at, true from public.guides where id = current_id
    on conflict (area_id, is_previous) do update
      set content = excluded.content, sources = excluded.sources, saved_at = excluded.saved_at;
  update public.guides set content = new_content, sources = new_sources, saved_at = now() where id = current_id;
  return current_id;
end $$;

drop function public.undo_guide();
create function public.undo_guide(area uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  update public.guides c set content = p.content, sources = p.sources, saved_at = p.saved_at
    from public.guides p where p.user_id = me and p.area_id = area and p.is_previous
      and c.user_id = me and c.area_id = area and not c.is_previous;
  if not found then raise exception 'There is no earlier guide to restore.'; end if;
  delete from public.guides where user_id = me and area_id = area and is_previous;
end $$;

-- Deletes one area and everything that is only in it. Papers and researchers that are also in another area stay.
create function public.delete_area(area uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  its_papers uuid[] := array(select paper_id from public.paper_areas where user_id = me and area_id = area);
  its_people uuid[] := array(select researcher_id from public.researcher_areas where user_id = me and area_id = area);
begin
  delete from public.profiles where user_id = me and id = area;
  if not found then raise exception 'This area is not in your library.' using errcode = '42501'; end if;
  delete from public.papers x where x.user_id = me and x.id = any (its_papers)
    and not exists (select 1 from public.paper_areas l where l.user_id = me and l.paper_id = x.id);
  delete from public.researchers x where x.user_id = me and x.id = any (its_people)
    and not exists (select 1 from public.researcher_areas l where l.user_id = me and l.researcher_id = x.id);
end $$;

revoke execute on function public.only_area, public.save_guide, public.undo_guide, public.delete_area, public.remove_jobs_of_unlinked_item from public, anon, authenticated;
grant execute on function public.save_guide, public.undo_guide, public.delete_area to authenticated;
grant execute on function public.only_area to authenticated, service_role;

alter publication supabase_realtime add table public.paper_areas, public.researcher_areas;
