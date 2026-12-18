-- Migration 149: Intensive IELTS, second part (2026-12-19). Run migration_148 first.
-- 1. Extras: extra tasks the teacher gives to chosen students. They never open or lock a lesson.
-- 2. Points, streaks, leaderboard, cheating flags, stars and letters.
-- 3. The Reading and Listening of every lesson as normal homework.
-- Only ADDS: 6 new tables, 1 new column on pcourse_courses, new functions, triggers on the course's own tables, and
-- 40 rows in materials. No existing function or policy is changed. Safe to run twice.

create table if not exists public.pcourse_extras (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,                              -- one press of "Give" = one batch
  student_id uuid not null references public.profiles(id) on delete cascade,
  page_url text not null,                              -- a page of the practice bank
  title text not null,
  skill text,
  note text,
  due_on date,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  -- the student's work
  submitted_at timestamptz,                            -- the FIRST hand-in
  tries integer not null default 0,
  score integer,                                       -- pages with a score: the first score counts
  max_score integer,
  band numeric,                                        -- Writing: the AI's band, or the teacher's own band
  results jsonb,
  history jsonb not null default '[]'::jsonb           -- every hand-in (the last 10)
);
create index if not exists pcourse_extras_student_idx on public.pcourse_extras (student_id, created_at desc);
create index if not exists pcourse_extras_batch_idx on public.pcourse_extras (batch_id);

alter table public.pcourse_extras enable row level security;
drop policy if exists "pcourse extras teacher" on public.pcourse_extras;
create policy "pcourse extras teacher" on public.pcourse_extras for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));
drop policy if exists "pcourse extras own" on public.pcourse_extras;
create policy "pcourse extras own" on public.pcourse_extras for select to authenticated
  using (student_id = (select auth.uid()));

