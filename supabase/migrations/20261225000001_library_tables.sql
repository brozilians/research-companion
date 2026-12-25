-- The private library: one set of rows per user.

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- True when a JSON value, written out as text, fits in the given number of characters.
create function public.json_fits(value jsonb, max_chars integer) returns boolean
language sql immutable set search_path = '' as $$
  select value is null or length(value::text) <= max_chars
$$;

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '' check (length(name) <= 300),
  summary text not null default '' check (length(summary) <= 10000),
  areas jsonb not null default '[]' check (jsonb_typeof(areas) = 'array' and public.json_fits(areas, 20000)),
  questions jsonb not null default '[]' check (jsonb_typeof(questions) = 'array' and public.json_fits(questions, 20000)),
  keywords jsonb not null default '[]' check (jsonb_typeof(keywords) = 'array' and public.json_fits(keywords, 20000)),
  exclude text not null default '' check (length(exclude) <= 5000),
  scan_days integer not null default 7 check (scan_days between 1 and 90),
  last_scan timestamptz,
  path_done jsonb not null default '{}' check (jsonb_typeof(path_done) = 'object' and public.json_fits(path_done, 50000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.guides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content jsonb not null check (jsonb_typeof(content) = 'object' and public.json_fits(content, 400000)),
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array' and public.json_fits(sources, 40000)),
  is_previous boolean not null default false,
  saved_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One current guide and one previous version. Checked at the end of the statement, so the two can swap.
  constraint guides_one_of_each unique (user_id, is_previous) deferrable initially immediate
);

create table public.theories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug text not null check (length(slug) between 1 and 100),
  name text not null check (length(name) between 1 and 300),
  role text not null default '' check (length(role) <= 200),
  content jsonb check (public.json_fits(content, 200000)),
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array' and public.json_fits(sources, 40000)),
  status text not null default 'new' check (status in ('new', 'done')),
  understanding text not null default '' check (understanding in ('', 'learning', 'confident')),
  sort_order integer not null default 100,
  note text not null default '' check (length(note) <= 5000),
  written_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, slug),
  unique (user_id, id),
  check (status <> 'done' or jsonb_typeof(content) = 'object')
);

create table public.theory_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  theory_id uuid not null,
  content jsonb not null check (public.json_fits(content, 200000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The link includes user_id, so a version cannot point at another user's theory.
  foreign key (user_id, theory_id) references public.theories (user_id, id) on delete cascade
);
create index on public.theory_versions (user_id, theory_id);

create table public.papers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 1000),
  authors jsonb not null default '[]' check (jsonb_typeof(authors) = 'array' and public.json_fits(authors, 20000)),
  year text not null default '' check (length(year) <= 40),
  venue text not null default '' check (length(venue) <= 500),
  doi text not null default '' check (length(doi) <= 300),
  input text not null default '' check (length(input) <= 5000),
  url text not null default '' check (length(url) <= 2000),
  full_text_url text not null default '' check (length(full_text_url) <= 2000),
  full_text_source text not null default '' check (full_text_source in ('', 'web', 'pdf', 'paste')),
  access text check (access in ('full', 'abstract', 'none', 'unknown')),
  access_note text not null default '' check (length(access_note) <= 5000),
  status text not null default 'new' check (status in ('new', 'done')),
  summary jsonb check (public.json_fits(summary, 200000)),
  similar_papers jsonb not null default '[]' check (jsonb_typeof(similar_papers) = 'array' and public.json_fits(similar_papers, 60000)),
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array' and public.json_fits(sources, 40000)),
  my_status text not null default 'to-read' check (my_status in ('', 'to-read', 'reading', 'read')),
  origin text not null default 'user' check (length(origin) <= 100),
  why text not null default '' check (length(why) <= 5000),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  -- Honest labels: a paper that has been read must say how much of it was read.
  check (status <> 'done' or (access is not null and jsonb_typeof(summary) = 'object'))
);
create unique index papers_one_per_doi on public.papers (user_id, lower(doi)) where doi <> '';

create table public.paper_texts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  paper_id uuid not null,
  part integer not null check (part between 1 and 20),
  part_count integer not null check (part_count between 1 and 20),
  text text not null check (length(text) between 1 and 100000),
  source text not null check (source in ('pdf', 'paste')),
  page_count integer not null default 0 check (page_count >= 0),
  truncated boolean not null default false,
  fetched_at timestamptz,
  expires_at timestamptz not null default now() + interval '7 days' check (expires_at <= created_at + interval '7 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (paper_id, part),
  check (part <= part_count),
  foreign key (user_id, paper_id) references public.papers (user_id, id) on delete cascade
);
create index on public.paper_texts (expires_at);

create table public.researchers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 300),
  affiliation text not null default '' check (length(affiliation) <= 500),
  note text not null default '' check (length(note) <= 5000),
  status text not null default 'new' check (status in ('new', 'done')),
  profile jsonb check (public.json_fits(profile, 200000)),
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array' and public.json_fits(sources, 40000)),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'done' or jsonb_typeof(profile) = 'object')
);
create index on public.researchers (user_id);

create table public.radar_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 1000),
  authors text not null default '' check (length(authors) <= 2000),
  year text not null default '' check (length(year) <= 40),
  venue text not null default '' check (length(venue) <= 500),
  date text not null default '' check (length(date) <= 100),
  url text not null default '' check (length(url) <= 2000),
  why text not null default '' check (length(why) <= 5000),
  state text not null default 'new' check (state in ('new', 'added', 'dismissed')),
  found_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.radar_items (user_id);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('paper', 'theory', 'researcher', 'guide', 'general', 'ask')),
  target_id uuid,
  text text not null check (length(text) between 1 and 50000),
  author text not null default 'me' check (author in ('me', 'claude')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((target_type in ('paper', 'theory', 'researcher')) = (target_id is not null))
);
create index on public.notes (user_id);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('read_paper', 'read_text', 'similar_papers', 'write_theory', 'profile_researcher', 'build_guide', 'scan', 'ask')),
  target_type text check (target_type in ('paper', 'theory', 'researcher')),
  target_id uuid,
  question text not null default '' check (length(question) <= 5000),
  status text not null default 'waiting' check (status in ('waiting', 'done', 'failed', 'cancelled')),
  error text not null default '' check (length(error) <= 5000),
  requested_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((target_type is null) = (target_id is null)),
  check (kind <> 'ask' or question <> '')
);
create index on public.jobs (user_id, status);
-- The same work is never queued twice. Questions are the exception.
create unique index jobs_one_waiting on public.jobs (user_id, kind, target_id) nulls not distinct
  where status = 'waiting' and kind <> 'ask';

do $$
declare t text;
begin
  foreach t in array array['profiles', 'guides', 'theories', 'theory_versions', 'papers', 'paper_texts', 'researchers', 'radar_items', 'notes', 'jobs'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Removing an item also removes the work that was waiting for it.
create function public.remove_jobs_of_deleted_item() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.jobs where user_id = old.user_id and target_id = old.id;
  return null;
end $$;
create trigger remove_jobs after delete on public.papers for each row execute function public.remove_jobs_of_deleted_item();
create trigger remove_jobs after delete on public.theories for each row execute function public.remove_jobs_of_deleted_item();
create trigger remove_jobs after delete on public.researchers for each row execute function public.remove_jobs_of_deleted_item();
