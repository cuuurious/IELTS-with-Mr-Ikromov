-- migration 173 (29 Dec 2026): Foundation student lesson map (Commands 8 and 8b of the 29 Dec command list).
-- The student's buddy (Luna the bunny or Rex the wolf), chosen once, and the last lesson the map showed
-- (so the buddy can jump once after a lesson was finished elsewhere).
-- Students read and write only their own row through the functions below; teachers read and change every row.
-- Safe to run twice.

create table if not exists public.foundation_student_pref (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  buddy text check (buddy in ('luna', 'rex')),
  last_seen_lesson int check (last_seen_lesson between 1 and 36),
  updated_at timestamptz not null default now()
);
alter table public.foundation_student_pref enable row level security;
drop policy if exists fsp_own_read on public.foundation_student_pref;
create policy fsp_own_read on public.foundation_student_pref for select to authenticated
  using (student_id = auth.uid() or is_teacher());
-- no insert/update/delete policies: every write goes through the security definer functions below
revoke all on public.foundation_student_pref from anon;
grant select on public.foundation_student_pref to authenticated;

-- The signed-in student's map settings: buddy, last seen lesson, and the lesson they joined at (for Bonus lessons)
create or replace function public.foundation_my_pref()
returns table (buddy text, last_seen_lesson int, start_lesson int)
language sql stable security definer set search_path = public as $$
  select p.buddy, p.last_seen_lesson,
         (select e.start_lesson from foundation_enrolment e where e.student_id = auth.uid() and e.group_id = foundation_my_group(auth.uid()))
    from (select auth.uid() as id) me
    left join foundation_student_pref p on p.student_id = me.id
   where auth.uid() is not null
$$;

-- Choose the buddy. A student may choose only once; a teacher may change any student's buddy (p_student).
create or replace function public.foundation_set_buddy(p_buddy text, p_student uuid default null)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); target uuid := coalesce(p_student, auth.uid()); cur text;
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_buddy not in ('luna', 'rex') then raise exception 'choose luna or rex'; end if;
  if target <> me and not is_teacher() then raise exception 'teachers only'; end if;
  select buddy into cur from foundation_student_pref where student_id = target;
  if cur is not null and not is_teacher() then raise exception 'your buddy is already chosen; ask your teacher to change it'; end if;
  insert into foundation_student_pref (student_id, buddy) values (target, p_buddy)
    on conflict (student_id) do update set buddy = excluded.buddy, updated_at = now();
  return p_buddy;
end $$;

-- Remember the lesson the map showed last (only ever forwards, own row only)
create or replace function public.foundation_set_last_seen(p_lesson int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if p_lesson is null or p_lesson < 1 or p_lesson > 36 then return; end if;
  insert into foundation_student_pref (student_id, last_seen_lesson) values (auth.uid(), p_lesson)
    on conflict (student_id) do update set last_seen_lesson = greatest(coalesce(foundation_student_pref.last_seen_lesson, 0), excluded.last_seen_lesson), updated_at = now();
end $$;

revoke all on function public.foundation_my_pref() from public, anon;
revoke all on function public.foundation_set_buddy(text, uuid) from public, anon;
revoke all on function public.foundation_set_last_seen(int) from public, anon;
grant execute on function public.foundation_my_pref() to authenticated;
grant execute on function public.foundation_set_buddy(text, uuid) to authenticated;
grant execute on function public.foundation_set_last_seen(int) to authenticated;

-- Check (read-only): select * from foundation_my_pref();
