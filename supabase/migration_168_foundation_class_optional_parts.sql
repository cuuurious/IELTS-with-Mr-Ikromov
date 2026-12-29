-- migration 168: on the CLASS page, Script writing and Translation become OPTIONAL extra practice.
-- They still give points when done, but they are no longer needed to finish a lesson and no longer count in the lesson percentage.
-- The WORKBOOK is unchanged (all 9 parts required). Safe to run twice.

-- 1. the parts a lesson needs to be finished (fcourse_parts() stays the list of ALL allowed parts, used to accept a submission)
create or replace function fcourse_required_parts(p_kind text) returns text[] language sql immutable as $$
  select case p_kind
    when 'class' then array['listen','read','lb_listen','lb_read','art','write','speak']
    else array['listen','read','lb_listen','lb_read','translation','script','lab','write','speak'] end $$;

-- 2. finishing a lesson uses the required parts
create or replace function fcourse_recompute_done(p_student uuid, p_lesson int) returns void
language plpgsql security definer set search_path=public as $$
declare c boolean; w boolean; cp text[]; wp text[];
begin
  select parts into cp from fcourse_progress where student_id=p_student and lesson=p_lesson and kind='class';
  select parts into wp from fcourse_progress where student_id=p_student and lesson=p_lesson and kind='workbook';
  c := coalesce(cp @> fcourse_required_parts('class'), false);
  w := coalesce(wp @> fcourse_required_parts('workbook'), false);
  insert into foundation_progress(student_id, lesson, class_done_at, workbook_done_at)
  values (p_student, p_lesson, case when c then now() end, case when w then now() end)
  on conflict (student_id, lesson) do update set
    class_done_at = case when c then coalesce(foundation_progress.class_done_at, now()) else foundation_progress.class_done_at end,
    workbook_done_at = case when w then coalesce(foundation_progress.workbook_done_at, now()) else foundation_progress.workbook_done_at end;
  perform foundation_refresh_finished(p_student);
end $$;
revoke all on function fcourse_required_parts(text) from public, anon, authenticated;

-- 3. the lesson percentage: class = 5 percentage parts (no translation, no script); workbook unchanged
create or replace function fcourse_lesson_pct(p_student uuid, p_lesson int) returns numeric
language sql stable security definer set search_path=public as $$
  select round(avg(coalesce(b.best_pct,0)), 0) from (
    select k.kind, k.part from (values ('class','listen'),('class','read'),('class','lb_listen'),('class','lb_read'),('class','write'),
                                       ('workbook','listen'),('workbook','read'),('workbook','lb_listen'),('workbook','lb_read'),('workbook','translation'),('workbook','script'),('workbook','lab')) k(kind,part)
  ) q left join fcourse_best b on b.student_id=p_student and b.lesson=p_lesson and b.kind=q.kind and b.part=q.part
$$;

-- 4. one-off: lessons whose class page was already complete except the two optional parts are now finished
select fcourse_recompute_done(student_id, lesson) from (select distinct student_id, lesson from fcourse_progress where kind='class') x;
