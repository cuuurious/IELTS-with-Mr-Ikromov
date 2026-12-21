-- migration_152_foundation_schedule.sql  (run in the Supabase SQL editor AFTER a backup; run before migration_153)
-- Foundation course: class days/times per group, per-student start lesson, auto-opening for finishers,
-- deadline = next class time, Late (the lesson gives NO points, no minus, next lesson not blocked), extras from the homework bank,
-- course end date (extendable), catch-up for students who joined after the group started (points, no deadline, no Late).
-- Rules decided by Jasur on 20 Dec 2026 (late rule updated the same day). Does not touch the anti-cheat functions (150/150b).

create table if not exists foundation_group_schedule(
  group_id uuid primary key references groups(id) on delete cascade,
  slots jsonb not null,                      -- [{"dow":2,"time":"14:00"},{"dow":4,"time":"14:00"},{"dow":6,"time":"14:00"}]  dow: 1=Mon..7=Sun
  tz text not null default 'Asia/Tashkent',
  course_start date not null,
  first_lesson int not null default 1 check (first_lesson between 1 and 36),   -- the lesson taught at the first class (a group that is already further along starts at its own lesson, e.g. 7)
  course_end date not null,
  end_extended_at timestamptz,
  created_by uuid, created_at timestamptz not null default now()
);

create table if not exists foundation_enrolment(
  student_id uuid not null references profiles(id) on delete cascade,
  group_id uuid not null references groups(id) on delete cascade,
  start_lesson int not null default 1 check (start_lesson between 1 and 36),
  enrolled_at timestamptz not null default now(),
  primary key (student_id, group_id)
);

-- per student and lesson: what is done (the pages/server set these)
create table if not exists foundation_progress(
  student_id uuid not null references profiles(id) on delete cascade,
  lesson int not null check (lesson between 1 and 36),
  class_done_at timestamptz,
  workbook_done_at timestamptz,
  finished_at timestamptz,                   -- set by foundation_refresh_finished()
  opened_at timestamptz,                     -- when this lesson opened for the student (auto or by teacher)
  opened_by text check (opened_by in ('start','auto','teacher')),
  late boolean not null default false,       -- Late: finished (or still not finished) after the deadline; the lesson gives 0 points, no minus
  late_points int not null default 0,        -- not used any more (always 0): Late costs the lesson's points, not extra minus points
  primary key (student_id, lesson)
);

