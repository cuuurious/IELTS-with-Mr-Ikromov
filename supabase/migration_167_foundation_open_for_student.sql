-- Teacher button "Open this lesson now" for ONE student of a Foundation group.
-- Same effect as the group "Teach" button, but for one student and any lesson (1..36).
-- It writes the same row foundation_open_time() already reads, so nothing else changes.
create or replace function public.foundation_open_for_student(p_student uuid, p_group uuid, p_lesson integer)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  if p_lesson is null or p_lesson < 1 or p_lesson > 36 then raise exception 'lesson must be 1 to 36'; end if;
  if not exists(select 1 from foundation_enrolment where student_id = p_student and group_id = p_group) then
    raise exception 'This student is not in this group''s Foundation course.';
  end if;
  insert into foundation_manual_open(student_id, lesson, opened_by)
  values (p_student, p_lesson, auth.uid())
  on conflict do nothing;
  return p_lesson;
end $$;
revoke all on function public.foundation_open_for_student(uuid, uuid, integer) from public, anon;
grant execute on function public.foundation_open_for_student(uuid, uuid, integer) to authenticated;
