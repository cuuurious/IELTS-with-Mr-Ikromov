-- migration_203_faster_board_and_teacher_course.sql  (2027-01-01)
-- Jasur: "yes make them faster". Same results, less work. Nothing a student or teacher sees changes.
--
-- 1. pcourse_badges (used by the Intensive leaderboard for every student on it, about 0.5 s per load):
--    the streak runs were worked out twice per student, and the writing7 / speaking7 badges asked for a band
--    one lesson at a time for all 20 lessons. Now the runs are worked out once and the bands of all lessons in one pass
--    (same rules as pcourse_part_band). Checked on the live data: identical badges for all 97 students, 470 ms to 110 ms.
-- 2. fcourse_teacher_course (the teacher's Foundation group page, about 1 s per load): each month label called
--    fcourse_month_card, which also ranked the whole group by points (the label never used that) and worked out
--    every lesson's status a second time. Now every lesson's status is worked out once per student and the month
--    labels are built from those same rows, with exactly the rules of fcourse_month_card. Checked on the live data:
--    identical rows for all 7 groups (179 students), 4.0 s to 2.2 s for all groups together.

create or replace function public.pcourse_badges(p_student uuid, p_course uuid)
 returns text[]
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  -- wb / sb: the bands of pcourse_part_band('writing' / 'speaking'), worked out for all lessons in one pass
  with best as (select max(run) r from public.pcourse_runs(p_student)),
  wb as (select r.step_id, case when count(*) = 2 then public.pcourse_half(sum(r.band * case when r.part = 'writing2' then 2 else 1 end) / 3) end band
           from public.pcourse_results r join public.pcourse_steps s on s.id = r.step_id and s.course_id = p_course
          where r.student_id = p_student and r.attempt_no = 1 and r.part in ('writing1','writing2') and r.band is not null group by r.step_id),
  sb as (select r.step_id, case when count(*) > 0 and count(*) >= max(s.speaking_count) then public.pcourse_half(avg(r.band)) end band
           from public.pcourse_results r join public.pcourse_steps s on s.id = r.step_id and s.course_id = p_course
          where r.student_id = p_student and r.attempt_no = 1 and r.part like 'speaking%' and r.band is not null group by r.step_id)
  select array_remove(array[
    case when exists (select 1 from public.pcourse_progress where student_id = p_student and finished_at is not null) then 'first_step' end,
    case when (select r from best) >= 3 then 'streak3' end,
    case when (select r from best) >= 7 then 'streak7' end,
    case when exists (select 1 from public.pcourse_results where student_id = p_student and attempt_no = 1 and score = max_score and max_score > 0) then 'perfect' end,
    case when exists (select 1 from wb where band >= 7) then 'writing7' end,
    case when exists (select 1 from sb where band >= 7) then 'speaking7' end,
    case when not exists (select 1 from public.pcourse_steps s where s.course_id = p_course
                and not exists (select 1 from public.pcourse_progress p where p.student_id = p_student and p.step_id = s.id and p.finished_at is not null)) then 'finished' end
  ], null)
$function$;

create or replace function public.fcourse_teacher_course(p_group uuid)
 returns table(student_id uuid, name text, boxes jsonb, points integer, labels jsonb)
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  return query
  with cells as (
    select e.student_id sid, e.group_id gid, l.position lesson, l.month,
           foundation_lesson_status(e.student_id, e.group_id, l.position) st,
           fcourse_lesson_pct(e.student_id, l.position) pct,
           foundation_is_finished(e.student_id, l.position) fin,
           coalesce((select fp.late from foundation_progress fp where fp.student_id = e.student_id and fp.lesson = l.position), false) late
      from foundation_enrolment e cross join fcourse_lessons l
     where e.group_id = p_group
  ), counted as (
    -- the rules of fcourse_month_card: locked lessons and unfinished catch-up lessons do not count
    select c.*, case when c.fin then null else foundation_due(c.sid, c.gid, c.lesson) end due
      from cells c
     where c.st <> 'locked' and not (c.st = 'catchup' and not c.fin)
  ), months as (
    select s.sid, m.m,
           count(k.lesson) filter (where k.fin) passed,
           count(k.lesson) filter (where not k.fin and k.due is not null and now() > k.due) notpassed,
           count(k.lesson) filter (where not k.fin and not (k.due is not null and now() > k.due)) inprog,
           coalesce(bool_or(k.late), false) anylate,
           coalesce(sum(coalesce(k.pct, 0)) filter (where k.fin), 0) sumpct
      from (select distinct c.sid from cells c) s
      cross join generate_series(1, 3) m(m)
      left join counted k on k.sid = s.sid and k.month = m.m
     group by s.sid, m.m
  ), lbls as (
    select mo.sid, mo.m,
           case
             when mo.passed + mo.notpassed = 0 and mo.inprog = 0 then null
             when mo.notpassed >= 3 then 'behind'
             when mo.notpassed >= 1 or mo.anylate then 'needs_attention'
             when mo.passed > 0 and mo.sumpct / mo.passed >= 80 then 'on_track'
             when mo.passed > 0 then 'good'
             else 'started' end lbl
      from months mo
  )
  select e.student_id, coalesce(pr.full_name, pr.username),
         (select jsonb_agg(jsonb_build_object('lesson', c.lesson, 'status', c.st, 'pct', c.pct, 'finished', c.fin, 'late', c.late) order by c.lesson)
            from cells c where c.sid = e.student_id),
         coalesce((select sum(p.points)::int from fcourse_points p where p.student_id = e.student_id), 0),
         (select jsonb_agg(to_jsonb(lb.lbl) order by lb.m) from lbls lb where lb.sid = e.student_id)
    from foundation_enrolment e join profiles pr on pr.id = e.student_id
   where e.group_id = p_group order by 2;
end $function$;
