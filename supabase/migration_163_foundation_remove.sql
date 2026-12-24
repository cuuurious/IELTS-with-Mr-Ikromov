-- migration 163 (2026-12-24): the teacher can remove a student from a group's Foundation course, and add them back.
--  * Removing deletes the student's enrolment in that group's course. Their marks, points and tries are kept
--    (they belong to the student, not to the enrolment), so adding them back shows everything again.
--  * foundation_removed remembers who was removed, so "Save" in Setup or "Start the course" does not put them back.
--  * Taking a student out of a group now also takes them out of that group's course (before, they stayed in it).

create table if not exists foundation_removed(
  student_id uuid not null references profiles(id) on delete cascade,
  group_id uuid not null references groups(id) on delete cascade,
  start_lesson int not null default 1,
  enrolled_at timestamptz,
  removed_at timestamptz not null default now(),
  removed_by uuid references profiles(id) on delete set null,
  primary key (student_id, group_id)
);
alter table foundation_removed enable row level security;
drop policy if exists foundation_removed_teacher on foundation_removed;
create policy foundation_removed_teacher on foundation_removed for select to authenticated using (is_teacher());

-- a removed student is never enrolled again by Setup, Start or the group trigger; only foundation_readd brings them back
create or replace function foundation_enrolment_skip_removed() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if exists(select 1 from foundation_removed where student_id=new.student_id and group_id=new.group_id) then
    return null;
  end if;
  return new;
end $$;
drop trigger if exists foundation_enrolment_skip_removed on foundation_enrolment;
create trigger foundation_enrolment_skip_removed before insert on foundation_enrolment
  for each row execute function foundation_enrolment_skip_removed();

create or replace function foundation_remove_student(p_student uuid, p_group uuid) returns void
language plpgsql security definer set search_path=public as $$
declare e record;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  select * into e from foundation_enrolment where student_id=p_student and group_id=p_group;
  if not found then raise exception 'This student is not in this group''s Foundation course.'; end if;
  insert into foundation_removed(student_id,group_id,start_lesson,enrolled_at,removed_by)
  values(p_student,p_group,e.start_lesson,e.enrolled_at,auth.uid())
  on conflict (student_id,group_id) do update set removed_at=now(), removed_by=auth.uid();
  delete from foundation_enrolment where student_id=p_student and group_id=p_group;
end $$;

create or replace function foundation_readd_student(p_student uuid, p_group uuid) returns void
language plpgsql security definer set search_path=public as $$
declare r record;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  delete from foundation_removed where student_id=p_student and group_id=p_group returning * into r;
  if r is null then raise exception 'This student was not removed from this course.'; end if;
  insert into foundation_enrolment(student_id,group_id,start_lesson,enrolled_at)
  values(p_student,p_group,r.start_lesson,coalesce(r.enrolled_at,now()))
  on conflict do nothing;
end $$;

-- the teacher's list of removed students (with names), for the "Removed from the course" box
create or replace function foundation_removed_list() returns table(student_id uuid, group_id uuid, name text, removed_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  return query select r.student_id, r.group_id, coalesce(p.full_name,p.username), r.removed_at
    from foundation_removed r join profiles p on p.id=r.student_id order by r.removed_at desc;
end $$;

-- leaving a group = leaving its course (and forgetting any "removed" note, so rejoining the group enrols them again)
create or replace function foundation_leave_group() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  delete from foundation_enrolment where student_id=old.student_id and group_id=old.group_id;
  delete from foundation_removed where student_id=old.student_id and group_id=old.group_id;
  return old;
end $$;
drop trigger if exists foundation_leave_group on group_members;
create trigger foundation_leave_group after delete on group_members
  for each row execute function foundation_leave_group();

revoke execute on function foundation_enrolment_skip_removed(), foundation_leave_group() from public, anon, authenticated;
revoke execute on function foundation_remove_student(uuid,uuid), foundation_readd_student(uuid,uuid), foundation_removed_list() from public, anon;
grant execute on function foundation_remove_student(uuid,uuid), foundation_readd_student(uuid,uuid), foundation_removed_list() to authenticated;