-- A student hands in one extra. Students cannot write to the table themselves.
create or replace function public.pcourse_submit_extra(p_extra uuid, p_score integer, p_max integer, p_details jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as
$$
declare
  e public.pcourse_extras%rowtype;
  v_details jsonb := case when jsonb_typeof(p_details) = 'object' then p_details - 'ai' - 'teacher' else null end;
  v_writing boolean;
  v_first_score boolean;
begin
  select * into e from public.pcourse_extras where id = p_extra and student_id = auth.uid() for update;
  if e.id is null then raise exception 'This extra task is not on your list any more.'; end if;
  if p_max is not null and (p_max < 1 or p_max > 1000) then raise exception 'Bad maximum score.'; end if;
  if p_score is not null and (p_max is null or p_score < 0 or p_score > p_max) then raise exception 'Bad score.'; end if;
  if length(coalesce(v_details::text, '')) > 300000 then raise exception 'This is too long to hand in.'; end if;

  v_writing := e.page_url like '%/writing/%';
  if v_writing and btrim(coalesce(v_details->'texts'->0->>'text', '')) = '' then
    raise exception 'Write your essay first, then hand in.';
  end if;
  v_first_score := not v_writing and e.score is null and p_score is not null;

  update public.pcourse_extras x set
    submitted_at = coalesce(x.submitted_at, now()),
    tries = x.tries + 1,
    score = case when v_first_score then p_score else x.score end,
    max_score = case when v_first_score then p_max else x.max_score end,
    band = case when v_writing then null else x.band end,
    -- Writing: the newest essay is the one that is marked. The older ones stay in history.
    results = case when v_writing or v_first_score or x.results is null then v_details else x.results end,
    history = (
      select coalesce(jsonb_agg(h.v order by h.n), '[]'::jsonb) from (
        select v, n from jsonb_array_elements(
          (case when v_writing and x.results is not null and jsonb_array_length(x.history) > 0
             then jsonb_set(x.history, array[(jsonb_array_length(x.history) - 1)::text], (x.history -> -1) || jsonb_build_object('results', x.results, 'band', x.band))
             else x.history end)
          || jsonb_build_array(jsonb_build_object('at', now(), 'score', p_score, 'max', p_max, 'results', v_details))
        ) with ordinality as a(v, n) order by n desc limit 10
      ) h
    )
  where x.id = e.id
  returning * into e;

  return jsonb_build_object('id', e.id, 'attempt_no', e.tries, 'results', e.results, 'submitted_at', e.submitted_at);
end
$$;

-- The AI's marking of an extra essay (only the ai-grading function may call this).
create or replace function public.pcourse_save_extra_ai(p_id uuid, p_band numeric, p_ai jsonb)
returns void language sql security definer set search_path = public as
$$
  update public.pcourse_extras
     set results = coalesce(results, '{}'::jsonb) || jsonb_build_object('ai', p_ai),
         band = coalesce((results->'teacher'->>'band')::numeric, p_band, band)
   where id = p_id
$$;

revoke all on function public.pcourse_submit_extra(uuid, integer, integer, jsonb) from public, anon;
grant execute on function public.pcourse_submit_extra(uuid, integer, integer, jsonb) to authenticated;
revoke all on function public.pcourse_save_extra_ai(uuid, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.pcourse_save_extra_ai(uuid, numeric, jsonb) to service_role;

-- ======================================================================
-- 2. POINTS, STREAKS, LEADERBOARD, FLAGS, STARS AND LETTERS
-- ======================================================================

-- The teacher's settings: point values, leaderboard switches. Empty = the starting values in pcourse_rules().
alter table public.pcourse_courses add column if not exists rules jsonb not null default '{}'::jsonb;

-- Every point is one row with a reason.
create table if not exists public.pcourse_points (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  step_id uuid references public.pcourse_steps(id) on delete cascade,
  reason text not null check (reason in ('reading','listening','writing','speaking','language_box','finish','on_time','streak','day_off','manual')),
  ref_key text not null default gen_random_uuid()::text,   -- the same event is never counted twice
  points integer not null check (points between -10000 and 10000),
  note text,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (student_id, ref_key),
  check (reason <> 'manual' or length(btrim(coalesce(note, ''))) >= 3)   -- points given by hand need a written reason
);
create index if not exists pcourse_points_time_idx on public.pcourse_points (created_at);

-- Advice for the teacher. Nothing is ever taken from a student automatically.
create table if not exists public.pcourse_flags (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  step_id uuid not null references public.pcourse_steps(id) on delete cascade,
  part text not null,
  reason text not null check (reason in ('too_fast','same_wrong','large_paste','copied_essay','many_devices')),
  other_student uuid references public.profiles(id) on delete set null,
  detail jsonb not null default '{}'::jsonb,
  status text not null default 'new' check (status in ('new','cleared','confirmed')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (student_id, step_id, part, reason)
);

create table if not exists public.pcourse_stars (
  student_id uuid not null references public.profiles(id) on delete cascade,
  step_id uuid not null references public.pcourse_steps(id) on delete cascade,
  overall_band numeric not null,
  status text not null default 'provisional' check (status in ('provisional','confirmed')),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  primary key (student_id, step_id)
);

-- The teacher's own letters. A letter with no text is not shown.
create table if not exists public.pcourse_letters (
  kind text primary key check (kind in ('first_star','next_star','course_finished')),
  title text not null default '',
  body text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.pcourse_letters (kind) values ('first_star'), ('next_star'), ('course_finished') on conflict (kind) do nothing;

create table if not exists public.pcourse_letters_seen (
  student_id uuid not null references public.profiles(id) on delete cascade,
  letter_key text not null,
  seen_at timestamptz not null default now(),
  primary key (student_id, letter_key)
);

alter table public.pcourse_points enable row level security;
alter table public.pcourse_flags enable row level security;
alter table public.pcourse_stars enable row level security;
alter table public.pcourse_letters enable row level security;
alter table public.pcourse_letters_seen enable row level security;

drop policy if exists "pcourse points read" on public.pcourse_points;
create policy "pcourse points read" on public.pcourse_points for select to authenticated
  using (student_id = (select auth.uid()) or (select public.is_teacher()));
-- The teacher may only ADD points by hand (a minus is a new row too), so the list always explains itself.
drop policy if exists "pcourse points teacher" on public.pcourse_points;
create policy "pcourse points teacher" on public.pcourse_points for insert to authenticated
  with check ((select public.is_teacher()) and reason = 'manual');
drop policy if exists "pcourse flags teacher" on public.pcourse_flags;
create policy "pcourse flags teacher" on public.pcourse_flags for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));
drop policy if exists "pcourse stars read" on public.pcourse_stars;
create policy "pcourse stars read" on public.pcourse_stars for select to authenticated
  using (student_id = (select auth.uid()) or (select public.is_teacher()));
drop policy if exists "pcourse letters teacher" on public.pcourse_letters;
create policy "pcourse letters teacher" on public.pcourse_letters for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));
drop policy if exists "pcourse letters seen own" on public.pcourse_letters_seen;
create policy "pcourse letters seen own" on public.pcourse_letters_seen for select to authenticated
  using (student_id = (select auth.uid()));

-- ---------- helpers ----------
create or replace function public.pcourse_rules(p_course uuid)
returns jsonb language sql stable security definer set search_path = public as
$$
  select '{"language_box":10,"finish":25,"on_time":15,"streak_day":5,"streak_max":30,"band_x":11,"coins_finish":30,"coins_box":5,
           "board_on":true,"final":false,"groups_off":[],"groups_anon":[]}'::jsonb || coalesce(rules, '{}'::jsonb)
    from public.pcourse_courses where id = p_course
$$;

create or replace function public.pcourse_half(n numeric)
returns numeric language sql immutable set search_path = public as $$ select round(n * 2) / 2 $$;

create or replace function public.pcourse_last_working_day(d date)
returns date language plpgsql stable set search_path = public as
$$
declare x date := d;
begin
  for i in 1..60 loop
    if public.pcourse_is_working_day(x) then return x; end if;
    x := x - 1;
  end loop;
  return x;
end
$$;

