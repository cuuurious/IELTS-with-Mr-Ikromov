-- 220 · FOUNDATION: a teacher can reopen a writing (2 Jan 2027)
-- Only the two timed Workbook writings: Task 1 (part 't1') and Task 2 (part 'write').
-- The student's text stays in the box and they get a new timer. Old tries, bands and points are never changed.
-- Safe to run twice. Needs 153, 157, 166 (all live).

create or replace function public.foundation_reopen_writing(p_student uuid, p_lesson int, p_part text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k text; w jsonb; passed boolean; r record;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  k := case p_part when 'write' then 'wr' when 't1' then 'w1' end;      -- the writing's place in the saved page
  if k is null then raise exception 'Only Writing Task 1 and Task 2 of the Workbook can be reopened.'; end if;
  if not fcourse_lesson_usable(p_student, p_lesson) then raise exception 'This lesson is not open for the student.'; end if;

  select state->k as w, p_part = any(parts) as passed into r
    from fcourse_progress where student_id=p_student and lesson=p_lesson and kind='workbook' for update;
  w := r.w; passed := coalesce(r.passed, false);
  if w is null or jsonb_typeof(w) <> 'object' or not (w ? 't0') then
    raise exception 'The student can already start this writing. There is nothing to reopen.';
  end if;

  if p_part = 'write' then
    if exists(select 1 from fcourse_essay_runs where student_id=p_student and lesson=p_lesson and submitted_at is null
                and started_at + (minutes||' minutes')::interval > now()) then
      raise exception 'The student''s timer is still running. Wait until it ends.';
    end if;
    -- an old timer that ended with nothing sent is closed, so an old open tab cannot send it later
    update fcourse_essay_runs set submitted_at=now() where student_id=p_student and lesson=p_lesson and submitted_at is null;
  elsif not (w ? 'over') and not (w ? 'res')
        and now() < to_timestamp((w->>'t0')::numeric / 1000) + interval '25 minutes' then
    raise exception 'The student''s timer is still running. Wait until it ends.';
  end if;

  -- only the timer and the shown result go; the text, the plan and the ticks stay. rev+1: a page that is open now cannot save over this.
  update fcourse_progress
     set state = jsonb_set(state, array[k], w - 't0' - 'over' - 'res' - 'fail'), rev = rev + 1, updated_at = now()
   where student_id=p_student and lesson=p_lesson and kind='workbook';

  -- who reopened it and when (used_at is set: it is not a waiting "retake")
  insert into fcourse_retake_unlocks(student_id,lesson,kind,part,unlocked_by,used_at)
  values (p_student,p_lesson,'workbook',p_part,auth.uid(),now());

  insert into notifications(user_id,type,title,body,link)
  values (p_student,'foundation_reopened','Your writing is open again',
          'Foundation Lesson '||p_lesson||', Writing '||case p_part when 't1' then 'Task 1' else 'Task 2' end
          ||': your teacher gave you new time. Open the Workbook and press Start.','/app');
  return jsonb_build_object('practice', passed);
end $$;
revoke all on function public.foundation_reopen_writing(uuid,int,text) from public, anon;
grant execute on function public.foundation_reopen_writing(uuid,int,text) to authenticated;

-- Same as before, one change: each time a teacher reopens the essay, the student gets one more try that day (the limit is 3).
create or replace function public.fcourse_essay_start(p_lesson int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); today date := (now() at time zone 'Asia/Tashkent')::date; r record; cnt int; extra int;
begin
  if me is null then raise exception 'sign in first'; end if;
  if not fcourse_lesson_usable(me, p_lesson) then raise exception 'This lesson is not open yet.'; end if;
  -- an unfinished run continues (a page reload does not start a new one)
  select * into r from fcourse_essay_runs where student_id=me and lesson=p_lesson and submitted_at is null
     and started_at + (minutes || ' minutes')::interval > now() order by started_at desc limit 1;
  if found then
    return jsonb_build_object('run', r.id, 'seconds_left', ceil(extract(epoch from (r.started_at + (r.minutes||' minutes')::interval - now())))::int);
  end if;
  select count(*) into cnt from fcourse_essay_runs where student_id=me and lesson=p_lesson and run_day=today;
  select count(*) into extra from fcourse_retake_unlocks where student_id=me and lesson=p_lesson and kind='workbook' and part='write'
     and (created_at at time zone 'Asia/Tashkent')::date = today;
  if cnt >= 3 + extra then raise exception 'You have used your 3 essays for this lesson today. Try again tomorrow.'; end if;
  insert into fcourse_essay_runs(student_id,lesson) values (me,p_lesson) returning * into r;
  return jsonb_build_object('run', r.id, 'seconds_left', r.minutes*60);
end $$;
