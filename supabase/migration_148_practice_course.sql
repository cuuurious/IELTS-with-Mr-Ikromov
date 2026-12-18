-- Migration 148: Practice course (2026-12-18).
-- A 1-month course of 20 lessons inside the site: the course path, enrolling students, locking /
-- unlocking (one new lesson per working day; catch-up is off), lesson files
-- stored privately, answers kept on the server, scores, essays and speaking saved for the teacher.
-- ONLY ADDS: new tables (all named pcourse_...), new functions, one new private storage bucket.
-- Nothing that exists is changed or dropped. Safe to run more than once.
-- Run it in the Supabase SQL editor AFTER taking a backup. The check query at the end shows the result.
set lock_timeout = '8s';

-- ---------- the course and its 20 lessons ----------
create table if not exists public.pcourse_courses (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Practice course',
  is_active boolean not null default true,
  starts_on date,                                   -- empty = a student starts on the day they are enrolled
  catch_up boolean not null default false,          -- a student who is behind may open the next lesson the same day
  created_at timestamptz not null default now()
);

create table if not exists public.pcourse_steps (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.pcourse_courses(id) on delete cascade,
  position integer not null check (position between 1 and 60),
  title text not null,
  has_file boolean not null default false,          -- the lesson file has been uploaded
  audio_count integer not null default 0,
  speaking_count integer not null default 0,       -- speaking topics in this lesson (1 or 2)
  -- Parts that must all be finished before the next lesson can open.
  required_parts text[] not null default '{reading,listening,lb_reading,lb_listening,writing,speaking}',
  created_at timestamptz not null default now(),
  unique (course_id, position)
);

-- ---------- who is in the course ----------
create table if not exists public.pcourse_enrolments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.pcourse_courses(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid references public.groups(id) on delete set null,
  enrolled_at timestamptz not null default now(),
  enrolled_by uuid references public.profiles(id) on delete set null default auth.uid(),
  unique (course_id, student_id)
);

-- A teacher's hand unlock of one lesson for one student.
create table if not exists public.pcourse_unlocks (
  student_id uuid not null references public.profiles(id) on delete cascade,
  step_id uuid not null references public.pcourse_steps(id) on delete cascade,
  unlocked_by uuid references public.profiles(id) on delete set null default auth.uid(),
  unlocked_at timestamptz not null default now(),
  primary key (student_id, step_id)
);