-- extras from the homework bank (for a group, or for one student)
create table if not exists foundation_extras(
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  student_id uuid references profiles(id) on delete cascade,   -- null = whole group
  lesson int not null check (lesson between 1 and 36),
  bank_ref text not null,                    -- id/slug of the homework-bank item
  title text,
  required boolean not null default true,
  created_by uuid, created_at timestamptz not null default now()
);
create table if not exists foundation_extra_done(
  extra_id uuid not null references foundation_extras(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  done_at timestamptz not null default now(),
  primary key (extra_id, student_id)
);

-- teacher opens a lesson by hand for one student (for those who did not finish)
create table if not exists foundation_manual_open(
  student_id uuid not null references profiles(id) on delete cascade,
  lesson int not null check (lesson between 1 and 36),
  opened_at timestamptz not null default now(),
  opened_by uuid,
  primary key (student_id, lesson)
);

-- days off: a class that does not take place (national holiday, teacher's business, group trip...). group_id null = all groups.
create table if not exists foundation_days_off(
  id uuid primary key default gen_random_uuid(),
  group_id uuid references groups(id) on delete cascade,
  from_date date not null,
  to_date date not null,
  reason text,
  created_by uuid, created_at timestamptz not null default now(),
  check (to_date >= from_date)
);
create index if not exists foundation_days_off_idx on foundation_days_off(group_id, from_date, to_date);

-- next class time strictly after p_after for a group
create or replace function foundation_next_slot(p_group uuid, p_after timestamptz)
returns timestamptz language plpgsql stable as $$
declare s record; tz text; d date; k int; best timestamptz; cand timestamptz; sl jsonb;
begin
  select * into s from foundation_group_schedule where group_id=p_group;
  if not found then return null; end if;
  tz:=s.tz;
  for k in 0..60 loop
    d := ((p_after at time zone tz)::date + k);
    for sl in select * from jsonb_array_elements(s.slots) loop
      if extract(isodow from d)::int = (sl->>'dow')::int
         and not exists(select 1 from foundation_days_off o
                        where (o.group_id is null or o.group_id=p_group) and d between o.from_date and o.to_date) then
        cand := ((d::text||' '||(sl->>'time'))::timestamp) at time zone tz;
        if cand > p_after and (best is null or cand < best) then best:=cand; end if;
      end if;
    end loop;
    if best is not null then return best; end if;
  end loop;
  return null;
end $$;

-- the lesson the group is on at time p_at = first_lesson + real classes held since course_start - 1 (one lesson per class, days off do not count), 1..36.
-- If a group does not go one lesson per class, change this function (or store a teacher-set current lesson in foundation_group_schedule).
create or replace function foundation_group_lesson(p_group uuid, p_at timestamptz default now())
returns int language plpgsql stable as $$
declare s record; d date; sl jsonb; n int:=0;
begin
  select * into s from foundation_group_schedule where group_id=p_group;
  if not found then return 1; end if;
  for d in select generate_series(s.course_start, (p_at at time zone s.tz)::date, interval '1 day')::date loop
    for sl in select * from jsonb_array_elements(s.slots) loop
      if extract(isodow from d)::int=(sl->>'dow')::int
         and not exists(select 1 from foundation_days_off o
                        where (o.group_id is null or o.group_id=p_group) and d between o.from_date and o.to_date)
         and (((d::text||' '||(sl->>'time'))::timestamp) at time zone s.tz) <= p_at then
        n:=n+1;
      end if;
    end loop;
  end loop;
  return least(36, greatest(1, s.first_lesson + n - 1));
end $$;

-- is lesson n a CATCH-UP lesson for the student? Catch-up = no deadline, never Late, but it GIVES points.
--   (a) lessons before the student's start lesson, always;
--   (b) a student who joined after the group had started: every lesson below the group's lesson at the moment that lesson opened for the student.
create or replace function foundation_is_catchup(p_student uuid, p_group uuid, p_lesson int, p_at timestamptz default now())
returns boolean language plpgsql stable as $$
declare st int; en timestamptz;
begin
  select start_lesson, enrolled_at into st,en from foundation_enrolment where student_id=p_student and group_id=p_group;
  if st is null then return false; end if;
  if p_lesson < st then return true; end if;
  if foundation_group_lesson(p_group,en) <= (select first_lesson from foundation_group_schedule where group_id=p_group) then return false; end if;   -- joined at the first class: normal rules
  return p_lesson < foundation_group_lesson(p_group,p_at);
end $$;

-- is lesson n finished by the student? (class + workbook + every required extra given for that lesson)
create or replace function foundation_is_finished(p_student uuid, p_lesson int)
returns boolean language sql stable as $$
  select coalesce((select class_done_at is not null and workbook_done_at is not null
                   from foundation_progress where student_id=p_student and lesson=p_lesson),false)
     and not exists(
       select 1 from foundation_extras e
       join foundation_enrolment en on en.group_id=e.group_id and en.student_id=p_student
       where e.lesson=p_lesson and e.required and (e.student_id is null or e.student_id=p_student)
         and not exists(select 1 from foundation_extra_done d where d.extra_id=e.id and d.student_id=p_student))
$$;

-- stamp finished_at when a lesson became finished (call after every save of progress or an extra)
create or replace function foundation_refresh_finished(p_student uuid)
returns void language plpgsql as $$
declare r record;
begin
  for r in select lesson from foundation_progress where student_id=p_student and finished_at is null loop
    if foundation_is_finished(p_student,r.lesson) then
      update foundation_progress set finished_at=now() where student_id=p_student and lesson=r.lesson;
    end if;
  end loop;
  -- an extra added later re-opens a finished lesson: clear finished_at
  update foundation_progress p set finished_at=null
   where student_id=p_student and finished_at is not null and not foundation_is_finished(p_student,p.lesson);
end $$;

-- when lesson n (n > start) opens for a student whose lesson n-1 is finished.
--   normal: at the next class time after the finish.
--   immediately (move ahead freely): when lesson n-1 was finished LATE, or lesson n is a catch-up lesson.
create or replace function foundation_gate_time(p_student uuid, p_group uuid, p_lesson int)
returns timestamptz language plpgsql stable as $$
declare pf timestamptz; pdue timestamptz;
begin
  select finished_at into pf from foundation_progress where student_id=p_student and lesson=p_lesson-1;
  if pf is null then return null; end if;
  if foundation_is_catchup(p_student,p_group,p_lesson,pf) then return pf; end if;
  pdue := foundation_due(p_student,p_group,p_lesson-1);
  if pdue is not null and pf > pdue then return pf; end if;
  return foundation_next_slot(p_group, pf);
end $$;

-- status of a lesson for a student at time p_now:  'catchup' | 'open' | 'locked'
--   lessons before the start lesson: always 'catchup' (optional, all open, they give points, never Late)
--   the start lesson: open from enrolment
--   lesson n>start: open when (a) teacher opened it by hand, or (b) lesson n-1 is finished and foundation_gate_time has come
create or replace function foundation_lesson_status(p_student uuid, p_group uuid, p_lesson int, p_now timestamptz default now())
returns text language plpgsql stable as $$
declare st int; t timestamptz;
begin
  select start_lesson into st from foundation_enrolment where student_id=p_student and group_id=p_group;
  if st is null then return 'locked'; end if;
  if p_lesson < st then return 'catchup'; end if;
  if p_lesson = st then return 'open'; end if;
  if exists(select 1 from foundation_manual_open where student_id=p_student and lesson=p_lesson) then return 'open'; end if;
  t := foundation_gate_time(p_student,p_group,p_lesson);
  if t is not null and p_now >= t then return 'open'; end if;
  return 'locked';
end $$;

-- when did lesson n open for the student (for the deadline)
create or replace function foundation_open_time(p_student uuid, p_group uuid, p_lesson int)
returns timestamptz language plpgsql stable as $$
declare st int; m timestamptz; en timestamptz;
begin
  select start_lesson, enrolled_at into st,en from foundation_enrolment where student_id=p_student and group_id=p_group;
  if st is null or p_lesson<st then return null; end if;
  select opened_at into m from foundation_manual_open where student_id=p_student and lesson=p_lesson;
  if m is not null then return m; end if;
  if p_lesson=st then return en; end if;
  return foundation_gate_time(p_student,p_group,p_lesson);
end $$;

-- deadline of lesson n = the first class time after it opened; null for catch-up lessons (no deadline)
create or replace function foundation_due(p_student uuid, p_group uuid, p_lesson int)
returns timestamptz language plpgsql stable as $$
declare o timestamptz; st int; en timestamptz; s1 timestamptz;
begin
  o := foundation_open_time(p_student,p_group,p_lesson);
  if o is null then return null; end if;
  if foundation_is_catchup(p_student,p_group,p_lesson,o) then return null; end if;
  select start_lesson, enrolled_at into st,en from foundation_enrolment where student_id=p_student and group_id=p_group;
  if p_lesson=st and not exists(select 1 from foundation_manual_open where student_id=p_student and lesson=p_lesson) then
    -- start lesson: done in the first class at or after enrolment, due at the class after that
    s1 := foundation_next_slot(p_group, en - interval '1 second');
    return foundation_next_slot(p_group, s1);
  end if;
  return foundation_next_slot(p_group,o);
end $$;

-- may this lesson give points when the student finishes it at time p_at (default now)?
-- yes for catch-up lessons and for lessons finished by the deadline; NO for a lesson finished after the deadline (Late = no points, no minus).
-- The points ledger calls this when it awards first-attempt points.
create or replace function foundation_points_allowed(p_student uuid, p_group uuid, p_lesson int, p_at timestamptz default now())
returns boolean language plpgsql stable as $$
declare d timestamptz;
begin
  d := foundation_due(p_student,p_group,p_lesson);
  return d is null or p_at <= d;
end $$;

-- mark Late (once per lesson, never for catch-up lessons). Late only flags the lesson (the lesson gives no points, no minus points).
-- Run every 10 minutes (pg_cron) or when the student opens the course.
create or replace function foundation_mark_late(p_now timestamptz default now(), p_student uuid default null)
returns int language plpgsql as $$
declare r record; n int:=0; due timestamptz;
begin
  for r in select e.student_id, e.group_id, e.start_lesson, g.lesson
           from foundation_enrolment e, generate_series(1,36) g(lesson)
           where g.lesson>=e.start_lesson and (p_student is null or e.student_id=p_student) loop
    due := foundation_due(r.student_id,r.group_id,r.lesson);     -- null for catch-up lessons and unopened lessons
    if due is not null and p_now>due then
      if not coalesce((select finished_at<=due from foundation_progress where student_id=r.student_id and lesson=r.lesson and finished_at is not null),false) then
        insert into foundation_progress(student_id,lesson,late,late_points) values(r.student_id,r.lesson,true,0)
        on conflict (student_id,lesson) do update set late=true, late_points=0 where foundation_progress.late=false;
        if found then n:=n+1; end if;
      end if;
    end if;
  end loop;
  return n;
end $$;

-- extend the course end for the whole group
create or replace function foundation_extend_end(p_group uuid, p_new_end date)
returns void language sql as $$
  update foundation_group_schedule set course_end=p_new_end, end_extended_at=now()
   where group_id=p_group and p_new_end>course_end
$$;

-- who is behind (for the teacher list and reminders): unfinished lessons <= highest open lesson, plus days to the end
create or replace view foundation_behind as
select e.student_id, e.group_id, s.course_end,
       (s.course_end - (now() at time zone s.tz)::date) as days_left,
       count(*) filter (where foundation_lesson_status(e.student_id,e.group_id,g.lesson)<>'locked'
                        and not foundation_is_finished(e.student_id,g.lesson)) as unfinished_open_lessons,
       min(g.lesson) filter (where foundation_lesson_status(e.student_id,e.group_id,g.lesson)<>'locked'
                        and not foundation_is_finished(e.student_id,g.lesson)) as first_unfinished
from foundation_enrolment e
join foundation_group_schedule s on s.group_id=e.group_id
cross join generate_series(1,36) g(lesson)
group by e.student_id,e.group_id,s.course_end,s.tz;


-- announce a day off (or a range). group null = every group. Deadlines and openings move to the next real class by themselves
-- (they are always computed from foundation_next_slot). A Late mark that is no longer overdue is removed.
create or replace function foundation_announce_day_off(p_group uuid, p_from date, p_to date, p_reason text default null, p_by uuid default null)
returns int language plpgsql security definer set search_path=public as $$
declare r record; n int:=0; due timestamptz;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  insert into foundation_days_off(group_id,from_date,to_date,reason,created_by) values(p_group,p_from,coalesce(p_to,p_from),p_reason,p_by);
  -- a day off moves the course end (it never moves it earlier)
  for r in select group_id from foundation_group_schedule where p_group is null or group_id=p_group loop
    perform foundation_extend_end(r.group_id, foundation_suggest_end(r.group_id));
  end loop;
  for r in select p.student_id, p.lesson, e.group_id from foundation_progress p
           join foundation_enrolment e on e.student_id=p.student_id
           where p.late and (p_group is null or e.group_id=p_group) loop
    due := foundation_due(r.student_id, r.group_id, r.lesson);
    if due is not null and now() <= due then
      update foundation_progress set late=false, late_points=0 where student_id=r.student_id and lesson=r.lesson;
      n:=n+1;
    end if;
  end loop;
  return n;   -- how many Late marks were cleared
end $$;

create or replace function foundation_cancel_day_off(p_id uuid)
returns void language sql as $$ delete from foundation_days_off where id=p_id $$;

-- calendar of the next class times of a group, with day-off flags (what the teacher sees)
create or replace function foundation_calendar(p_group uuid, p_from date default current_date, p_days int default 60)
returns table(class_time timestamptz, is_off boolean, reason text) language plpgsql stable as $$
declare s record; d date; sl jsonb;
begin
  select * into s from foundation_group_schedule where group_id=p_group;
  if not found then return; end if;
  for d in select generate_series(p_from, p_from+p_days, interval '1 day')::date loop
    for sl in select * from jsonb_array_elements(s.slots) loop
      if extract(isodow from d)::int=(sl->>'dow')::int then
        class_time := ((d::text||' '||(sl->>'time'))::timestamp) at time zone s.tz;
        select true, o.reason into is_off, reason from foundation_days_off o
          where (o.group_id is null or o.group_id=p_group) and d between o.from_date and o.to_date limit 1;
        if not found then is_off:=false; reason:=null; end if;
        return next;
      end if;
    end loop;
  end loop;
end $$;

-- ===== added 20 Dec (after the final decisions) =====

-- the date of the class at which the LAST lesson (36) is taught, counting only real classes (days off skipped)
create or replace function foundation_suggest_end(p_group uuid)
returns date language plpgsql stable as $$
declare s record; d date; sl jsonb; n int:=0; need int;
begin
  select * into s from foundation_group_schedule where group_id=p_group;
  if not found then return null; end if;
  need := 36 - s.first_lesson + 1;
  for d in select generate_series(s.course_start, s.course_start + 800, interval '1 day')::date loop
    for sl in select * from jsonb_array_elements(s.slots) order by (value->>'time') loop
      if extract(isodow from d)::int=(sl->>'dow')::int
         and not exists(select 1 from foundation_days_off o
                        where (o.group_id is null or o.group_id=p_group) and d between o.from_date and o.to_date) then
        n:=n+1;
        if n>=need then return d; end if;
      end if;
    end loop;
  end loop;
  return null;
end $$;

-- the same, before a group exists (what the setup screen suggests)
create or replace function foundation_suggest_end_for(p_slots jsonb, p_start date, p_first int default 1)
returns date language plpgsql stable as $$
declare d date; sl jsonb; n int:=0; need int:=36-p_first+1;
begin
  for d in select generate_series(p_start, p_start+800, interval '1 day')::date loop
    for sl in select * from jsonb_array_elements(p_slots) loop
      if extract(isodow from d)::int=(sl->>'dow')::int then n:=n+1; if n>=need then return d; end if; end if;
    end loop;
  end loop;
  return null;
end $$;

-- teacher sets a group's schedule. Enrols every current member (start lesson = the group's lesson now).
create or replace function foundation_setup_group(p_group uuid, p_slots jsonb, p_start date, p_first int default 1, p_end date default null)
returns date language plpgsql security definer set search_path=public as $$
declare e date;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  e := coalesce(p_end, foundation_suggest_end_for(p_slots,p_start,p_first));
  insert into foundation_group_schedule(group_id,slots,course_start,first_lesson,course_end,created_by)
  values(p_group,p_slots,p_start,p_first,e,auth.uid())
  on conflict (group_id) do update set slots=excluded.slots, course_start=excluded.course_start,
     first_lesson=excluded.first_lesson, course_end=excluded.course_end;
  insert into foundation_enrolment(student_id,group_id,start_lesson)
  select m.student_id,p_group,foundation_group_lesson(p_group,now())
    from group_members m where m.group_id=p_group
  on conflict do nothing;
  return e;
end $$;

-- a student added to a group that has a schedule is enrolled automatically (no link, no code)
create or replace function foundation_auto_enrol() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if exists(select 1 from foundation_group_schedule where group_id=new.group_id) then
    insert into foundation_enrolment(student_id,group_id,start_lesson)
    values(new.student_id,new.group_id,foundation_group_lesson(new.group_id,now()))
    on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists foundation_auto_enrol on group_members;
create trigger foundation_auto_enrol after insert on group_members for each row execute function foundation_auto_enrol();

-- the group a student studies the Foundation course in (the newest enrolment)
create or replace function foundation_my_group(p_student uuid default auth.uid())
returns uuid language sql stable security definer set search_path=public as $$
  select group_id from foundation_enrolment where student_id=p_student order by enrolled_at desc limit 1
$$;

-- "Teach": open today's lesson (the lesson taught in class) for every student of the group
create or replace function foundation_teach(p_group uuid)
returns int language plpgsql security definer set search_path=public as $$
declare l int; n int;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  l := foundation_group_lesson(p_group, now());
  insert into foundation_manual_open(student_id,lesson,opened_by)
  select student_id,l,auth.uid() from foundation_enrolment where group_id=p_group and start_lesson<=l
  on conflict do nothing;
  get diagnostics n = row_count;
  return l;
end $$;

-- ===== security: RLS =====
alter table foundation_days_off enable row level security;
alter table foundation_group_schedule enable row level security;
alter table foundation_enrolment enable row level security;
alter table foundation_progress enable row level security;
alter table foundation_extras enable row level security;
alter table foundation_extra_done enable row level security;
alter table foundation_manual_open enable row level security;

do $$ declare t text; begin
  foreach t in array array['foundation_days_off','foundation_group_schedule','foundation_enrolment','foundation_progress','foundation_extras','foundation_extra_done','foundation_manual_open'] loop
    execute format('drop policy if exists "%1$s teacher" on %1$s', t);
    execute format('create policy "%1$s teacher" on %1$s for all to authenticated using (is_teacher()) with check (is_teacher())', t);
  end loop;
end $$;
drop policy if exists "foundation_progress own" on foundation_progress;
create policy "foundation_progress own" on foundation_progress for select to authenticated using (student_id=auth.uid());
drop policy if exists "foundation_enrolment own" on foundation_enrolment;
create policy "foundation_enrolment own" on foundation_enrolment for select to authenticated using (student_id=auth.uid());
drop policy if exists "foundation_manual_open own" on foundation_manual_open;
create policy "foundation_manual_open own" on foundation_manual_open for select to authenticated using (student_id=auth.uid());
drop policy if exists "foundation_group_schedule members" on foundation_group_schedule;
create policy "foundation_group_schedule members" on foundation_group_schedule for select to authenticated
  using (group_id in (select group_id from foundation_enrolment where student_id=auth.uid()));
drop policy if exists "foundation_days_off read" on foundation_days_off;
create policy "foundation_days_off read" on foundation_days_off for select to authenticated using (true);

-- these helper functions are for the server functions and the teacher; students call only the fcourse_* functions of migration 153
alter view foundation_behind set (security_invoker = on);
-- Supabase gives every new function to anon and authenticated: take the internal ones away, then give back only the teacher screens
revoke all on function foundation_next_slot(uuid,timestamptz), foundation_group_lesson(uuid,timestamptz), foundation_is_catchup(uuid,uuid,int,timestamptz),
  foundation_is_finished(uuid,int), foundation_refresh_finished(uuid), foundation_gate_time(uuid,uuid,int), foundation_lesson_status(uuid,uuid,int,timestamptz),
  foundation_open_time(uuid,uuid,int), foundation_due(uuid,uuid,int), foundation_points_allowed(uuid,uuid,int,timestamptz),
  foundation_mark_late(timestamptz,uuid), foundation_extend_end(uuid,date), foundation_suggest_end(uuid), foundation_my_group(uuid),
  foundation_auto_enrol(), foundation_announce_day_off(uuid,date,date,text,uuid), foundation_cancel_day_off(uuid),
  foundation_setup_group(uuid,jsonb,date,int,date), foundation_teach(uuid), foundation_suggest_end_for(jsonb,date,int), foundation_calendar(uuid,date,int)
  from public, anon, authenticated;
grant execute on function foundation_announce_day_off(uuid,date,date,text,uuid), foundation_cancel_day_off(uuid),
  foundation_setup_group(uuid,jsonb,date,int,date), foundation_teach(uuid), foundation_suggest_end_for(jsonb,date,int),
  foundation_calendar(uuid,date,int) to authenticated;
-- check: select count(*) from information_schema.tables where table_name like 'foundation\\_%';   -- expect 7 (+ the view)
