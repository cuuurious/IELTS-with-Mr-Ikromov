-- migration_260_payments.sql (2 Jan 2027)
-- Monthly payments: reminders for students, ticks for the teacher, and (only if switched on) a pause.
-- Running this file changes NOTHING for students: both switches start OFF.
-- No SMS is sent from here. Safe to run more than once.
--
-- Rules (from the approved design):
--   regular student: banner from the 3rd, due on the 10th, pop-up from the 11th, pause at the group's 6th class of the month
--   new student (joined after the month's first class): 3 welcome lessons, due at their own 4th, pop-up from the 5th, pause at the 6th
-- Classes come from foundation_group_schedule and foundation_days_off, so a day off moves the dates by itself.
-- Added to the design:
--   an unpaid month stays unpaid after the month changes (otherwise the 1st would open the site again)
--   a student who joins with fewer than 4 classes left in the month starts paying from the next month
--   a month with fewer than 6 classes (the course ends) asks nobody for money by itself
--   the pause waits while a timed test is running

begin;

create table if not exists public.pay_settings (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  pausing boolean not null default false,
  fee integer not null default 690000 check (fee between 0 and 100000000),
  start_month date not null default date '2027-01-01' check (extract(day from start_month) = 1),
  updated_at timestamptz not null default now()
);
insert into public.pay_settings (id) values (1) on conflict (id) do nothing;

-- groups that never pay (test groups)
create table if not exists public.pay_groups_off (
  group_id uuid primary key references public.groups(id) on delete cascade
);

-- when a student joined (moving between groups does not make them "new" again), and who studies free
create table if not exists public.pay_students (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  joined_on date not null,
  left_on date,
  free boolean not null default false,
  free_reason text not null default ''
);

-- one row = this month is paid
create table if not exists public.pay_months (
  student_id uuid not null references public.profiles(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  amount integer not null,
  marked_by uuid references public.profiles(id) on delete set null,
  marked_at timestamptz not null default now(),
  primary key (student_id, month)
);
create index if not exists pay_months_marked_by_idx on public.pay_months (marked_by);

-- more lessons: the pause class becomes class number 6 + shift
create table if not exists public.pay_extra (
  student_id uuid not null references public.profiles(id) on delete cascade,
  month date not null,
  shift integer not null check (shift between 1 and 99),
  lessons integer not null,
  reason text not null,
  given_at timestamptz not null default now(),
  primary key (student_id, month)
);

-- a student pressed "I have already paid"
create table if not exists public.pay_claims (
  student_id uuid not null references public.profiles(id) on delete cascade,
  month date not null,
  claimed_at timestamptz not null default now(),
  primary key (student_id, month)
);

-- every change, with who and when
create table if not exists public.pay_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  by_id uuid references public.profiles(id) on delete set null,
  student_id uuid references public.profiles(id) on delete cascade,
  month date,
  action text not null,
  detail text not null default ''
);
create index if not exists pay_log_student_idx on public.pay_log (student_id, at desc);
create index if not exists pay_log_by_idx on public.pay_log (by_id);

-- Nobody reads or writes these tables directly, only through the functions below.
do $$ declare t text; begin
  foreach t in array array['pay_settings','pay_groups_off','pay_students','pay_months','pay_extra','pay_claims','pay_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

insert into public.pay_groups_off (group_id)
  select id from public.groups where name in ('test', 'Practice Group')
  on conflict do nothing;

insert into public.pay_students (student_id, joined_on)
  select m.student_id, min((m.created_at at time zone 'Asia/Tashkent')::date)
    from public.group_members m join public.profiles p on p.id = m.student_id
   group by m.student_id
  on conflict do nothing;

-- joining and leaving -----------------------------------------------------------
create or replace function public.pay_on_membership() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare d date := (now() at time zone 'Asia/Tashkent')::date;
begin
  begin
    if tg_op = 'INSERT' then
      insert into pay_students (student_id, joined_on) values (new.student_id, d)
      on conflict (student_id) do update
        set joined_on = case when pay_students.left_on < d - 14 then d else pay_students.joined_on end,
            left_on = null;
    elsif not exists (select 1 from group_members where student_id = old.student_id) then
      update pay_students set left_on = d where student_id = old.student_id;
    end if;
  exception when others then raise warning 'pay_on_membership: %', sqlerrm;   -- payments never block a group change
  end;
  return null;
end $fn$;
drop trigger if exists pay_on_membership on public.group_members;
create trigger pay_on_membership after insert or delete on public.group_members
  for each row execute function public.pay_on_membership();

-- the real class days of a group, in order ------------------------------------------
create or replace function public.pay_class_days(p_group uuid, p_from date, p_to date) returns date[]
language sql stable security definer set search_path = public as $fn$
  select coalesce(array_agg(d order by d), '{}'::date[]) from (
    select g::date as d
      from foundation_group_schedule s
      cross join lateral generate_series(greatest(p_from, s.course_start)::timestamp, least(p_to, s.course_end)::timestamp, interval '1 day') g
     where s.group_id = p_group
       and exists (select 1 from jsonb_array_elements(s.slots) sl where (sl->>'dow')::int = extract(isodow from g)::int)
       and not exists (select 1 from foundation_days_off o
                        where (o.group_id is null or o.group_id = p_group) and g::date between o.from_date and o.to_date)
  ) x
$fn$;

-- the dates of one month for one student; null = this month is not asked for ------------
-- p_days must hold every class from the start of the month to well after it.
create or replace function public.pay_plan(p_days date[], p_joined date, p_month date, p_shift integer default 0) returns jsonb
language plpgsql immutable set search_path = public as $fn$
declare nxt date := (p_month + interval '1 month')::date; inm date[]; seq date[];
begin
  if p_joined >= nxt then return null; end if;
  select coalesce(array_agg(x order by x), '{}') into inm from unnest(p_days) x where x >= p_month and x < nxt;
  if cardinality(inm) = 0 then return null; end if;
  if p_joined >= p_month and p_joined > inm[1] then
    select coalesce(array_agg(x order by x), '{}') into seq from unnest(p_days) x where x >= p_joined;
    if seq[4] is null or seq[4] >= nxt then return null; end if;
    return jsonb_build_object('month', p_month, 'new', true, 'first', seq[1], 'from', p_joined, 'due', seq[4],
      'popup', coalesce(seq[5], seq[4] + 1), 'pause', seq[6 + p_shift], 'seq', to_jsonb(seq[1:6]));
  end if;
  if cardinality(inm) < 6 then return null; end if;
  select array_agg(x order by x) into seq from unnest(p_days) x where x >= p_month;
  return jsonb_build_object('month', p_month, 'new', false, 'first', seq[1], 'from', p_month + 2, 'due', p_month + 9,
    'popup', p_month + 10, 'pause', greatest(seq[6 + p_shift], case when seq[6 + p_shift] is not null then p_month + 10 end), 'seq', to_jsonb(seq[1:6]));
end $fn$;

-- what an unpaid student sees on a day ------------------------------------------------
create or replace function public.pay_mode(p_plan jsonb, p_today date, p_pausing boolean) returns text
language sql immutable set search_path = public as $fn$
  select case
    when p_plan is null or p_today < (p_plan->>'from')::date then 'none'
    when p_pausing and p_today >= (p_plan->>'pause')::date then 'paused'
    when p_today >= (p_plan->>'popup')::date then 'popup'
    when p_today > (p_plan->>'due')::date then 'overdue'
    when p_today = (p_plan->>'due')::date then 'due'
    else 'banner' end
$fn$;

-- a timed test that is running now
create or replace function public.pay_in_test(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $fn$
  select exists (select 1 from mock_attempts where user_id = p_student and submitted_at is null and deadline_at > now())
      or exists (select 1 from homework_attempts where user_id = p_student and submitted_at is null and deadline_at > now())
      or exists (select 1 from writing_mock_attempts where student_id = p_student and submitted_at is null and deadline_at > now())
      or exists (select 1 from full_mock_attempts where student_id = p_student and completed_at is null and updated_at > now() - interval '3 hours')
$fn$;

-- one student today: the OLDEST unpaid month that is being asked for -----------------------
create or replace function public.pay_state(p_student uuid, p_today date) returns jsonb
language plpgsql stable security definer set search_path = public as $fn$
declare st pay_settings; g uuid; ps pay_students; days date[]; m date; pl jsonb; md text; wel boolean := false; cur date := date_trunc('month', p_today)::date;
begin
  select * into st from pay_settings where id = 1;
  if not coalesce(st.enabled, false) then return jsonb_build_object('mode', 'none'); end if;
  select * into ps from pay_students where student_id = p_student;
  select gm.group_id into g from group_members gm join foundation_group_schedule s on s.group_id = gm.group_id
   where gm.student_id = p_student and not exists (select 1 from pay_groups_off o where o.group_id = gm.group_id)
   order by gm.created_at desc limit 1;
  if g is null or ps.student_id is null then return jsonb_build_object('mode', 'none'); end if;
  days := pay_class_days(g, st.start_month, p_today + 100);

  -- the welcome card: their own first three lessons, paid or not
  pl := pay_plan(days, ps.joined_on, cur, 0);
  if pl is null and ps.joined_on >= cur then
    wel := ps.joined_on > coalesce((select min(x) from unnest(days) x where x >= cur), p_today);
  else
    wel := coalesce((pl->>'new')::boolean and p_today < (pl->>'due')::date, false);
  end if;

  if not ps.free then
    for m in select generate_series(greatest(st.start_month, cur - interval '12 months'), cur, interval '1 month')::date loop
      if exists (select 1 from pay_months where student_id = p_student and month = m) then continue; end if;
      pl := pay_plan(days, ps.joined_on, m, coalesce((select shift from pay_extra where student_id = p_student and month = m), 0));
      md := pay_mode(pl, p_today, st.pausing);
      if md = 'none' then continue; end if;
      if md = 'paused' and pay_in_test(p_student) then md := 'none'; end if;
      return jsonb_build_object('mode', md, 'welcome', wel, 'new', pl->'new', 'month', m, 'due', pl->'due',
        'pause', case when st.pausing then pl->'pause' end);
    end loop;
  end if;
  return jsonb_build_object('mode', 'none', 'welcome', wel);
end $fn$;

create or replace function public.pay_my_status() returns jsonb
language sql stable security definer set search_path = public as $fn$
  select case when exists (select 1 from profiles where id = auth.uid() and role = 'student' and status = 'approved')
    then pay_state(auth.uid(), (now() at time zone 'Asia/Tashkent')::date)
    else jsonb_build_object('mode', 'none') end
$fn$;

-- "I have already paid": look again, and tell the teacher the student says so
create or replace function public.pay_recheck() returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare s jsonb := pay_my_status();
begin
  if s->>'month' is not null then
    insert into pay_claims (student_id, month) values (auth.uid(), (s->>'month')::date)
    on conflict (student_id, month) do update set claimed_at = now();
  end if;
  return s;
end $fn$;

-- teacher -------------------------------------------------------------------------------------
create or replace function public.pay_overview(p_month date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $fn$
declare st pay_settings; t date := (now() at time zone 'Asia/Tashkent')::date; m date; lo date; r jsonb;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  select * into st from pay_settings where id = 1;
  m := date_trunc('month', coalesce(p_month, t))::date;
  m := greatest(m, st.start_month);
  lo := greatest(st.start_month, (date_trunc('month', t) - interval '12 months')::date);
  with g as materialized (
    select gr.id, gr.name, gr.created_at, s.slots, s.course_end, pay_class_days(gr.id, lo, greatest(t, m) + 100) as days,
           not exists (select 1 from pay_groups_off o where o.group_id = gr.id) as on_list
      from groups gr join foundation_group_schedule s on s.group_id = gr.id
  ),
  who as materialized (
    -- a student in two groups pays once: in the newest group
    select distinct on (gm.student_id) gm.student_id, g.id as group_id, g.days, p.full_name, p.username,
           ps.joined_on, ps.free, ps.free_reason
      from group_members gm join g on g.id = gm.group_id and g.on_list
      join profiles p on p.id = gm.student_id and p.role = 'student' and p.status = 'approved'
      join pay_students ps on ps.student_id = gm.student_id
     order by gm.student_id, gm.created_at desc
  ),
  plans as materialized (
    select w.student_id, w.free, mm::date as month, pm.student_id is not null as paid, pm.marked_at, ex.lessons, ex.reason,
           pay_plan(w.days, w.joined_on, mm::date, coalesce(ex.shift, 0)) as plan
      from who w cross join generate_series(lo::timestamp, greatest(date_trunc('month', t::timestamp), m::timestamp), interval '1 month') mm
      left join pay_months pm on pm.student_id = w.student_id and pm.month = mm::date
      left join pay_extra ex on ex.student_id = w.student_id and ex.month = mm::date
  ),
  rows as (
    select w.group_id, jsonb_build_object(
      'id', w.student_id, 'name', coalesce(nullif(w.full_name, ''), w.username), 'group_id', w.group_id, 'joined', w.joined_on,
      'free', w.free, 'free_reason', w.free_reason, 'paid', c.paid, 'marked_at', c.marked_at, 'plan', c.plan, 'lessons', c.lessons, 'reason', c.reason,
      'mode', pay_mode(c.plan, t, true),
      'claimed', (select pc.claimed_at from pay_claims pc where pc.student_id = w.student_id and pc.month = m and not c.paid),
      'older', case when w.free then '[]'::jsonb else (select coalesce(jsonb_agg(p.month order by p.month), '[]') from plans p
                where p.student_id = w.student_id and p.month < m and not p.paid and pay_mode(p.plan, t, true) <> 'none') end,
      'would_pause', not w.free and exists (select 1 from plans p
                where p.student_id = w.student_id and not p.paid and pay_mode(p.plan, t, true) = 'paused')
    ) as j
    from who w join plans c on c.student_id = w.student_id and c.month = m
  )
  select jsonb_build_object(
    'today', t, 'month', m, 'settings', to_jsonb(st),
    'groups', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'slots', g.slots, 'on', g.on_list, 'course_end', g.course_end,
        'days', (select coalesce(jsonb_agg(x order by x), '[]') from unnest(g.days) x where x >= m and x < m + interval '1 month')) order by g.created_at), '[]') from g),
    'students', (select coalesce(jsonb_agg(j order by j->>'name'), '[]') from rows),
    'days_off', (select coalesce(jsonb_agg(jsonb_build_object('group_id', o.group_id, 'from', o.from_date, 'to', o.to_date, 'reason', o.reason) order by o.from_date), '[]')
                   from foundation_days_off o where o.to_date >= m and o.from_date < m + interval '1 month')
  ) into r;
  return r;
