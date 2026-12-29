-- migration 172 (29 Dec 2026): Foundation teacher pages, group boxes (Command 1 of the 29 Dec command list).
-- 1. foundation_groups_overview(): one row per group that has a schedule, for the group boxes.
-- 2. fcourse_teacher_day(): one extra last column "finished" for the This lesson tiles.
-- Teacher only. Read-only functions. Safe to run twice.

create or replace function public.foundation_groups_overview()
returns table (group_id uuid, name text, started boolean, slots jsonb, course_end date, lesson_now int,
               students int, behind int, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  return query
  select s.group_id, g.name, s.started_at is not null, s.slots, s.course_end,
         case when s.started_at is not null then foundation_group_lesson(s.group_id, now()) end,
         (select count(*)::int from foundation_enrolment e where e.group_id = s.group_id),
         -- behind = students with at least one OPEN lesson (from their join lesson on; bonus lessons before it
         -- are 'catchup' and never count) that is not finished and whose due time has passed
         case when s.started_at is null then 0 else
         (select count(*)::int from foundation_enrolment e
           where e.group_id = s.group_id
             and exists (select 1 from generate_series(e.start_lesson, least(36, foundation_group_lesson(s.group_id, now()) + 1)) l
                          where foundation_lesson_status(e.student_id, e.group_id, l) = 'open'
                            and not foundation_is_finished(e.student_id, l)
                            and foundation_due(e.student_id, e.group_id, l) < now())) end,
         g.created_at
    from foundation_group_schedule s join groups g on g.id = s.group_id
   order by g.created_at;
end $$;
revoke all on function public.foundation_groups_overview() from public, anon;
grant execute on function public.foundation_groups_overview() to authenticated;

-- fcourse_teacher_day with "finished" (the return type changes, so drop it first)
drop function if exists public.fcourse_teacher_day(uuid, integer);
create function public.fcourse_teacher_day(p_group uuid, p_lesson integer)
returns table (student_id uuid, name text, cells jsonb, lesson_pct numeric, status text, late boolean, finished boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  return query
  select e.student_id, coalesce(pr.full_name, pr.username),
         (select coalesce(jsonb_object_agg(b.kind||'.'||b.part, jsonb_build_object('pct',b.best_pct,'band',b.best_band,'passed',b.passed,'attempts',b.attempts)),'{}'::jsonb)
            from fcourse_best b where b.student_id = e.student_id and b.lesson = p_lesson),
         fcourse_lesson_pct(e.student_id, p_lesson),
         foundation_lesson_status(e.student_id, e.group_id, p_lesson),
         coalesce((select fp.late from foundation_progress fp where fp.student_id = e.student_id and fp.lesson = p_lesson), false),
         foundation_is_finished(e.student_id, p_lesson)
    from foundation_enrolment e join profiles pr on pr.id = e.student_id
   where e.group_id = p_group order by 2;
end $$;
revoke all on function public.fcourse_teacher_day(uuid, integer) from public, anon;
grant execute on function public.fcourse_teacher_day(uuid, integer) to authenticated;

-- Check (read-only):  select * from foundation_groups_overview();
