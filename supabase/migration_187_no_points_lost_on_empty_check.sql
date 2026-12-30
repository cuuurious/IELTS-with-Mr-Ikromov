-- Run on the live database 2026-12-30 (Jasur's yes).
-- migration_187_no_points_lost_on_empty_check.sql  (2026-12-30)
-- Bug in migration_182: only the first saved check of a page earns ranking points. A student who pressed Check on an
-- empty page got a 0 saved as that first try, so the page could never earn points again (empty check, then 40/40 = 0).
-- Fix: a check with no answer filled in is still marked (the student sees the result) but is not saved.
-- A half-finished check is saved as before. Safe to run twice.

create or replace function public.practice_check_save(p_material uuid, p_answers jsonb)
returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare
  me uuid := auth.uid(); v_url text; r jsonb; v_qs jsonb; v_first boolean; v_row record; v_filled int;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select m.url into v_url from materials m where m.id = p_material;
  if v_url is null or v_url !~ '^/practice/' then raise exception 'Unknown page.'; end if;
  r := native_page_check(v_url, coalesce(p_answers, '{}'::jsonb));   -- raises for homework pages / pages without keys

  -- 187: how many answers are filled in (text with letters or digits, or a non-empty list of picks)
  select count(*) into v_filled
    from jsonb_each(case when jsonb_typeof(p_answers) = 'object' then p_answers else '{}'::jsonb end) e
   where (jsonb_typeof(e.value) = 'string' and btrim(e.value #>> '{}') ~ '[[:alnum:]]')
      or (jsonb_typeof(e.value) = 'number')
      or (jsonb_typeof(e.value) = 'boolean' and (e.value)::text = 'true')
      or (jsonb_typeof(e.value) = 'array' and jsonb_array_length(e.value) > 0)
      or (jsonb_typeof(e.value) = 'object' and e.value <> '{}'::jsonb);
  if v_filled = 0 then
    return r || jsonb_build_object('empty', true);   -- marked, never saved: the page can still earn its points
  end if;

  if coalesce((r->>'max')::int, 0) between 1 and 200 then
    select coalesce(jsonb_agg(jsonb_build_object('n', q::int, 'ok', true)), '[]'::jsonb) into v_qs
      from jsonb_array_elements_text(r->'right') q where q ~ '^[0-9]{1,3}$';
    select v_qs || coalesce(jsonb_agg(jsonb_build_object('n', q::int, 'ok', false)), '[]'::jsonb) into v_qs
      from jsonb_array_elements_text(r->'wrong') q where q ~ '^[0-9]{1,3}$';
    v_first := not exists (select 1 from book_practice b where b.user_id = me and b.material_id = p_material and b.verified);
    perform set_config('app.gym_verified', 'on', true);
    insert into book_practice (user_id, material_id, score, max_score, details)
    values (me, p_material, (r->>'score')::int, (r->>'max')::int, jsonb_build_object('qs', v_qs))
    returning material_id, score, max_score, created_at into v_row;
    perform set_config('app.gym_verified', 'off', true);
    r := r || jsonb_build_object('saved', jsonb_build_object('material_id', v_row.material_id, 'score', v_row.score,
                                  'max_score', v_row.max_score, 'created_at', v_row.created_at), 'first_try', v_first);
  end if;
  return r;
end $function$;

revoke all on function public.practice_check_save(uuid, jsonb) from public, anon;
grant execute on function public.practice_check_save(uuid, jsonb) to authenticated;