end $fn$;

create or replace function public.pay_mark(p_students uuid[], p_month date, p_paid boolean) returns integer
language plpgsql security definer set search_path = public as $fn$
declare n integer;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  if p_month is null or extract(day from p_month) <> 1 then raise exception 'Choose a month.'; end if;
  if p_paid then
    with a as (
      insert into pay_months (student_id, month, amount, marked_by)
      select p.id, p_month, (select fee from pay_settings where id = 1), auth.uid() from profiles p where p.id = any(p_students) and p.role = 'student'
      on conflict do nothing returning student_id
    ) insert into pay_log (by_id, student_id, month, action) select auth.uid(), student_id, p_month, 'paid' from a;
  else
    with a as (delete from pay_months where student_id = any(p_students) and month = p_month returning student_id)
    insert into pay_log (by_id, student_id, month, action) select auth.uid(), student_id, p_month, 'not paid' from a;
  end if;
  get diagnostics n = row_count;
  return n;
end $fn$;

-- 1 to 3 more lessons. Counted from the pause lesson, or from the next class if the pause has already come.
create or replace function public.pay_give_lessons(p_student uuid, p_month date, p_lessons integer, p_reason text) returns date
language plpgsql security definer set search_path = public as $fn$
declare t date := (now() at time zone 'Asia/Tashkent')::date; g uuid; j date; days date[]; seq date[]; pl jsonb; pos integer; cur integer; np integer;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  if p_lessons is null or p_lessons not between 1 and 3 then raise exception 'Choose 1, 2 or 3 lessons.'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please write the reason.'; end if;
  select gm.group_id into g from group_members gm join foundation_group_schedule s on s.group_id = gm.group_id
   where gm.student_id = p_student and not exists (select 1 from pay_groups_off o where o.group_id = gm.group_id)
   order by gm.created_at desc limit 1;
  select joined_on into j from pay_students where student_id = p_student;
  cur := coalesce((select shift from pay_extra where student_id = p_student and month = p_month), 0);
  days := pay_class_days(g, p_month, greatest(t, p_month) + 130);
  pl := pay_plan(days, j, p_month, cur);
  if pl is null then raise exception 'This student is not asked to pay for this month.'; end if;
  if pl->>'pause' is null then raise exception 'The course ends before this student would be paused.'; end if;
  select array_agg(x order by x) into seq from unnest(days) x where x >= (pl->>'first')::date;
  pos := 6 + cur;
  if t >= (pl->>'pause')::date then
    select min(i) into np from generate_subscripts(seq, 1) i where seq[i] >= t;
    pos := coalesce(np, cardinality(seq) + 1);
  end if;
  insert into pay_extra (student_id, month, shift, lessons, reason) values (p_student, p_month, least(99, pos + p_lessons - 6), p_lessons, trim(p_reason))
  on conflict (student_id, month) do update set shift = excluded.shift, lessons = pay_extra.lessons + excluded.lessons, reason = excluded.reason, given_at = now();
  insert into pay_log (by_id, student_id, month, action, detail) values (auth.uid(), p_student, p_month, '+' || p_lessons || ' lessons', trim(p_reason));
  return seq[pos + p_lessons];
