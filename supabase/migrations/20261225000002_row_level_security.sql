-- Every table: a signed-in user reaches their own rows and nothing else.

do $$
declare t text;
begin
  foreach t in array array['profiles', 'guides', 'theories', 'theory_versions', 'papers', 'paper_texts', 'researchers', 'radar_items', 'notes', 'jobs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy "read own rows" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "add own rows" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "change own rows" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "delete own rows" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;

  -- Deleting stays on the website. A token given to a connected app carries client_id,
  -- and such a token cannot delete library items even if it goes straight to the database.
  foreach t in array array['profiles', 'guides', 'theories', 'theory_versions', 'papers', 'researchers', 'radar_items', 'notes'] loop
    execute format('create policy "connected apps cannot delete" on public.%I as restrictive for delete to authenticated using ((select auth.jwt()) ->> ''client_id'' is null)', t);
  end loop;
end $$;
