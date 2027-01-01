-- migration_204_ai_cheating_guard.sql  (2027-01-01)
-- Jasur: students use AI in Writing and Speaking. "yes to all, build all of them", and flagged work
-- waits for the teacher before it earns points or counts for the ranking.
--
-- INTENSIVE COURSE (pcourse)
--  * New hints in "Things to check" (pcourse_flags), from what the Writing test and the Speaking screen now record:
--      paste_tries  the student tried to paste into the essay 2+ times (pasting is now blocked)
--      text_jumps   2+ chunks of 30+ letters appeared at once (not typed: dictation, an auto-typer)
--      left_page    left the test 6+ times or for 3+ minutes (Writing); 2+ times or 30+ seconds (Speaking)
--      restarted    the Speaking test was started again after the questions had been heard
--      ai_writing / ai_speaking   the AI marker thinks it was written by AI / read from a script (added by ai-grading)
--  * holds: a Writing or Speaking hint made from now on holds that part's points until the teacher decides.
--    Cleared: the points come back. Confirmed: no points. Older hints (before today) hold nothing, so no
--    student loses points they already have.
--
-- PRACTICE BANK (practice_ai_checks)
--  * Each AI check keeps how the work was done (process), the AI note, the answer itself and its flags.
--    A flagged check is "held": no ranking points and no Band 7 badge until the teacher counts it.

-- ---------- Intensive ----------
alter table public.pcourse_flags add column if not exists holds boolean not null default false;
alter table public.pcourse_flags drop constraint if exists pcourse_flags_reason_check;
alter table public.pcourse_flags add constraint pcourse_flags_reason_check check (reason = any (array[
  'too_fast','same_wrong','large_paste','copied_essay','many_devices',
  'paste_tries','text_jumps','left_page','restarted','ai_writing','ai_speaking']));

-- A new Writing / Speaking hint holds that part (device hints never do).
create or replace function public.pcourse_flag_holds()
 returns trigger language plpgsql set search_path to 'public'
as $function$
begin
  new.holds := new.part ~ '^(writing|speaking)' and new.reason <> 'many_devices';
  return new;
end $function$;
drop trigger if exists pcourse_flag_holds on public.pcourse_flags;
create trigger pcourse_flag_holds before insert on public.pcourse_flags for each row execute function public.pcourse_flag_holds();

create or replace function public.pcourse_part_held(p_student uuid, p_step uuid, p_part text)
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select exists (select 1 from public.pcourse_flags f where f.student_id = p_student and f.step_id = p_step
                  and f.part like p_part || '%' and f.holds and f.status in ('new', 'confirmed'))
$function$;

-- When a hint is added or decided, the points of that lesson are worked out again.
create or replace function public.pcourse_flag_changed()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  if new.holds then
    begin perform public.pcourse_sync(new.student_id, new.step_id); exception when others then raise warning 'pcourse flag points: %', sqlerrm; end;
  end if;
  return null;
end $function$;
drop trigger if exists pcourse_flag_changed on public.pcourse_flags;
create trigger pcourse_flag_changed after insert or update of status on public.pcourse_flags for each row execute function public.pcourse_flag_changed();

-- pcourse_sync: a held Writing / Speaking part gets no points (and loses them if it had some).
do $$
declare d text := pg_get_functiondef('public.pcourse_sync(uuid,uuid)'::regprocedure);
        o text := 'b := public.pcourse_part_band(p_student, p_step, t);';
begin
  if position('pcourse_part_held' in d) > 0 then return; end if;
  if position(o in d) = 0 then raise exception 'pcourse_sync changed: line not found'; end if;
  execute replace(d, o, o || ' if b is not null and public.pcourse_part_held(p_student, p_step, t) then delete from public.pcourse_points where student_id = p_student and ref_key = t || '':'' || p_step; b := null; end if;');
end $$;

-- The student's own lesson: which parts wait for the teacher ('new') or were not counted ('confirmed').
create or replace function public.pcourse_my_held(p_step uuid)
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  select coalesce(jsonb_object_agg(p, st), '{}'::jsonb) from (
    select case when f.part like 'writing%' then 'writing' else 'speaking' end p,
           case when bool_or(f.status = 'confirmed') then 'confirmed' else 'new' end st
      from public.pcourse_flags f
     where f.student_id = auth.uid() and f.step_id = p_step and f.holds and f.status in ('new', 'confirmed')
     group by 1) x
$function$;
revoke all on function public.pcourse_my_held(uuid) from public, anon;
grant execute on function public.pcourse_my_held(uuid) to authenticated;

create or replace function public.pcourse_num(j jsonb, k text)
 returns numeric language sql immutable set search_path to 'public'
as $function$ select case when j->>k ~ '^[0-9]{1,7}(\.[0-9]+)?$' then (j->>k)::numeric end $function$;

create or replace function public.pcourse_check_flags(p_result uuid)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare
  x public.pcourse_results%rowtype; info jsonb; mins numeric; o record; mine text[]; n integer; lim numeric; k text; pr jsonb;