-- What each student has done in each lesson. The page's own saved state (answers, essays, ticks)
-- follows the student to any phone or computer. snapshots keeps the FIRST finished state of each part.
create table if not exists public.pcourse_progress (
  student_id uuid not null references public.profiles(id) on delete cascade,
  step_id uuid not null references public.pcourse_steps(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  parts text[] not null default '{}',
  snapshots jsonb not null default '{}'::jsonb,
  rev integer not null default 0,                   -- counts saves, so an old open tab cannot overwrite newer work
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (student_id, step_id)
);

-- Answer keys, explanations, audioscripts, model answers and speaking questions of each lesson.
-- Students can NEVER read this table; the functions below hand a part over only after it is submitted.
create table if not exists public.pcourse_answers (
  step_id uuid primary key references public.pcourse_steps(id) on delete cascade,
  content jsonb not null,
  updated_at timestamptz not null default now()
);

-- One row per submitted part per attempt. attempt_no 1 is the one that counts; retakes are kept too.
create table if not exists public.pcourse_results (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  step_id uuid not null references public.pcourse_steps(id) on delete cascade,
  part text not null check (part in ('reading','listening','writing1','writing2','speaking1','speaking2')),
  attempt_no integer not null default 1,
  score integer,
  max_score integer,
  band numeric,
  results jsonb not null default '{}'::jsonb,
  submitted_at timestamptz not null default now(),
  unique (student_id, step_id, part, attempt_no)
);
create index if not exists pcourse_results_step_idx on public.pcourse_results (step_id);
create index if not exists pcourse_results_time_idx on public.pcourse_results (submitted_at desc);

-- Days off, chosen on the teacher's calendar. Sundays are always off (no row needed).
create table if not exists public.pcourse_days_off (
  day date primary key,
  reason text,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------- starting rows ----------
insert into public.pcourse_courses (title)
select 'Practice course' where not exists (select 1 from public.pcourse_courses);

insert into public.pcourse_steps (course_id, position, title)
select c.id, g, 'Lesson ' || g
from (select id from public.pcourse_courses order by created_at limit 1) c, generate_series(1, 20) g
on conflict (course_id, position) do nothing;

insert into public.pcourse_days_off (day, reason) values
  ('2026-12-31', 'New Year'), ('2027-01-01', 'New Year')
on conflict (day) do nothing;

-- ---------- helpers ----------
create or replace function public.pcourse_today()
returns date language sql stable set search_path = public as
$$ select (now() at time zone 'Asia/Tashkent')::date $$;

create or replace function public.pcourse_is_working_day(d date)
returns boolean language sql stable set search_path = public as
$$ select extract(dow from d) <> 0 and not exists (select 1 from public.pcourse_days_off o where o.day = d) $$;

create or replace function public.pcourse_next_working_day(d date)
returns date language plpgsql stable set search_path = public as
$$
declare x date := d;
begin
  for i in 1..60 loop
    if public.pcourse_is_working_day(x) then return x; end if;
    x := x + 1;
  end loop;
  return x;
end
$$;

-- Which lesson a student should be on today: working days since their first day, counting today.
create or replace function public.pcourse_expected_step(p_student uuid, p_course uuid)
returns integer language sql stable security definer set search_path = public as
$$
  select greatest(1, (
    select count(*)::integer
      from generate_series(greatest((e.enrolled_at at time zone 'Asia/Tashkent')::date, coalesce(c.starts_on, '2000-01-01'::date)),
                           public.pcourse_today(), interval '1 day') d
     where public.pcourse_is_working_day(d::date)))
    from public.pcourse_enrolments e join public.pcourse_courses c on c.id = e.course_id
   where e.student_id = p_student and e.course_id = p_course
$$;

-- Is this lesson open for this student right now?  (This is the real lock; the screen only shows it.)
--   unlocked by the teacher, or already started .. open
--   lesson 1 ..................................... open once enrolled and the course start date has come
--   lesson N ..................................... open on a working day when lesson N-1 was finished on an
--                                                  EARLIER day, or the student is behind and catch-up is on
create or replace function public.pcourse_step_is_open(p_student uuid, p_step uuid)
returns boolean language plpgsql stable security definer set search_path = public as
$$
declare
  s record;
  prev_fin timestamptz;
begin
  if p_student is null then return false; end if;
  if p_student is distinct from auth.uid() and not public.is_teacher() then return false; end if;
  select st.id, st.course_id, st.position, c.is_active, c.starts_on, c.catch_up into s
    from public.pcourse_steps st join public.pcourse_courses c on c.id = st.course_id
   where st.id = p_step;
  if not found or not s.is_active then return false; end if;
  if not exists (select 1 from public.pcourse_enrolments e where e.course_id = s.course_id and e.student_id = p_student) then
    return false;
  end if;
  if exists (select 1 from public.pcourse_progress where student_id = p_student and step_id = p_step) then return true; end if;
  if exists (select 1 from public.pcourse_unlocks where student_id = p_student and step_id = p_step) then return true; end if;
  if s.starts_on is not null and public.pcourse_today() < s.starts_on then return false; end if;
  if s.position = 1 then return true; end if;
  select pr.finished_at into prev_fin
    from public.pcourse_steps ps
    join public.pcourse_progress pr on pr.step_id = ps.id and pr.student_id = p_student
   where ps.course_id = s.course_id and ps.position = s.position - 1;
  if prev_fin is null or not public.pcourse_is_working_day(public.pcourse_today()) then return false; end if;
  return (prev_fin at time zone 'Asia/Tashkent')::date < public.pcourse_today()
      or (s.catch_up and s.position <= public.pcourse_expected_step(p_student, s.course_id));
end
$$;

-- The student's whole path: all lessons, each finished / open / locked. Locked lessons show only number + title.
create or replace function public.pcourse_my_path()
returns table (
  step_id uuid, step_no integer, title text, has_file boolean, audio_count integer, speaking_count integer, state text, opens_on date,
  parts text[], required_parts text[], started_at timestamptz, finished_at timestamptz,
  today date, today_is_working_day boolean
)
language plpgsql stable security definer set search_path = public as
$$
declare uid uuid := auth.uid();
begin
  return query
  select st.id, st.position, st.title, st.has_file, st.audio_count, st.speaking_count,
         case when pr.finished_at is not null then 'finished'
              when public.pcourse_step_is_open(uid, st.id) then 'open'
              else 'locked' end,
         case when pr.finished_at is null and not public.pcourse_step_is_open(uid, st.id) and prevp.finished_at is not null
              then public.pcourse_next_working_day(greatest(((prevp.finished_at at time zone 'Asia/Tashkent')::date) + 1, public.pcourse_today(), coalesce(c.starts_on, public.pcourse_today())))
              when st.position = 1 and pr.finished_at is null and c.starts_on > public.pcourse_today() then c.starts_on
              else null end,
         coalesce(pr.parts, '{}'), st.required_parts, pr.started_at, pr.finished_at,
         public.pcourse_today(), public.pcourse_is_working_day(public.pcourse_today())
    from public.pcourse_steps st
    join public.pcourse_courses c on c.id = st.course_id and c.is_active
    join public.pcourse_enrolments e on e.course_id = c.id and e.student_id = uid
    left join public.pcourse_progress pr on pr.step_id = st.id and pr.student_id = uid
    left join public.pcourse_steps pst on pst.course_id = st.course_id and pst.position = st.position - 1
    left join public.pcourse_progress prevp on prevp.step_id = pst.id and prevp.student_id = uid
   order by st.position;
end
$$;

-- Adds finished parts to a lesson. Parts only ever get ADDED; finished_at is set when every required part is in.
-- Internal: students cannot call it.
create or replace function public.pcourse_add_parts(p_student uuid, p_step uuid, p_parts text[])
returns jsonb language plpgsql security definer set search_path = public as
$$
declare req text[]; have text[]; fin timestamptz;
begin
  insert into public.pcourse_progress (student_id, step_id) values (p_student, p_step) on conflict do nothing;
  select required_parts into req from public.pcourse_steps where id = p_step;
  select parts, finished_at into have, fin from public.pcourse_progress where student_id = p_student and step_id = p_step for update;
  have := coalesce((select array_agg(distinct x) from unnest(have || coalesce(p_parts, '{}')) x), '{}');
  if fin is null and req <@ have then fin := now(); end if;
  update public.pcourse_progress set parts = have, finished_at = fin, updated_at = now() where student_id = p_student and step_id = p_step;
  return jsonb_build_object('parts', have, 'finished', fin is not null);
end
$$;

-- The lesson page saves the student's work. p_rev = the version this screen started from: an old tab or a
-- second device cannot overwrite newer work. Reading / Listening and their Language Boxes count only when the
-- test was really submitted to the server; Writing and Speaking are never taken from the page.
create or replace function public.pcourse_save_state(p_step uuid, p_state jsonb, p_parts text[], p_rev integer)
returns jsonb language plpgsql security definer set search_path = public as
$$
declare
  uid uuid := auth.uid();
  cur public.pcourse_progress%rowtype;
  ok text[];
  out jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not public.pcourse_step_is_open(uid, p_step) then raise exception 'lesson is locked'; end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then raise exception 'bad state'; end if;
  if length(p_state::text) > 250000 then raise exception 'state too large'; end if;
  insert into public.pcourse_progress (student_id, step_id) values (uid, p_step) on conflict do nothing;
  select * into cur from public.pcourse_progress where student_id = uid and step_id = p_step for update;
  if cur.rev <> coalesce(p_rev, -1) and cur.state is distinct from p_state then
    return jsonb_build_object('stale', true, 'rev', cur.rev);
  end if;
  ok := coalesce((select array_agg(distinct x) from unnest(p_parts) x
         where (x in ('reading','lb_reading') and exists (select 1 from public.pcourse_results r where r.student_id = uid and r.step_id = p_step and r.part = 'reading'))
            or (x in ('listening','lb_listening') and exists (select 1 from public.pcourse_results r where r.student_id = uid and r.step_id = p_step and r.part = 'listening'))), '{}');
  update public.pcourse_progress set state = p_state, rev = cur.rev + 1, updated_at = now() where student_id = uid and step_id = p_step;
  out := public.pcourse_add_parts(uid, p_step, ok);
  return out || jsonb_build_object('rev', cur.rev + 1);
end
$$;

-- ---------- answers, marked on the server ----------
-- The same clean-up of an answer as in the lesson page: capitals, punctuation, hyphens and extra spaces do not matter.
create or replace function public.pcourse_norm(s text)
returns text language sql immutable set search_path = public as
$$
  select btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    translate(lower(coalesce(s, '')), '’‘', ''''''), '(\d),(\d)', '\1\2', 'g'), '[-–—]', ' ', 'g'), '[.,;:!?"“”]', '', 'g'), '\s+', ' ', 'g'))
