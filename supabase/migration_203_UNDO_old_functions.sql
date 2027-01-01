-- Undo for migration_203: the two functions exactly as they were before 1 Jan 2027. Run only if 203 causes a problem.

CREATE OR REPLACE FUNCTION public.fcourse_teacher_course(p_group uuid)
 RETURNS TABLE(student_id uuid, name text, boxes jsonb, points integer, labels jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  return query
  select e.student_id, coalesce(pr.full_name,pr.username),
         (select jsonb_agg(jsonb_build_object('lesson',l.position,'status',foundation_lesson_status(e.student_id,e.group_id,l.position),
                  'pct',fcourse_lesson_pct(e.student_id,l.position),'finished',foundation_is_finished(e.student_id,l.position),
                  'late',coalesce((select fp.late from foundation_progress fp where fp.student_id=e.student_id and fp.lesson=l.position),false)) order by l.position)
            from fcourse_lessons l),
         coalesce((select sum(p.points)::int from fcourse_points p where p.student_id=e.student_id),0),
         (select jsonb_agg(fcourse_month_card(e.student_id,e.group_id,m)->'label' order by m) from generate_series(1,3) m)
    from foundation_enrolment e join profiles pr on pr.id=e.student_id
   where e.group_id=p_group order by 2;
end $function$;

CREATE OR REPLACE FUNCTION public.pcourse_badges(p_student uuid, p_course uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