begin
  select * into x from public.pcourse_results where id = p_result;
  if not found or x.attempt_no <> 1 then return; end if;
  info := coalesce(x.results->'info', '{}'::jsonb);
  -- the shorter of the page's own time and the time since the lesson was first opened (server clock)
  mins := case when (info->>'minutes') ~ '^[0-9]{1,6}(\.[0-9]+)?$' then (info->>'minutes')::numeric end;
  mins := least(mins, (select extract(epoch from x.submitted_at - started_at) / 60 from public.pcourse_progress where student_id = x.student_id and step_id = x.step_id));
  lim := case when x.part = 'reading' then 12 when x.part = 'listening' then 18 when x.part = 'writing1' then 12 end;
  if mins < lim and (x.score is null or x.score >= 20) then
    insert into public.pcourse_flags (student_id, step_id, part, reason, detail)
    values (x.student_id, x.step_id, x.part, 'too_fast', jsonb_build_object('minutes', round(mins), 'score', x.score)) on conflict do nothing;
  end if;

  if x.part in ('reading','listening') then
    select * into o from (
      select r.student_id, count(*) filter (where not m1 and not m2 and a1 <> '' and a1 = a2) same, greatest(count(*) filter (where not m1), count(*) filter (where not m2)) wrong
        from public.pcourse_results r,
             lateral (select (x.results->'marks'->>(q::text))::boolean m1, (r.results->'marks'->>(q::text))::boolean m2,
                             public.pcourse_norm(x.results->'answers'->>(q::text)) a1, public.pcourse_norm(r.results->'answers'->>(q::text)) a2
                        from generate_series(1, 40) q) z
       where r.step_id = x.step_id and r.part = x.part and r.attempt_no = 1 and r.student_id <> x.student_id
       group by r.student_id) y
     where same >= 6 and same >= 0.75 * wrong order by same desc limit 1;
    if found then
      insert into public.pcourse_flags (student_id, step_id, part, reason, other_student, detail)
      values (x.student_id, x.step_id, x.part, 'same_wrong', o.student_id, jsonb_build_object('same', o.same, 'wrong', o.wrong)) on conflict do nothing;
    end if;
  elsif x.part in ('writing1','writing2') then
    k := right(x.part, 1);
    n := public.pcourse_num(info, 'paste' || k);
    if n >= 200 then
      insert into public.pcourse_flags (student_id, step_id, part, reason, detail)
      values (x.student_id, x.step_id, x.part, 'large_paste', jsonb_build_object('letters', n)) on conflict do nothing;
    end if;
    -- 2027-01-01: pasting is blocked now; tries and text that appears without typing are counted
    n := public.pcourse_num(info, 'tries' || k);
    if n >= 2 then
      insert into public.pcourse_flags (student_id, step_id, part, reason, detail)
      values (x.student_id, x.step_id, x.part, 'paste_tries', jsonb_build_object('tries', n)) on conflict do nothing;
    end if;
    n := public.pcourse_num(info, 'jumps' || k);
    if n >= 2 then
      insert into public.pcourse_flags (student_id, step_id, part, reason, detail)
      values (x.student_id, x.step_id, x.part, 'text_jumps', jsonb_build_object('chunks', n, 'letters', public.pcourse_num(info, 'jumpl' || k))) on conflict do nothing;
    end if;
    if x.part = 'writing2' and (public.pcourse_num(info, 'leaves') >= 6 or public.pcourse_num(info, 'away') >= 180) then
      insert into public.pcourse_flags (student_id, step_id, part, reason, detail)
      values (x.student_id, x.step_id, x.part, 'left_page', jsonb_build_object('times', public.pcourse_num(info, 'leaves'), 'seconds', public.pcourse_num(info, 'away'))) on conflict do nothing;
    end if;
    mine := public.pcourse_phrases(x.results->'texts'->0->>'text');
    if cardinality(mine) >= 30 then
      select * into o from (
        select r.student_id, round(100.0 * (select count(*) from unnest(public.pcourse_phrases(r.results->'texts'->0->>'text')) p where p = any (mine)) / cardinality(mine)) pct
          from public.pcourse_results r where r.step_id = x.step_id and r.part = x.part and r.attempt_no = 1 and r.student_id <> x.student_id) y
       where pct >= 30 order by pct desc limit 1;
      if found then
        insert into public.pcourse_flags (student_id, step_id, part, reason, other_student, detail)
        values (x.student_id, x.step_id, x.part, 'copied_essay', o.student_id, jsonb_build_object('percent', o.pct)) on conflict do nothing;
      end if;
    end if;
  elsif x.part like 'speaking%' then
    pr := coalesce(x.results->'speaking'->'process', '{}'::jsonb);
    if public.pcourse_num(pr, 'leaves') >= 2 or public.pcourse_num(pr, 'away') >= 30 then
      insert into public.pcourse_flags (student_id, step_id, part, reason, detail)
      values (x.student_id, x.step_id, x.part, 'left_page', jsonb_build_object('times', public.pcourse_num(pr, 'leaves'), 'seconds', public.pcourse_num(pr, 'away'))) on conflict do nothing;
    end if;
    if public.pcourse_num(pr, 'starts') >= 2 then
      insert into public.pcourse_flags (student_id, step_id, part, reason, detail)
      values (x.student_id, x.step_id, x.part, 'restarted', jsonb_build_object('starts', public.pcourse_num(pr, 'starts'))) on conflict do nothing;
    end if;
  end if;

  select count(distinct results->'info'->>'device') into n from public.pcourse_results
   where student_id = x.student_id and submitted_at > now() - interval '7 days' and coalesce(results->'info'->>'device', '') <> '';
  if n >= 4 then
    insert into public.pcourse_flags (student_id, step_id, part, reason, detail)
    values (x.student_id, x.step_id, x.part, 'many_devices', jsonb_build_object('devices', n)) on conflict do nothing;
  end if;
