-- People who sign in with Google have no password. For them, a sign-in with Google in the last 5 minutes counts.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  token jsonb := (select auth.jwt());
  signed_in_at bigint;
begin
  if me is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  if token ->> 'client_id' is not null then
    raise exception 'A connected app cannot delete an account.' using errcode = '42501';
  end if;
  -- The person must have signed in during the last 5 minutes, so an open or stolen session is not enough.
  select max((m ->> 'timestamp')::bigint) into signed_in_at
    from jsonb_array_elements(coalesce(token -> 'amr', '[]'::jsonb)) m where m ->> 'method' in ('password', 'oauth');
  if signed_in_at is null or signed_in_at < extract(epoch from now()) - 300 then
    raise exception 'Sign in again first.' using errcode = '42501';
  end if;
  -- Every table links to the account with "on delete cascade".
  delete from auth.users where id = me;
end $$;

-- The owner can also remove a user in the Supabase dashboard. That runs as another role, which may not touch the jobs,
-- so this clean-up now runs with its owner's rights. It only ever removes jobs of the user whose item was deleted.
alter function public.remove_jobs_of_deleted_item() security definer;
revoke execute on function public.remove_jobs_of_deleted_item() from public, anon, authenticated;
