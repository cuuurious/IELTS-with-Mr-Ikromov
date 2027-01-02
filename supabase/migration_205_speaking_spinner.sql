-- migration_205: the Speaking spinner remembers in the account (2 Jan 2027).
--   * spinner_seen: which questions a student (or a group, on the Class screen) has had, and which the student answered.
--   * spinner_mark(): the only way to write to it.
--   * Reward: 20 coins, once for each Speaking part, when the student has answered every topic of that part
--     (Part 1: one question a topic; Parts 2 and 3: three, or all of them when a topic has fewer).
-- Nothing old is changed. Safe to run twice.

set lock_timeout = '8s';

create table if not exists public.spinner_seen (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.profiles(id) on delete cascade,
  group_id uuid references public.groups(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  times integer not null default 1 check (times >= 0),
  seen_at timestamptz not null default now(),
  done_at timestamptz,
  constraint spinner_seen_one_owner check (num_nonnulls(student_id, group_id) = 1)
);
create unique index if not exists spinner_seen_student on public.spinner_seen (student_id, topic_id) where student_id is not null;
create unique index if not exists spinner_seen_group on public.spinner_seen (group_id, topic_id) where group_id is not null;
create index if not exists spinner_seen_topic on public.spinner_seen (topic_id);

alter table public.spinner_seen enable row level security;
revoke all on public.spinner_seen from anon, authenticated;
grant select on public.spinner_seen to authenticated;
drop policy if exists spinner_seen_read on public.spinner_seen;
create policy spinner_seen_read on public.spinner_seen
  for select to authenticated
  using (student_id = (select auth.uid()) or (select public.is_teacher()));

create or replace function public.spinner_mark(p_topic uuid, p_action text, p_group uuid default null)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  v_section text;
  v_part text;
begin
  if me is null then raise exception 'Please sign in again.'; end if;
  if p_group is not null and not public.is_teacher() then raise exception 'Only a teacher can spin for a group.'; end if;
  select section into v_section from public.topics where id = p_topic and is_active;
  if v_section is null then return 0; end if;

  if p_action = 'show' then
    if p_group is not null then
      insert into public.spinner_seen (group_id, topic_id) values (p_group, p_topic)
      on conflict (group_id, topic_id) where group_id is not null
      do update set times = spinner_seen.times + 1, seen_at = now();
    else
      insert into public.spinner_seen (student_id, topic_id) values (me, p_topic)
      on conflict (student_id, topic_id) where student_id is not null
      do update set times = spinner_seen.times + 1, seen_at = now();
    end if;

  elsif p_action = 'skip' then
    update public.spinner_seen set times = greatest(times - 1, 0)
     where topic_id = p_topic
       and ((p_group is not null and group_id = p_group) or (p_group is null and student_id = me));

  elsif p_action = 'done' and p_group is null then
    -- Only the question shown last, and only after it has been on the screen for a while.
    update public.spinner_seen s set done_at = coalesce(s.done_at, now())
     where s.student_id = me and s.topic_id = p_topic and s.times > 0
       and s.seen_at <= now() - interval '15 seconds'
       and not exists (select 1 from public.spinner_seen n where n.student_id = me and n.seen_at > s.seen_at);
    if not found then return 0; end if;

    v_part := case v_section when 'speaking_p1' then 'Part 1' when 'speaking_p2' then 'Part 2' when 'speaking_p3' then 'Part 3' end;
    if v_part is null or not exists (select 1 from public.profiles where id = me and role = 'student') then return 0; end if;
    if exists (
      select 1
        from public.topics t
        left join public.spinner_seen s on s.topic_id = t.id and s.student_id = me and s.done_at is not null
       where t.section = v_section and t.is_active
       group by t.category
      having count(s.topic_id) < least(case when v_section = 'speaking_p1' then 1 else 3 end, count(*))
    ) then return 0; end if;
    if public.coin_add(me, 20, 'Speaking spinner: every ' || v_part || ' topic', 'spinner_part', v_section) then return 20; end if;
  end if;
  return 0;
end;
$$;
revoke all on function public.spinner_mark(uuid, text, uuid) from public, anon;
grant execute on function public.spinner_mark(uuid, text, uuid) to authenticated;