$$;

create or replace function public.pcourse_band(p_part text, n integer)
returns numeric language sql immutable set search_path = public as
$$
  select case when n >= 39 then 9 when n >= 37 then 8.5 when n >= 35 then 8
              when n >= (case when p_part = 'listening' then 32 else 33 end) then 7.5
              when n >= 30 then 7
              when n >= (case when p_part = 'listening' then 26 else 27 end) then 6.5
              when n >= 23 then 6
              when n >= (case when p_part = 'listening' then 18 else 19 end) then 5.5
              when n >= (case when p_part = 'listening' then 16 else 15 end) then 5
              when n >= 13 then 4.5 when n >= 10 then 4 else null end
$$;

-- What a submitted part opens: keys + explanations + Language Boxes (+ audioscript), or the model essays.
create or replace function public.pcourse_open_part(p_step uuid, p_part text)
returns jsonb language sql stable security definer set search_path = public as
$$
  select case p_part when 'reading' then content->'R' when 'listening' then content->'L'
                     when 'writing' then jsonb_build_object('m1', content->'W'->'m1', 'm2', content->'W'->'m2') end
    from public.pcourse_answers where step_id = p_step
$$;

-- Hand in Reading or Listening. Takes ANSWERS, never a score.
-- p_answers: {"1":"text", ..., "21":["A","C"], "22":["A","C"]}  (lists = "choose TWO" questions)
create or replace function public.pcourse_submit_test(p_step uuid, p_part text, p_answers jsonb, p_info jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as
$$
declare
  uid uuid := auth.uid();
  c jsonb; key jsonb; either jsonb; grp jsonb; sel jsonb; want text[];
  q integer; idx integer; hits integer; n integer := 0; ok boolean; a text; marks jsonb := '{}'::jsonb;
  att integer; row public.pcourse_results%rowtype;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if p_part not in ('reading','listening') then raise exception 'bad part'; end if;
  if not public.pcourse_step_is_open(uid, p_step) then raise exception 'lesson is locked'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 20000 then raise exception 'bad answers'; end if;
  c := public.pcourse_open_part(p_step, p_part);
  if c is null or c->'key' is null then raise exception 'the answers of this lesson are not uploaded yet'; end if;
  key := c->'key'; either := coalesce(c->'either', '[]'::jsonb);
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
  perform 1 from public.pcourse_enrolments where student_id = uid for update;   -- two quick taps cannot get the same attempt number
  att := (select coalesce(max(attempt_no), 0) + 1 from public.pcourse_results where student_id = uid and step_id = p_step and part = p_part);
  insert into public.pcourse_results (student_id, step_id, part, attempt_no, score, max_score, band, results)
  values (uid, p_step, p_part, att, n, 40, public.pcourse_band(p_part, n),
          jsonb_build_object('answers', p_answers, 'marks', marks, 'info', case when length(coalesce(p_info, '{}'::jsonb)::text) < 2000 then p_info else '{}'::jsonb end))
  returning * into row;
  insert into public.pcourse_progress (student_id, step_id) values (uid, p_step) on conflict do nothing;
  return jsonb_build_object('attempt_no', att, 'score', n, 'band', row.band, 'unlock', c);
end
$$;

-- Hand in Writing. Both tasks must reach the minimum length, so an empty or half-written test never counts.
create or replace function public.pcourse_submit_writing(p_step uuid, p_t1 text, p_t2 text, p_info jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as
$$
declare
  uid uuid := auth.uid();
  w1 integer := (select count(*) from regexp_matches(coalesce(p_t1, ''), '\S+', 'g'));
  w2 integer := (select count(*) from regexp_matches(coalesce(p_t2, ''), '\S+', 'g'));
  att integer; id1 uuid; id2 uuid; prog jsonb; info jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not public.pcourse_step_is_open(uid, p_step) then raise exception 'lesson is locked'; end if;
  if length(coalesce(p_t1, '')) + length(coalesce(p_t2, '')) > 60000 then raise exception 'the text is too long'; end if;
  if w1 < 150 or w2 < 250 then raise exception 'Task 1 needs 150 words and Task 2 needs 250 words'; end if;
  info := case when length(coalesce(p_info, '{}'::jsonb)::text) < 2000 then p_info else '{}'::jsonb end;
  perform 1 from public.pcourse_enrolments where student_id = uid for update;
  att := (select coalesce(max(attempt_no), 0) + 1 from public.pcourse_results where student_id = uid and step_id = p_step and part = 'writing1');
  insert into public.pcourse_results (student_id, step_id, part, attempt_no, results)
  values (uid, p_step, 'writing1', att, jsonb_build_object('texts', jsonb_build_array(jsonb_build_object('text', p_t1, 'words', w1)), 'info', info)) returning id into id1;
  insert into public.pcourse_results (student_id, step_id, part, attempt_no, results)
  values (uid, p_step, 'writing2', att, jsonb_build_object('texts', jsonb_build_array(jsonb_build_object('text', p_t2, 'words', w2)), 'info', info)) returning id into id2;
  prog := public.pcourse_add_parts(uid, p_step, array['writing']);
  return prog || jsonb_build_object('attempt_no', att, 'ids', jsonb_build_array(id1, id2), 'unlock', public.pcourse_open_part(p_step, 'writing'));
end
$$;

-- The speaking questions of one topic. Model answers are added only after the student has handed it in.
create or replace function public.pcourse_speaking_set(p_step uuid, p_n integer)
returns jsonb language plpgsql stable security definer set search_path = public as
$$
declare uid uuid := auth.uid(); c jsonb; done boolean;
begin
  if not public.is_teacher() and not public.pcourse_step_is_open(uid, p_step) then raise exception 'lesson is locked'; end if;
  select content->'S' into c from public.pcourse_answers where step_id = p_step;
  done := public.is_teacher() or exists (select 1 from public.pcourse_results where student_id = uid and step_id = p_step and part = 'speaking' || p_n);
  return case when done then c->'sets'->(p_n - 1) else c->'plain'->(p_n - 1) end;
end
$$;

-- Hand in one speaking topic (the recordings are already uploaded by the speaking screen).
create or replace function public.pcourse_submit_speaking(p_step uuid, p_n integer, p_results jsonb)
returns jsonb language plpgsql security definer set search_path = public as
$$
declare uid uuid := auth.uid(); cnt integer; att integer; row public.pcourse_results%rowtype; pt text := 'speaking' || p_n;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not public.pcourse_step_is_open(uid, p_step) then raise exception 'lesson is locked'; end if;
  select speaking_count into cnt from public.pcourse_steps where id = p_step;
  if p_n is null or p_n < 1 or p_n > cnt then raise exception 'bad topic'; end if;
  if coalesce(jsonb_typeof(p_results->'speaking'->'answers'), '') <> 'array' or jsonb_array_length(p_results->'speaking'->'answers') = 0
     or length(p_results::text) > 60000 then raise exception 'nothing was recorded'; end if;
  perform 1 from public.pcourse_enrolments where student_id = uid for update;
  att := (select coalesce(max(attempt_no), 0) + 1 from public.pcourse_results where student_id = uid and step_id = p_step and part = pt);
  insert into public.pcourse_results (student_id, step_id, part, attempt_no, results)
  values (uid, p_step, pt, att, jsonb_build_object('speaking', p_results->'speaking')) returning * into row;
  if (select count(distinct part) from public.pcourse_results where student_id = uid and step_id = p_step and part like 'speaking%') >= cnt then
    perform public.pcourse_add_parts(uid, p_step, array['speaking']);
  else
    insert into public.pcourse_progress (student_id, step_id) values (uid, p_step) on conflict do nothing;
  end if;
  return jsonb_build_object('id', row.id, 'attempt_no', att, 'submitted_at', row.submitted_at);
end
$$;

-- Everything the lesson screen needs to open: the saved work, its version, and the parts already submitted.
create or replace function public.pcourse_lesson_open(p_step uuid)
returns jsonb language plpgsql stable security definer set search_path = public as
$$
declare uid uuid := auth.uid(); pr public.pcourse_progress%rowtype; u jsonb := '{}'::jsonb;
begin
  if not public.pcourse_step_is_open(uid, p_step) then raise exception 'lesson is locked'; end if;
  select * into pr from public.pcourse_progress where student_id = uid and step_id = p_step;
  if exists (select 1 from public.pcourse_results where student_id = uid and step_id = p_step and part = 'reading') then u := u || jsonb_build_object('reading', public.pcourse_open_part(p_step, 'reading')); end if;
  if exists (select 1 from public.pcourse_results where student_id = uid and step_id = p_step and part = 'listening') then u := u || jsonb_build_object('listening', public.pcourse_open_part(p_step, 'listening')); end if;
  if exists (select 1 from public.pcourse_results where student_id = uid and step_id = p_step and part = 'writing1') then u := u || jsonb_build_object('writing', public.pcourse_open_part(p_step, 'writing')); end if;
  return jsonb_build_object('state', coalesce(pr.state, '{}'::jsonb), 'rev', coalesce(pr.rev, 0), 'parts', coalesce(to_jsonb(pr.parts), '[]'::jsonb), 'unlocked', u);
end
$$;

-- The AI function saves its feedback here (server only). A band given by the teacher always stays.
create or replace function public.pcourse_save_ai(p_id uuid, p_band numeric, p_ai jsonb)
returns void language sql security definer set search_path = public as
$$
  update public.pcourse_results
     set results = results || jsonb_build_object('ai', p_ai),
         band = coalesce((results->'teacher'->>'band')::numeric, p_band, band)
   where id = p_id
$$;

-- Teacher: mark one part finished by hand for one student (for example when a check failed).
create or replace function public.pcourse_teacher_mark_part(p_student uuid, p_step uuid, p_part text)
returns jsonb language plpgsql security definer set search_path = public as
$$
begin
  if not public.is_teacher() then raise exception 'teachers only'; end if;
  return public.pcourse_add_parts(p_student, p_step, array[p_part]);
end
$$;

-- Storage rule: a student may download a lesson file only when that lesson is open for them.
create or replace function public.pcourse_can_read_object(obj text)
returns boolean language plpgsql stable security definer set search_path = public as
$$
declare pos integer; sid uuid;
begin
  pos := nullif(substring(obj from '^step-([0-9]+)/'), '')::integer;
  if pos is null then return false; end if;
  select st.id into sid from public.pcourse_steps st join public.pcourse_courses c on c.id = st.course_id
   where st.position = pos and c.is_active order by c.created_at limit 1;
  if sid is null then return false; end if;
  return public.pcourse_step_is_open(auth.uid(), sid);
end
$$;

revoke all on function public.pcourse_step_is_open(uuid, uuid) from public, anon;
revoke all on function public.pcourse_my_path() from public, anon;
revoke all on function public.pcourse_save_state(uuid, jsonb, text[], integer) from public, anon;
revoke all on function public.pcourse_submit_test(uuid, text, jsonb, jsonb) from public, anon;
revoke all on function public.pcourse_submit_writing(uuid, text, text, jsonb) from public, anon;
revoke all on function public.pcourse_submit_speaking(uuid, integer, jsonb) from public, anon;
revoke all on function public.pcourse_speaking_set(uuid, integer) from public, anon;
revoke all on function public.pcourse_lesson_open(uuid) from public, anon;
-- Internal functions: nobody may call these from the website.
revoke all on function public.pcourse_expected_step(uuid, uuid) from public, anon, authenticated;
revoke all on function public.pcourse_add_parts(uuid, uuid, text[]) from public, anon, authenticated;
revoke all on function public.pcourse_open_part(uuid, text) from public, anon, authenticated;
revoke all on function public.pcourse_save_ai(uuid, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.pcourse_save_ai(uuid, numeric, jsonb) to service_role;
revoke all on function public.pcourse_teacher_mark_part(uuid, uuid, text) from public, anon;
revoke all on function public.pcourse_can_read_object(text) from public, anon;
grant execute on function public.pcourse_step_is_open(uuid, uuid) to authenticated;
grant execute on function public.pcourse_my_path() to authenticated;
grant execute on function public.pcourse_save_state(uuid, jsonb, text[], integer) to authenticated;
grant execute on function public.pcourse_submit_test(uuid, text, jsonb, jsonb) to authenticated;
grant execute on function public.pcourse_submit_writing(uuid, text, text, jsonb) to authenticated;
grant execute on function public.pcourse_submit_speaking(uuid, integer, jsonb) to authenticated;
grant execute on function public.pcourse_speaking_set(uuid, integer) to authenticated;
grant execute on function public.pcourse_lesson_open(uuid) to authenticated;
grant execute on function public.pcourse_teacher_mark_part(uuid, uuid, text) to authenticated;
grant execute on function public.pcourse_can_read_object(text) to authenticated;
grant execute on function public.pcourse_today() to authenticated;
grant execute on function public.pcourse_is_working_day(date) to authenticated;
grant execute on function public.pcourse_next_working_day(date) to authenticated;

-- ---------- row-level security ----------
alter table public.pcourse_courses enable row level security;
alter table public.pcourse_steps enable row level security;
alter table public.pcourse_enrolments enable row level security;
alter table public.pcourse_unlocks enable row level security;
alter table public.pcourse_progress enable row level security;
alter table public.pcourse_days_off enable row level security;
alter table public.pcourse_answers enable row level security;
alter table public.pcourse_results enable row level security;

-- Answers: teacher only.
drop policy if exists "pcourse answers teacher" on public.pcourse_answers;
create policy "pcourse answers teacher" on public.pcourse_answers for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

-- Results: a student reads their own; the teacher reads all and may change the band and comment.
drop policy if exists "pcourse results read" on public.pcourse_results;
create policy "pcourse results read" on public.pcourse_results for select to authenticated
  using (student_id = auth.uid() or (select public.is_teacher()));
drop policy if exists "pcourse results teacher" on public.pcourse_results;
create policy "pcourse results teacher" on public.pcourse_results for update to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

drop policy if exists "pcourse courses read" on public.pcourse_courses;
create policy "pcourse courses read" on public.pcourse_courses for select to authenticated
  using ((select public.is_teacher()) or exists (select 1 from public.pcourse_enrolments e where e.course_id = id and e.student_id = auth.uid()));
drop policy if exists "pcourse courses teacher" on public.pcourse_courses;
create policy "pcourse courses teacher" on public.pcourse_courses for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

drop policy if exists "pcourse steps read" on public.pcourse_steps;
create policy "pcourse steps read" on public.pcourse_steps for select to authenticated
  using ((select public.is_teacher()) or exists (select 1 from public.pcourse_enrolments e where e.course_id = pcourse_steps.course_id and e.student_id = auth.uid()));
drop policy if exists "pcourse steps teacher" on public.pcourse_steps;
create policy "pcourse steps teacher" on public.pcourse_steps for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

drop policy if exists "pcourse enrolments read" on public.pcourse_enrolments;
create policy "pcourse enrolments read" on public.pcourse_enrolments for select to authenticated
  using (student_id = auth.uid() or (select public.is_teacher()));
drop policy if exists "pcourse enrolments teacher" on public.pcourse_enrolments;
create policy "pcourse enrolments teacher" on public.pcourse_enrolments for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

drop policy if exists "pcourse unlocks read" on public.pcourse_unlocks;
create policy "pcourse unlocks read" on public.pcourse_unlocks for select to authenticated
  using (student_id = auth.uid() or (select public.is_teacher()));
drop policy if exists "pcourse unlocks teacher" on public.pcourse_unlocks;
create policy "pcourse unlocks teacher" on public.pcourse_unlocks for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

-- Students only READ their progress; every write goes through pcourse_save_state.
drop policy if exists "pcourse progress read" on public.pcourse_progress;
create policy "pcourse progress read" on public.pcourse_progress for select to authenticated
  using (student_id = auth.uid() or (select public.is_teacher()));

drop policy if exists "pcourse days off read" on public.pcourse_days_off;
create policy "pcourse days off read" on public.pcourse_days_off for select to authenticated using (true);
drop policy if exists "pcourse days off teacher" on public.pcourse_days_off;
create policy "pcourse days off teacher" on public.pcourse_days_off for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

-- ---------- private storage for the lesson files ----------
insert into storage.buckets (id, name, public)
values ('pcourse', 'pcourse', false)
on conflict (id) do nothing;

drop policy if exists "pcourse files read" on storage.objects;
create policy "pcourse files read" on storage.objects for select to authenticated
  using (bucket_id = 'pcourse' and ((select public.is_teacher()) or public.pcourse_can_read_object(name)));
drop policy if exists "pcourse files teacher write" on storage.objects;
create policy "pcourse files teacher write" on storage.objects for insert to authenticated
  with check (bucket_id = 'pcourse' and (select public.is_teacher()));
drop policy if exists "pcourse files teacher update" on storage.objects;
create policy "pcourse files teacher update" on storage.objects for update to authenticated
  using (bucket_id = 'pcourse' and (select public.is_teacher()));
drop policy if exists "pcourse files teacher delete" on storage.objects;
create policy "pcourse files teacher delete" on storage.objects for delete to authenticated
  using (bucket_id = 'pcourse' and (select public.is_teacher()));

notify pgrst, 'reload schema';

-- Check: expect tables_ok = 8, steps_ok = 20, days_off_ok = 2 or more, bucket_ok = 1, functions_ok = 19
select
  (select count(*) from information_schema.tables where table_schema='public' and table_name like 'pcourse\_%') as tables_ok,
  (select count(*) from public.pcourse_steps) as steps_ok,
  (select count(*) from public.pcourse_days_off) as days_off_ok,
  (select count(*) from storage.buckets where id = 'pcourse') as bucket_ok,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname='public' and p.proname like 'pcourse\_%') as functions_ok;
