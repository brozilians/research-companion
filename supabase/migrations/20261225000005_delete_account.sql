-- A user can delete their own account, and with it everything they saved.
-- It runs with raised rights because only those can remove an account. That keeps the secret key out of the app.
-- It takes no input: it can only ever remove the person who is signed in.
create function public.delete_account() returns void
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
  -- The password must have been entered in the last 5 minutes, so an open or stolen session is not enough.
  select max((m ->> 'timestamp')::bigint) into signed_in_at
    from jsonb_array_elements(coalesce(token -> 'amr', '[]'::jsonb)) m where m ->> 'method' = 'password';
  if signed_in_at is null or signed_in_at < extract(epoch from now()) - 300 then
    raise exception 'Enter your password again.' using errcode = '42501';
  end if;
  -- Every table links to the account with "on delete cascade".
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