end $fn$;

create or replace function public.pay_set_free(p_student uuid, p_free boolean, p_reason text default '') returns void
language plpgsql security definer set search_path = public as $fn$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  if p_free and length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please write the reason.'; end if;
  update pay_students set free = p_free, free_reason = case when p_free then trim(p_reason) else '' end where student_id = p_student;
  insert into pay_log (by_id, student_id, action, detail) values (auth.uid(), p_student, case when p_free then 'studies free' else 'pays again' end, coalesce(trim(p_reason), ''));
end $fn$;

create or replace function public.pay_save_settings(p_enabled boolean default null, p_pausing boolean default null, p_fee integer default null) returns void
language plpgsql security definer set search_path = public as $fn$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  update pay_settings set enabled = coalesce(p_enabled, enabled), pausing = coalesce(p_pausing, pausing), fee = coalesce(p_fee, fee), updated_at = now() where id = 1;
  insert into pay_log (by_id, action, detail) values (auth.uid(), 'settings',
    concat_ws(', ', 'reminders ' || case p_enabled when true then 'on' when false then 'off' end,
                    'pausing ' || case p_pausing when true then 'on' when false then 'off' end, 'fee ' || p_fee));
end $fn$;

create or replace function public.pay_set_group(p_group uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $fn$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  if p_on then delete from pay_groups_off where group_id = p_group;
  else insert into pay_groups_off values (p_group) on conflict do nothing; end if;
  insert into pay_log (by_id, action, detail)
    select auth.uid(), 'group', name || case when p_on then ' pays' else ' does not pay' end from groups where id = p_group;
end $fn$;

create or replace function public.pay_history(p_student uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $fn$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
    select l.id, l.at, l.month, l.action, l.detail, s.full_name as student, b.full_name as by_name
      from pay_log l left join profiles s on s.id = l.student_id left join profiles b on b.id = l.by_id
     where p_student is null or l.student_id = p_student order by l.at desc, l.id desc limit 100) x);
end $fn$;

-- Supabase gives new functions to everyone: take all away, then give back only what the two screens call
do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('pay_on_membership','pay_class_days','pay_plan','pay_mode','pay_in_test','pay_state','pay_my_status',
              'pay_recheck','pay_overview','pay_mark','pay_give_lessons','pay_set_free','pay_save_settings','pay_set_group','pay_history') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.pay_my_status(), public.pay_recheck(), public.pay_overview(date), public.pay_mark(uuid[], date, boolean),
  public.pay_give_lessons(uuid, date, integer, text), public.pay_set_free(uuid, boolean, text), public.pay_save_settings(boolean, boolean, integer),
  public.pay_set_group(uuid, boolean), public.pay_history(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;

-- check: both switches must be false
select enabled, pausing, fee, start_month, (select count(*) from public.pay_students) as students from public.pay_settings;