-- The band of a whole part on the FIRST try. Writing: Task 2 counts double, as in the exam. Speaking: the average
-- of the lesson's topics. Empty until everything is marked.
create or replace function public.pcourse_part_band(p_student uuid, p_step uuid, p_part text)
returns numeric language sql stable security definer set search_path = public as
$$
  select case p_part
    when 'writing' then (select case when count(*) = 2 then public.pcourse_half(sum(band * case when part = 'writing2' then 2 else 1 end) / 3) end
                           from public.pcourse_results where student_id = p_student and step_id = p_step and attempt_no = 1 and part in ('writing1','writing2') and band is not null)
    when 'speaking' then (select case when count(*) > 0 and count(*) >= (select speaking_count from public.pcourse_steps where id = p_step) then public.pcourse_half(avg(band)) end
                            from public.pcourse_results where student_id = p_student and step_id = p_step and attempt_no = 1 and part like 'speaking%' and band is not null)
    else (select band from public.pcourse_results where student_id = p_student and step_id = p_step and attempt_no = 1 and part = p_part) end
$$;

-- Has the teacher given their own band to every piece of this part?
create or replace function public.pcourse_part_confirmed(p_student uuid, p_step uuid, p_part text)
returns boolean language sql stable security definer set search_path = public as
$$
  select count(*) > 0 and bool_and((results->'teacher'->>'band') is not null)
     and count(*) >= (case when p_part = 'writing' then 2 else (select speaking_count from public.pcourse_steps where id = p_step) end)
    from public.pcourse_results where student_id = p_student and step_id = p_step and attempt_no = 1 and part like p_part || '%'
$$;

-- Each working day with a finished lesson, and how many working days in a row it makes. Days off never break a run;
-- a lesson finished on a day off counts for the working day before it.
create or replace function public.pcourse_runs(p_student uuid)
returns table (day date, run integer) language plpgsql stable security definer set search_path = public as
$$
declare d date; prev date; n integer := 0;
begin
  for d in select distinct public.pcourse_last_working_day((finished_at at time zone 'Asia/Tashkent')::date) x
             from public.pcourse_progress where student_id = p_student and finished_at is not null order by x loop
    if prev is not null and public.pcourse_last_working_day(d - 1) = prev then n := n + 1; else n := 1; end if;
    prev := d; day := d; run := n;
    return next;
  end loop;
end
$$;

create or replace function public.pcourse_streak_now(p_student uuid)
returns integer language sql stable security definer set search_path = public as
$$
  select coalesce((select run from public.pcourse_runs(p_student)
    where day >= public.pcourse_last_working_day(public.pcourse_last_working_day(public.pcourse_today()) - 1) order by day desc limit 1), 0)
$$;

-- Was the lesson finished on the working day it opened?
create or replace function public.pcourse_was_on_time(p_student uuid, p_step uuid)
returns boolean language plpgsql stable security definer set search_path = public as
$$
declare st record; fin date; opened date; hand date;
begin
  select s.position, s.course_id, c.starts_on into st from public.pcourse_steps s join public.pcourse_courses c on c.id = s.course_id where s.id = p_step;
  select (finished_at at time zone 'Asia/Tashkent')::date into fin from public.pcourse_progress where student_id = p_student and step_id = p_step;
  if fin is null then return false; end if;
  if st.position = 1 then
    select public.pcourse_next_working_day(greatest((enrolled_at at time zone 'Asia/Tashkent')::date, st.starts_on)) into opened
      from public.pcourse_enrolments where student_id = p_student and course_id = st.course_id;
  else
    select public.pcourse_next_working_day((pr.finished_at at time zone 'Asia/Tashkent')::date + 1) into opened
      from public.pcourse_steps ps join public.pcourse_progress pr on pr.step_id = ps.id and pr.student_id = p_student
     where ps.course_id = st.course_id and ps.position = st.position - 1;
  end if;
  select (unlocked_at at time zone 'Asia/Tashkent')::date into hand from public.pcourse_unlocks where student_id = p_student and step_id = p_step;
  return coalesce(fin <= opened, false) or coalesce(fin <= hand, false);
end
$$;

-- ---------- points and stars of one lesson of one student ----------
create or replace function public.pcourse_sync(p_student uuid, p_step uuid)
returns void language plpgsql security definer set search_path = public as
$$
declare
  st record; r jsonb; pr record; t text; b numeric; n integer; d date; sm numeric; have integer;
