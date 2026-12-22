-- 161: the teacher's "Show the work" window puts each student answer next to the correct one.
-- fcourse_keys has no SELECT grant for signed-in users (students must never read keys), so teachers read one part's keys
-- through this function. Students get "teachers only".
create or replace function public.fcourse_teacher_keys(p_lesson integer, p_kind text, p_part text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  return (select keys from fcourse_keys where lesson = p_lesson and kind = p_kind and part = p_part);
end $$;
revoke all on function public.fcourse_teacher_keys(integer, text, text) from public, anon;
grant execute on function public.fcourse_teacher_keys(integer, text, text) to authenticated;