end
$function$;

-- ---------- Practice Bank ----------
alter table public.practice_ai_checks
  add column if not exists process jsonb,
  add column if not exists ai_note jsonb,
  add column if not exists answer text,
  add column if not exists flags text[] not null default '{}',
  add column if not exists review text check (review in ('held', 'cleared', 'rejected')),
  add column if not exists reviewed_at timestamptz;

-- Called by ai-grading (service role) after a check is marked. Returns the flags.
create or replace function public.practice_ai_integrity(p_id bigint, p_process jsonb, p_note jsonb, p_answer text)
 returns text[] language plpgsql security definer set search_path to 'public'
as $function$
declare c public.practice_ai_checks%rowtype; f text[] := '{}'; p jsonb := coalesce(p_process, '{}'::jsonb);
begin
  select * into c from public.practice_ai_checks where id = p_id;
  if not found then return f; end if;
  if c.kind = 'speaking' then
    if public.pcourse_num(p, 'leaves') >= 2 or public.pcourse_num(p, 'away') >= 30 then f := array_append(f, 'left_page'); end if;
    if public.pcourse_num(p, 'starts') >= 2 then f := array_append(f, 'restarted'); end if;
    if exists (select 1 from public.practice_ai_checks o where o.student_id = c.student_id and o.source = c.source and o.id <> c.id and o.status = 'done') then f := array_append(f, 'repeat'); end if;
    if coalesce((p_note->>'suspicious')::boolean, false) then f := array_append(f, 'ai_speaking'); end if;
  else
    if public.pcourse_num(p, 'tries') >= 2 then f := array_append(f, 'paste_tries'); end if;
    if public.pcourse_num(p, 'jumps') >= 2 then f := array_append(f, 'text_jumps'); end if;
    if public.pcourse_num(p, 'leaves') >= 6 or public.pcourse_num(p, 'away') >= 180 then f := array_append(f, 'left_page'); end if;
    if coalesce((p_note->>'suspicious')::boolean, false) then f := array_append(f, 'ai_writing'); end if;
  end if;
  update public.practice_ai_checks
     set process = p_process, ai_note = p_note, answer = left(p_answer, 20000), flags = f,
         review = case when cardinality(f) > 0 then 'held' end
   where id = p_id;
  return f;
end $function$;
revoke all on function public.practice_ai_integrity(bigint, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.practice_ai_integrity(bigint, jsonb, jsonb, text) to service_role;

-- The teacher counts a held check, or not.
create or replace function public.practice_ai_review(p_id bigint, p_count boolean)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
begin
  if not public.is_teacher() then raise exception 'teachers only'; end if;
  update public.practice_ai_checks set review = case when p_count then 'cleared' else 'rejected' end, reviewed_at = now()
   where id = p_id and review is not null;
end $function$;
revoke all on function public.practice_ai_review(bigint, boolean) from public, anon;
grant execute on function public.practice_ai_review(bigint, boolean) to authenticated;

-- Held or rejected checks give no ranking points and no Band 7 badge.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.gym_events(uuid)'::regprocedure);
  if position('a.review' in d) = 0 then
    if position('where a.status = ''done'' and a.band is not null' in d) = 0 then raise exception 'gym_events changed'; end if;
    execute replace(d, 'where a.status = ''done'' and a.band is not null', 'where a.status = ''done'' and a.band is not null and coalesce(a.review, '''') not in (''held'', ''rejected'')');
  end if;
  d := pg_get_functiondef('public.gym_my()'::regprocedure);
  if position('review' in d) = 0 then
    if position('where student_id = me and status = ''done''' in d) = 0 then raise exception 'gym_my changed'; end if;
    execute replace(d, 'where student_id = me and status = ''done''', 'where student_id = me and status = ''done'' and coalesce(review, '''') not in (''held'', ''rejected'')');
  end if;
end $$;