begin
  select s.course_id, s.title, s.position into st from public.pcourse_steps s where s.id = p_step;
  if not found or not exists (select 1 from public.pcourse_enrolments where student_id = p_student and course_id = st.course_id) then return; end if;
  r := public.pcourse_rules(st.course_id);

  -- scores: percent for Reading / Listening, band x 11 for Writing / Speaking. First try only.
  insert into public.pcourse_points (student_id, step_id, reason, ref_key, points, created_by)
  select p_student, p_step, part, part || ':' || p_step, round(100.0 * score / max_score), null
    from public.pcourse_results
   where student_id = p_student and step_id = p_step and attempt_no = 1 and part in ('reading','listening') and score is not null and max_score > 0
  on conflict (student_id, ref_key) do nothing;
  foreach t in array array['writing','speaking'] loop
    b := public.pcourse_part_band(p_student, p_step, t);
    if b is not null then
      insert into public.pcourse_points as x (student_id, step_id, reason, ref_key, points, created_by)
      values (p_student, p_step, t, t || ':' || p_step, round(b * (r->>'band_x')::numeric), null)
      on conflict (student_id, ref_key) do update set points = excluded.points where x.points <> excluded.points;
    end if;
  end loop;

  -- Language Boxes, the finished lesson, on time, streak
  select parts, finished_at into pr from public.pcourse_progress where student_id = p_student and step_id = p_step;
  if found then
    foreach t in array array['lb_reading','lb_listening'] loop
      if t = any (pr.parts) then
        insert into public.pcourse_points (student_id, step_id, reason, ref_key, points, created_by)
        values (p_student, p_step, 'language_box', t || ':' || p_step, (r->>'language_box')::integer, null) on conflict (student_id, ref_key) do nothing;
        if (r->>'coins_box')::integer > 0 then
          perform public.coin_add(p_student, (r->>'coins_box')::integer, 'Language Box · ' || st.title || ' · Intensive IELTS', 'pcourse_box', t || ':' || p_step);
        end if;
      end if;
    end loop;
    if pr.finished_at is not null then
      insert into public.pcourse_points (student_id, step_id, reason, ref_key, points, created_by)
      values (p_student, p_step, 'finish', 'finish:' || p_step, (r->>'finish')::integer, null) on conflict (student_id, ref_key) do nothing;
      if public.pcourse_was_on_time(p_student, p_step) then
        insert into public.pcourse_points (student_id, step_id, reason, ref_key, points, created_by)
        values (p_student, p_step, 'on_time', 'on_time:' || p_step, (r->>'on_time')::integer, null) on conflict (student_id, ref_key) do nothing;
      end if;
      d := public.pcourse_last_working_day((pr.finished_at at time zone 'Asia/Tashkent')::date);
      select run into n from public.pcourse_runs(p_student) where day = d;
      insert into public.pcourse_points (student_id, step_id, reason, ref_key, points, created_by)
      values (p_student, p_step, 'streak', 'streak:' || d, least(coalesce(n, 1) * (r->>'streak_day')::integer, (r->>'streak_max')::integer), null)
      on conflict (student_id, ref_key) do nothing;
      if (r->>'coins_finish')::integer > 0 then
        perform public.coin_add(p_student, (r->>'coins_finish')::integer, st.title || ' finished · Intensive IELTS', 'pcourse_step', p_step::text);
      end if;
    end if;
  end if;

  -- the star: the average of the four parts, rounded to the nearest half band, is 7.5 or higher
  select count(x), avg(x) into have, sm from (
    select public.pcourse_part_band(p_student, p_step, q) x from unnest(array['reading','listening','writing','speaking']) q) z;
  if have = 4 and public.pcourse_half(sm) >= 7.5 then
    insert into public.pcourse_stars (student_id, step_id, overall_band) values (p_student, p_step, public.pcourse_half(sm))
    on conflict (student_id, step_id) do update set overall_band = excluded.overall_band;
    if public.pcourse_part_confirmed(p_student, p_step, 'writing') and public.pcourse_part_confirmed(p_student, p_step, 'speaking')
       and not exists (select 1 from public.pcourse_flags where student_id = p_student and step_id = p_step and status in ('new','confirmed')) then
      update public.pcourse_stars set status = 'confirmed', confirmed_at = now() where student_id = p_student and step_id = p_step and status <> 'confirmed';
    else
      update public.pcourse_stars set status = 'provisional', confirmed_at = null where student_id = p_student and step_id = p_step and status <> 'provisional';
    end if;
  elsif have = 4 then
    delete from public.pcourse_stars where student_id = p_student and step_id = p_step;
  end if;
end
$$;

-- ---------- flags ----------
-- Every run of 5 words of an essay, to find essays that share whole phrases.
create or replace function public.pcourse_phrases(s text)
returns text[] language sql immutable set search_path = public as
$$
  with w as (select string_to_array(public.pcourse_norm(s), ' ') a)
  select coalesce(array_agg(distinct array_to_string(a[i:i+4], ' ')), '{}') from w, generate_series(1, greatest(coalesce(array_length(a, 1), 0) - 4, 0)) i
$$;

create or replace function public.pcourse_check_flags(p_result uuid)
returns void language plpgsql security definer set search_path = public as
$$
declare
  x public.pcourse_results%rowtype; info jsonb; mins numeric; o record; mine text[]; n integer; lim numeric;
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
    n := case when (info->>(case x.part when 'writing1' then 'paste1' else 'paste2' end)) ~ '^[0-9]{1,7}$' then (info->>(case x.part when 'writing1' then 'paste1' else 'paste2' end))::integer end;
    if n >= 200 then
      insert into public.pcourse_flags (student_id, step_id, part, reason, detail)
      values (x.student_id, x.step_id, x.part, 'large_paste', jsonb_build_object('letters', n)) on conflict do nothing;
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
  end if;

  select count(distinct results->'info'->>'device') into n from public.pcourse_results
   where student_id = x.student_id and submitted_at > now() - interval '7 days' and coalesce(results->'info'->>'device', '') <> '';
  if n >= 4 then
    insert into public.pcourse_flags (student_id, step_id, part, reason, detail)
    values (x.student_id, x.step_id, x.part, 'many_devices', jsonb_build_object('devices', n)) on conflict do nothing;
  end if;
