-- migration_156_foundation_manual_start.sql (20 Dec 2026): the TEACHER decides when a group's Foundation course starts.
-- Run in the Supabase SQL editor after migrations 152-155 (safe to run twice).
-- Before the teacher presses "Start the course", the group's students see "not started yet" and nothing is open (no lesson, no reminders, no Late).
-- "Pause" stops it again (progress is kept). Groups that were already set up before this migration count as started.
do $$ begin
  if not exists(select 1 from information_schema.columns where table_name='foundation_group_schedule' and column_name='started_at') then
    alter table foundation_group_schedule add column started_at timestamptz;
    update foundation_group_schedule set started_at = coalesce(created_at, now());
  end if;
end $$;

-- a student's group = the newest enrolment in a group whose course has been started
create or replace function foundation_my_group(p_student uuid default auth.uid())
returns uuid language sql stable security definer set search_path=public as $$
  select e.group_id from foundation_enrolment e
    join foundation_group_schedule s on s.group_id=e.group_id and s.started_at is not null
   where e.student_id=p_student order by e.enrolled_at desc limit 1
$$;

-- late marks only for started groups
create or replace function foundation_mark_late(p_now timestamptz default now(), p_student uuid default null)
returns int language plpgsql as $$
declare r record; n int:=0; due timestamptz;
begin
  for r in select e.student_id, e.group_id, e.start_lesson, g.lesson
           from foundation_enrolment e
           join foundation_group_schedule s on s.group_id=e.group_id and s.started_at is not null,
           generate_series(1,36) g(lesson)
           where g.lesson>=e.start_lesson and (p_student is null or e.student_id=p_student) loop
    due := foundation_due(r.student_id,r.group_id,r.lesson);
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

-- saving the schedule never starts the course; members are enrolled only when the course is started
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
  if exists(select 1 from foundation_group_schedule where group_id=p_group and started_at is not null) then
    insert into foundation_enrolment(student_id,group_id,start_lesson)
    select m.student_id,p_group,foundation_group_lesson(p_group,now()) from group_members m where m.group_id=p_group
    on conflict do nothing;
  end if;
  return e;
end $$;

-- a student added to a group is enrolled only if that group's course has been started (otherwise "Start the course" enrols everybody)
create or replace function foundation_auto_enrol() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if exists(select 1 from foundation_group_schedule where group_id=new.group_id and started_at is not null) then
    insert into foundation_enrolment(student_id,group_id,start_lesson)
    values(new.student_id,new.group_id,foundation_group_lesson(new.group_id,now()))
    on conflict do nothing;
  end if;
  return new;
end $$;

-- START: the teacher presses it when the group should begin. The first class is on p_start (default today) with lesson p_first.
create or replace function foundation_start_course(p_group uuid, p_start date default null, p_first int default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare s record; st date; fl int; e date;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  select * into s from foundation_group_schedule where group_id=p_group;
  if not found then raise exception 'Save the class days and times of this group first (Setup).'; end if;
  st := coalesce(p_start, (now() at time zone s.tz)::date);
  fl := coalesce(p_first, s.first_lesson);
  if fl < 1 or fl > 36 then raise exception 'The first lesson must be 1 to 36.'; end if;
  e := foundation_suggest_end_for(s.slots, st, fl);
  update foundation_group_schedule set course_start=st, first_lesson=fl, course_end=e, started_at=now() where group_id=p_group;
  insert into foundation_enrolment(student_id,group_id,start_lesson)
  select m.student_id,p_group,greatest(fl, foundation_group_lesson(p_group,now())) from group_members m where m.group_id=p_group
  on conflict do nothing;
  return jsonb_build_object('started',true,'course_start',st,'first_lesson',fl,'course_end',e,
                            'students',(select count(*) from foundation_enrolment where group_id=p_group));
end $$;

-- PAUSE: students see "not started"; progress, points and recordings are kept. Start again with a new date to continue.
create or replace function foundation_stop_course(p_group uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  update foundation_group_schedule set started_at=null where group_id=p_group;
end $$;

-- what the Setup screen shows
create or replace function foundation_course_state(p_group uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare s record;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  select * into s from foundation_group_schedule where group_id=p_group;
  if not found then return jsonb_build_object('saved',false,'started',false); end if;
  return jsonb_build_object('saved',true,'started',s.started_at is not null,'started_at',s.started_at,'slots',s.slots,
    'course_start',s.course_start,'first_lesson',s.first_lesson,'course_end',s.course_end,
    'lesson_now',case when s.started_at is not null then foundation_group_lesson(p_group,now()) end,
    'students',(select count(*) from foundation_enrolment where group_id=p_group));
end $$;

-- Teach only works for a started course
create or replace function foundation_teach(p_group uuid)
returns int language plpgsql security definer set search_path=public as $$
declare l int; n int;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  if not exists(select 1 from foundation_group_schedule where group_id=p_group and started_at is not null) then
    raise exception 'The course of this group has not started. Press "Start the course" in Setup first.'; end if;
  l := foundation_group_lesson(p_group, now());
  insert into foundation_manual_open(student_id,lesson,opened_by)
  select student_id,l,auth.uid() from foundation_enrolment where group_id=p_group and start_lesson<=l
  on conflict do nothing;
  get diagnostics n = row_count;
  return l;
end $$;

revoke all on function foundation_start_course(uuid,date,int), foundation_stop_course(uuid), foundation_course_state(uuid) from public, anon;
grant execute on function foundation_start_course(uuid,date,int), foundation_stop_course(uuid), foundation_course_state(uuid) to authenticated;
