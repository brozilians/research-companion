-- Refreshing an existing guide failed: "on conflict" cannot use a constraint that is checked late.
alter table public.guides drop constraint guides_one_of_each;
alter table public.guides add constraint guides_one_of_each unique (user_id, is_previous);

create or replace function public.save_guide(new_content jsonb, new_sources jsonb default '[]') returns uuid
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
    on conflict (user_id, is_previous) do update
      set content = excluded.content, sources = excluded.sources, saved_at = excluded.saved_at;
  update public.guides set content = new_content, sources = new_sources, saved_at = now() where id = current_id;
  return current_id;
end $$;

-- Covers the link from a text to its paper, so removing a paper does not scan the whole table.
create index paper_texts_user_paper on public.paper_texts (user_id, paper_id);

comment on function public.register_request() is
  'Counts one connector request. It runs with raised rights on purpose: users must not be able to change their own counter. It takes no input, only touches the row of auth.uid(), and returns whether the user is within the limit.';