end
$$;

-- ---------- triggers (only on the course's own tables) ----------
-- A problem in points, flags or stars must never stop a student from handing in: it is only written to the log.
create or replace function public.pcourse_on_result()
returns trigger language plpgsql security definer set search_path = public as
$$
begin
  if tg_op = 'INSERT' then
    begin perform public.pcourse_check_flags(new.id); exception when others then raise warning 'pcourse flags: %', sqlerrm; end;
  end if;
  begin perform public.pcourse_sync(new.student_id, new.step_id); exception when others then raise warning 'pcourse points: %', sqlerrm; end;
  return null;
end
$$;
create or replace function public.pcourse_on_change()
returns trigger language plpgsql security definer set search_path = public as
$$
begin
  begin perform public.pcourse_sync(new.student_id, new.step_id); exception when others then raise warning 'pcourse points: %', sqlerrm; end;
  return null;
end
$$;
drop trigger if exists pcourse_result_points on public.pcourse_results;
create trigger pcourse_result_points after insert or update of band, results on public.pcourse_results for each row execute function public.pcourse_on_result();
drop trigger if exists pcourse_progress_points on public.pcourse_progress;
create trigger pcourse_progress_points after update on public.pcourse_progress for each row
  when (old.parts is distinct from new.parts or old.finished_at is distinct from new.finished_at) execute function public.pcourse_on_change();
drop trigger if exists pcourse_flag_star on public.pcourse_flags;
create trigger pcourse_flag_star after update of status on public.pcourse_flags for each row execute function public.pcourse_on_change();

-- A day off marked (or taken back) afterwards: streaks and on-time points of every student are worked out again, and
-- the difference is added as one row "day off", so old rows never change.
create or replace function public.pcourse_fix_days_off()
returns void language plpgsql security definer set search_path = public as
$$
declare e record; r jsonb; want integer; have integer;
begin
  for e in select student_id, course_id from public.pcourse_enrolments loop
    r := public.pcourse_rules(e.course_id);
    want := (select coalesce(sum((r->>'on_time')::integer), 0) from public.pcourse_progress p join public.pcourse_steps s on s.id = p.step_id
              where p.student_id = e.student_id and s.course_id = e.course_id and p.finished_at is not null and public.pcourse_was_on_time(e.student_id, p.step_id))
          + (select coalesce(sum(least(run * (r->>'streak_day')::integer, (r->>'streak_max')::integer)), 0) from public.pcourse_runs(e.student_id));
    have := (select coalesce(sum(points), 0) from public.pcourse_points where student_id = e.student_id and reason in ('on_time','streak','day_off'));
    if want <> have then
      insert into public.pcourse_points (student_id, reason, points, note) values (e.student_id, 'day_off', want - have, 'Calendar changed');
    end if;
  end loop;
end
$$;
create or replace function public.pcourse_on_day_off()
returns trigger language plpgsql security definer set search_path = public as
$$
begin
  if (case when tg_op = 'DELETE' then old.day else new.day end) <= public.pcourse_today() then
    begin perform public.pcourse_fix_days_off(); exception when others then raise warning 'pcourse days off: %', sqlerrm; end;
  end if;
  return null;
end
$$;
drop trigger if exists pcourse_day_off_points on public.pcourse_days_off;
create trigger pcourse_day_off_points after insert or delete on public.pcourse_days_off for each row execute function public.pcourse_on_day_off();

-- ---------- badges, leaderboard, the student's own rewards ----------
create or replace function public.pcourse_badges(p_student uuid, p_course uuid)
returns text[] language sql stable security definer set search_path = public as
$$
  select array_remove(array[
    case when exists (select 1 from public.pcourse_progress where student_id = p_student and finished_at is not null) then 'first_step' end,
    case when (select max(run) from public.pcourse_runs(p_student)) >= 3 then 'streak3' end,
    case when (select max(run) from public.pcourse_runs(p_student)) >= 7 then 'streak7' end,
    case when exists (select 1 from public.pcourse_results where student_id = p_student and attempt_no = 1 and score = max_score and max_score > 0) then 'perfect' end,
    case when exists (select 1 from public.pcourse_steps s where s.course_id = p_course and public.pcourse_part_band(p_student, s.id, 'writing') >= 7) then 'writing7' end,
    case when exists (select 1 from public.pcourse_steps s where s.course_id = p_course and public.pcourse_part_band(p_student, s.id, 'speaking') >= 7) then 'speaking7' end,
    case when not exists (select 1 from public.pcourse_steps s where s.course_id = p_course
                and not exists (select 1 from public.pcourse_progress p where p.student_id = p_student and p.step_id = s.id and p.finished_at is not null)) then 'finished' end
  ], null)
$$;

-- The ONLY way students see other students: name, points, rank, streak, badges and stars. Never scores or answers.
create or replace function public.pcourse_board(p_scope text default 'all', p_group uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as
$$
declare
  uid uuid := auth.uid(); teacher boolean := public.is_teacher(); c uuid; r jsonb; mine uuid[]; off uuid[]; anon uuid[]; since timestamptz; midnight timestamptz; rows jsonb;
begin
  select e.course_id into c from public.pcourse_enrolments e join public.pcourse_courses k on k.id = e.course_id where e.student_id = uid and k.is_active limit 1;
  if c is null and teacher then select id into c from public.pcourse_courses order by created_at limit 1; end if;
  if c is null then raise exception 'not in the course'; end if;
  r := public.pcourse_rules(c);
  mine := array(select group_id from public.group_members where student_id = uid);
  off := array(select x::uuid from jsonb_array_elements_text(r->'groups_off') x);
  anon := array(select x::uuid from jsonb_array_elements_text(r->'groups_anon') x);
  if not teacher and (not (r->>'board_on')::boolean or mine && off) then return jsonb_build_object('on', false); end if;
  midnight := public.pcourse_today()::timestamp at time zone 'Asia/Tashkent';
  since := case p_scope when 'today' then midnight when 'week' then date_trunc('week', public.pcourse_today()::timestamp) at time zone 'Asia/Tashkent' end;

  with people as (
    select e.student_id id, coalesce(p.full_name, 'Student') full_name,
           array(select group_id from public.group_members g where g.student_id = e.student_id) gs
      from public.pcourse_enrolments e join public.profiles p on p.id = e.student_id where e.course_id = c
  ), pts as (
    select x.* from public.pcourse_points x
     where not (r->>'final')::boolean or x.reason not in ('writing','speaking') or public.pcourse_part_confirmed(x.student_id, x.step_id, x.reason)
  ), seen as (
    select * from people
     where (teacher or id = uid or not gs && off)
       and (p_scope <> 'group' or (case when teacher then p_group = any (gs) else gs && mine end))
  ), tot as (
    select s.id, s.full_name, s.gs,
           coalesce(sum(x.points) filter (where since is null or x.created_at >= since), 0) pts,
           max(x.created_at) filter (where since is null or x.created_at >= since) last_at,
           coalesce(sum(x.points) filter (where x.created_at < midnight), 0) old_pts,
           max(x.created_at) filter (where x.created_at < midnight) old_at
      from seen s left join pts x on x.student_id = s.id group by s.id, s.full_name, s.gs
  ), ranked as (
    -- a tie: whoever reached the points first is higher
    select *, row_number() over (order by pts desc, last_at asc nulls last, full_name) rk,
           row_number() over (order by old_pts desc, old_at asc nulls last, full_name) old_rk,
           bool_or(old_at is not null) over () has_old
      from tot
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'rank', rk, 'was', case when since is null and has_old then old_rk end,
           'name', case when not teacher and id <> uid and gs && anon then 'Student' else full_name end,
           'points', pts, 'me', id = uid, 'streak', public.pcourse_streak_now(id), 'badges', to_jsonb(public.pcourse_badges(id, c)),
           'stars', (select count(*) from public.pcourse_stars z where z.student_id = id))
           || case when teacher then jsonb_build_object('id', id) else '{}'::jsonb end order by rk), '[]'::jsonb)
    into rows from ranked;
  return jsonb_build_object('on', true, 'final', (r->>'final')::boolean, 'rows', rows);
