-- 162: SECURITY. Students could change their own role, status and admin flag, and join any group.
-- The policy "profiles_update_own" lets a signed-in user update their own row, and the table had no guard, so one line in
-- the browser console (update profiles set role = 'teacher') turned any student into a teacher: every student's data,
-- answer keys, marks and accounts. A pending sign-up could also approve itself (status = 'approved').
-- Tested on 2026-12-23 inside a transaction that was rolled back: the test student became a teacher. Nobody had used it
-- (the site has 1 teacher and 3 examiners, all real).
-- Now: only the teacher, or the server (edge functions with the service key, the SQL editor), can change role, status,
-- is_admin, id or created_at. A self-made row always starts as a pending student. Name, photo, bio, username, target band,
-- exam date and result, and contact email stay editable by the student, as the settings page needs.
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce(auth.role(), '') = 'service_role' then return new; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher') then return new; end if;
  if tg_op = 'INSERT' then
    new.role := 'student'; new.status := 'pending'; new.is_admin := false;
    return new;
  end if;
  if new.role is distinct from old.role or new.status is distinct from old.status
     or new.is_admin is distinct from old.is_admin or new.id is distinct from old.id
     or new.created_at is distinct from old.created_at then
    raise exception 'Only the teacher can change this.';
  end if;
  return new;
end $$;
revoke all on function public.profiles_guard() from public, anon, authenticated;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();

-- Second hole, same kind: a student could add themselves to any group ("gm_insert_self"), or move their own membership
-- to another group by changing group_id ("gm_update_self"), and then read that group's homework, chat and students.
-- The site never needs this: the teacher adds students (Students page, leaderboard), and sign-up uses the server.
-- Students keep "mute this group" (the only column they change) and can still leave a group.
drop policy if exists gm_insert_self on public.group_members;

create or replace function public.group_members_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce(auth.role(), '') = 'service_role' then return new; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher') then return new; end if;
  if new.group_id is distinct from old.group_id or new.student_id is distinct from old.student_id
     or new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'Only the teacher can change group membership.';
  end if;
  return new;
end $$;
revoke all on function public.group_members_guard() from public, anon, authenticated;

drop trigger if exists group_members_guard on public.group_members;
create trigger group_members_guard before update on public.group_members
  for each row execute function public.group_members_guard();