end
$$;

create or replace function public.pcourse_my_rewards()
returns jsonb language plpgsql stable security definer set search_path = public as
$$
declare uid uuid := auth.uid(); c uuid; me text; stars jsonb; letters jsonb; done boolean; fin timestamptz;
begin
  select e.course_id, p.full_name into c, me from public.pcourse_enrolments e join public.profiles p on p.id = e.student_id where e.student_id = uid limit 1;
  if c is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('step_id', z.step_id, 'step_no', s.position, 'title', s.title, 'band', z.overall_band, 'status', z.status) order by s.position), '[]'::jsonb)
    into stars from public.pcourse_stars z join public.pcourse_steps s on s.id = z.step_id where z.student_id = uid;
  done := 'finished' = any (public.pcourse_badges(uid, c));
  select max(finished_at) into fin from public.pcourse_progress where student_id = uid;
  select coalesce(jsonb_agg(jsonb_build_object('key', q.k, 'title', q.title, 'at', q.at, 'seen', exists (select 1 from public.pcourse_letters_seen v where v.student_id = uid and v.letter_key = q.k),
           'body', replace(replace(replace(q.body, '{first_name}', split_part(coalesce(me, ''), ' ', 1)), '{band}', coalesce(to_char(q.band, 'FM9.0'), '')), '{lesson}', coalesce(q.lesson, ''))) order by q.at desc), '[]'::jsonb)
    into letters from (
      select 'star:' || z.step_id k, l.title, l.body, z.overall_band band, s.title lesson, z.created_at at
        from (select *, row_number() over (order by created_at, step_id) n from public.pcourse_stars where student_id = uid) z
        join public.pcourse_steps s on s.id = z.step_id
        join public.pcourse_letters l on l.kind = case when z.n = 1 then 'first_star' else 'next_star' end
      union all
      select 'finished', l.title, l.body, null, null, fin from public.pcourse_letters l where done and l.kind = 'course_finished'
    ) q where btrim(q.body) <> '';
  return jsonb_build_object(
    'points', (select coalesce(sum(points), 0) from public.pcourse_points where student_id = uid),
    'streak', public.pcourse_streak_now(uid), 'badges', to_jsonb(public.pcourse_badges(uid, c)), 'stars', stars, 'letters', letters);
end
$$;

create or replace function public.pcourse_letter_seen(p_key text)
returns void language sql security definer set search_path = public as
$$
  insert into public.pcourse_letters_seen (student_id, letter_key)
  select auth.uid(), left(p_key, 80) where exists (select 1 from public.pcourse_enrolments where student_id = auth.uid()) on conflict do nothing
$$;

-- Teacher: count everything again (adds what is missing; nothing is counted twice).
create or replace function public.pcourse_recount()
returns integer language plpgsql security definer set search_path = public as
$$
declare x record; n integer := 0;
begin
  if auth.uid() is not null and not public.is_teacher() then raise exception 'teachers only'; end if;
  for x in select p.student_id, p.step_id from public.pcourse_progress p join public.pcourse_steps s on s.id = p.step_id order by p.finished_at nulls last, s.position loop
    perform public.pcourse_sync(x.student_id, x.step_id);
    n := n + 1;
  end loop;
  return n;
end
$$;

-- ======================================================================
-- 3. LESSON FILES AS NORMAL HOMEWORK
-- ======================================================================
-- The Reading and the Listening of every lesson become pages of the practice bank. Their address "pcourse:5:reading"
-- is only a name: the page itself stays in the private storage, and the answers stay on the server.
insert into public.materials (title, file_name, storage_path, url, mime_type, skill, collection, position, on_shelf)
select 'Intensive IELTS · Lesson ' || n || ' · ' || initcap(p), 'lesson-' || n || '-' || p || '.html', 'pcourse/lesson-' || n || '-' || p,
       'pcourse:' || n || ':' || p, 'text/html', p, 'Intensive IELTS · ' || initcap(p), n, false
  from generate_series(1, 20) n, unnest(array['reading','listening']) p
on conflict (storage_path) do nothing;

-- The lesson and part of a homework task, when that homework was given to a group of the caller.
create or replace function public.pcourse_hw_step(p_task uuid)
returns table (step_id uuid, step_no integer, part text, audio_count integer) language sql stable security definer set search_path = public as
$$
  select s.id, s.position, split_part(t.html_url, ':', 3), s.audio_count
    from public.homework_tasks t join public.homeworks h on h.id = t.homework_id
    join public.pcourse_steps s on s.position = split_part(t.html_url, ':', 2)::integer
    join public.pcourse_courses c on c.id = s.course_id
   where t.id = p_task and t.html_url ~ '^pcourse:[0-9]{1,2}:(reading|listening)$' and (public.is_group_member(h.group_id) or public.is_teacher())
   order by c.created_at limit 1
$$;

create or replace function public.pcourse_hw_can_read(obj text)
returns boolean language sql stable security definer set search_path = public as
$$
  select exists (select 1 from public.homework_tasks t join public.homeworks h on h.id = t.homework_id
    where t.html_url ~ '^pcourse:[0-9]{1,2}:(reading|listening)$' and obj ~ '^step-[0-9]{2}/'
      and lpad(split_part(t.html_url, ':', 2), 2, '0') = substring(obj from '^step-([0-9]{2})/') and public.is_group_member(h.group_id))
$$;
drop policy if exists "pcourse files homework read" on storage.objects;
create policy "pcourse files homework read" on storage.objects for select to authenticated
  using (bucket_id = 'pcourse' and public.pcourse_hw_can_read(name));

-- A student of the course who has not done this part in the course yet gets the score, but not the answers.
create or replace function public.pcourse_hw_answers_open(p_step uuid, p_part text)
returns boolean language sql stable security definer set search_path = public as
$$
  select public.is_teacher()
      or not exists (select 1 from public.pcourse_enrolments e join public.pcourse_steps s on s.course_id = e.course_id where s.id = p_step and e.student_id = auth.uid())
      or exists (select 1 from public.pcourse_results where student_id = auth.uid() and step_id = p_step and part = p_part)
$$;

create or replace function public.pcourse_hw_open(p_task uuid)
returns jsonb language plpgsql stable security definer set search_path = public as
$$
declare s record; done boolean;
begin
  select * into s from public.pcourse_hw_step(p_task);
  if s.step_id is null then raise exception 'This homework is not for your group.'; end if;
  done := exists (select 1 from public.homework_attempts where task_id = p_task and user_id = auth.uid() and submitted_at is not null);
  return jsonb_build_object('step_no', s.step_no, 'part', s.part, 'audio_count', s.audio_count, 'done', done,
    'unlock', case when done and public.pcourse_hw_answers_open(s.step_id, s.part) then public.pcourse_open_part(s.step_id, s.part) end);
end
$$;

-- The same marking as pcourse_submit_test.
create or replace function public.pcourse_mark(c jsonb, p_answers jsonb)
returns jsonb language plpgsql immutable set search_path = public as
$$
declare key jsonb := c->'key'; either jsonb := coalesce(c->'either', '[]'::jsonb); grp jsonb; sel jsonb; want text[]; q integer; idx integer; hits integer; n integer := 0; ok boolean; a text; marks jsonb := '{}'::jsonb;
begin
  for q in 1..40 loop
    grp := (select g from jsonb_array_elements(either) g where g @> to_jsonb(q) limit 1);
    if grp is not null then
      want := array(select public.pcourse_norm(key->x->>0) from jsonb_array_elements_text(grp) x);
      idx := (select o::integer - 1 from jsonb_array_elements_text(grp) with ordinality t(x, o) where x::integer = q);
      sel := p_answers->(q::text);
      hits := 0;
      if jsonb_typeof(sel) = 'array' and jsonb_array_length(sel) <= jsonb_array_length(grp) then
        hits := (select count(distinct public.pcourse_norm(v)) from jsonb_array_elements_text(sel) v where public.pcourse_norm(v) = any (want));
      end if;
      ok := idx < hits;
    else
      a := public.pcourse_norm(p_answers->>(q::text));
      ok := a <> '' and exists (select 1 from jsonb_array_elements_text(coalesce(key->(q::text), '[]'::jsonb)) k where public.pcourse_norm(k) = a);
    end if;
    if ok then n := n + 1; end if;
    marks := marks || jsonb_build_object(q::text, ok);
  end loop;
  return jsonb_build_object('score', n, 'marks', marks);
end
$$;

-- Hand in: marked here, then saved by the site's own homework function, so the deadline, the Gradebook and coins work as always.
create or replace function public.pcourse_hw_submit(p_task uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = public as
$$
declare s record; c jsonb; m jsonb; att integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into s from public.pcourse_hw_step(p_task);
  if s.step_id is null then raise exception 'This homework is not for your group.'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 20000 then raise exception 'bad answers'; end if;
  c := public.pcourse_open_part(s.step_id, s.part);
  if c is null or c->'key' is null then raise exception 'the answers of this lesson are not uploaded yet'; end if;
  m := public.pcourse_mark(c, p_answers);
  -- while the answers are closed, right and wrong are not saved either: a student can read their own attempts
  select attempt_no into att from public.submit_homework_score(p_task, (m->>'score')::integer, 40,
    case when public.pcourse_hw_answers_open(s.step_id, s.part) then jsonb_build_object('answers', p_answers, 'marks', m->'marks',
      'qs', (select jsonb_agg(jsonb_build_object('n', k::integer, 'ok', v) order by k::integer) from jsonb_each(m->'marks') e(k, v)))
    else jsonb_build_object('closed', true) end);
  return jsonb_build_object('attempt_no', att, 'score', m->'score', 'max', 40, 'unlock', case when public.pcourse_hw_answers_open(s.step_id, s.part) then c end);
end
$$;

-- ======================================================================
-- 4. WHO MAY CALL WHAT
-- ======================================================================
do $$
declare f text;
begin
  -- internal: nobody may call these from the website
  foreach f in array array['pcourse_rules(uuid)','pcourse_part_band(uuid,uuid,text)','pcourse_part_confirmed(uuid,uuid,text)','pcourse_runs(uuid)','pcourse_streak_now(uuid)',
    'pcourse_was_on_time(uuid,uuid)','pcourse_sync(uuid,uuid)','pcourse_check_flags(uuid)','pcourse_on_result()','pcourse_on_change()','pcourse_on_day_off()','pcourse_fix_days_off()',
    'pcourse_badges(uuid,uuid)','pcourse_hw_step(uuid)','pcourse_hw_answers_open(uuid,text)','pcourse_phrases(text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['pcourse_board(text,uuid)','pcourse_my_rewards()','pcourse_letter_seen(text)','pcourse_recount()','pcourse_hw_open(uuid)','pcourse_hw_submit(uuid,jsonb)','pcourse_hw_can_read(text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end
$$;

-- Points for work that was handed in before this file was run.
select public.pcourse_recount();

notify pgrst, 'reload schema';

-- Check: expect tables_ok = 6, locked_ok = 6, triggers_ok = 4, pages_ok = 40, letters_ok = 3
select
  (select count(*) from pg_tables where schemaname = 'public' and tablename in ('pcourse_extras','pcourse_points','pcourse_flags','pcourse_stars','pcourse_letters','pcourse_letters_seen')) as tables_ok,
  (select count(*) from pg_tables where schemaname = 'public' and rowsecurity and tablename in ('pcourse_extras','pcourse_points','pcourse_flags','pcourse_stars','pcourse_letters','pcourse_letters_seen')) as locked_ok,
  (select count(*) from pg_trigger where not tgisinternal and tgname in ('pcourse_result_points','pcourse_progress_points','pcourse_flag_star','pcourse_day_off_points')) as triggers_ok,
  (select count(*) from public.materials where storage_path like 'pcourse/lesson-%') as pages_ok,
  (select count(*) from public.pcourse_letters) as letters_ok;
