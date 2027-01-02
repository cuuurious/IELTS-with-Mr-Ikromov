-- migration_206: the to-do list on the student Home page (2 Jan 2027).
--   * todo_items: tasks a student adds for themself. The teacher can read them.
--   * todo_group_tasks / todo_group_done: a task the teacher gives a whole group, and who ticked it.
--   * todo_week: two optional practice ideas for each student each week.
--   * todo_home(): builds the whole list. Course lessons and homework count as done only when they are really finished.
--   * Reward: 3 coins, once a day at most, when every "Must do" task is done and a lesson or homework was finished that day.
-- Nothing old is changed. Safe to run twice.
-- Undo: drop function todo_home(), todo_add(text,text), todo_tick(text,uuid,boolean), todo_delete(uuid),
--   todo_group_add(uuid,text,date), todo_group_delete(uuid), todo_group_overview(uuid), todo_today();
--   drop table todo_group_done, todo_group_tasks, todo_items, todo_week;

set lock_timeout = '8s';

create table if not exists public.todo_items (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  scope text not null default 'today' check (scope in ('today', 'week')),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists todo_items_student on public.todo_items (student_id, created_at);

create table if not exists public.todo_group_tasks (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  due_on date not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists todo_group_tasks_group on public.todo_group_tasks (group_id, due_on);

create table if not exists public.todo_group_done (
  task_id uuid not null references public.todo_group_tasks(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  done_at timestamptz not null default now(),
  primary key (task_id, student_id)
);
create index if not exists todo_group_done_student on public.todo_group_done (student_id);

create table if not exists public.todo_week (
  student_id uuid not null references public.profiles(id) on delete cascade,
  week date not null,
  slot smallint not null,
  kind text not null check (kind in ('weak', 'passage', 'vocabulary')),
  material_id uuid not null references public.materials(id) on delete cascade,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  primary key (student_id, week, slot)
);
create index if not exists todo_week_material on public.todo_week (material_id);

-- Reading and writing go through the functions below only.
alter table public.todo_items enable row level security;
alter table public.todo_group_tasks enable row level security;
alter table public.todo_group_done enable row level security;
alter table public.todo_week enable row level security;
revoke all on public.todo_items, public.todo_group_tasks, public.todo_group_done, public.todo_week from public, anon, authenticated;

create or replace function public.todo_today() returns date
language sql stable set search_path = public as $$ select (now() at time zone 'Asia/Tashkent')::date $$;

create or replace function public.todo_home()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  d date := public.todo_today();
  wk date := date_trunc('week', public.todo_today())::date;
  must jsonb := '[]';
  own jsonb;
  ideas jsonb;
  part jsonb;
  weak_type text;
  page uuid;
  v_kind text;
  real_done boolean;
  all_done boolean;
  is_new boolean := false;
  coins constant integer := 3;
begin
  if me is null then raise exception 'Please sign in again.'; end if;
  if not exists (select 1 from profiles where id = me and role = 'student') then raise exception 'This list is for students.'; end if;

  -- 1. IELTS Foundation: open lessons. Lessons from before the student joined are never "Must do".
  select coalesce(jsonb_agg(jsonb_build_object(
           'key', 'f' || p.lesson, 'kind', 'foundation', 'no', p.lesson,
           'left', 16 - (select count(*) from unnest(fcourse_required_parts('class')) q where q = any (p.class_parts))
                      - (select count(*) from unnest(fcourse_required_parts('workbook')) q where q = any (p.workbook_parts)),
           'due_at', p.due_at, 'done', p.finished,
           'missed', not p.finished and p.due_at is not null and p.due_at < now(),
           'done_today', p.finished and (fp.finished_at at time zone 'Asia/Tashkent')::date = d) order by p.lesson), '[]')
    into part
    from fcourse_my_path() p
    left join foundation_progress fp on fp.student_id = me and fp.lesson = p.lesson
   where p.state = 'open' and not p.catchup
     and (not p.finished or p.due_at > now() or (fp.finished_at at time zone 'Asia/Tashkent')::date = d);
  must := must || part;

  -- 2. Intensive: one lesson a working day. On a day off nothing is a must.
  with path as (select * from pcourse_my_path()),
  fin as (select * from path where (finished_at at time zone 'Asia/Tashkent')::date = d),
  cur as (
    select * from fin
    union all
    (select * from path where state = 'open' and today_is_working_day and not exists (select 1 from fin) order by step_no limit 1))
  select coalesce(jsonb_agg(jsonb_build_object(
           'key', 'i' || step_no, 'kind', 'intensive', 'no', step_no,
           'left', (select count(*) from unnest(required_parts) q where not q = any (parts)),
           'due_at', null, 'done', finished_at is not null, 'missed', false, 'done_today', finished_at is not null) order by step_no), '[]')
    into part from cur;
  must := must || part;

  -- 3. Homework of every group the student is in.
  select coalesce(jsonb_agg(jsonb_build_object(
           'key', 'h' || h.id, 'kind', 'homework', 'id', h.id, 'group_id', h.group_id, 'title', h.title,
           'due_at', h.due_date, 'done', coalesce(s.status = 'done', false),
           'missed', not coalesce(s.status = 'done', false) and h.due_date is not null and h.due_date < now(),
           'done_today', coalesce(s.status = 'done' and (s.submitted_at at time zone 'Asia/Tashkent')::date = d, false)) order by h.due_date nulls last, h.created_at), '[]')
    into part
    from homeworks h
    join (select group_id, min(created_at) joined from group_members where student_id = me group by group_id) g on g.group_id = h.group_id
    left join submissions s on s.homework_id = h.id and s.student_id = me
   where case when coalesce(s.status = 'done', false)
              then h.due_date > now() or (s.submitted_at at time zone 'Asia/Tashkent')::date = d
              else h.due_date is null or h.due_date >= now() or h.due_date >= g.joined end;
  must := must || part;

  -- 4. Tasks the teacher gave the group. The student ticks these.
  select coalesce(jsonb_agg(jsonb_build_object(
           'key', 'g' || t.id, 'kind', 'group', 'id', t.id, 'title', t.title,
           'due_on', t.due_on, 'due_at', ((t.due_on + 1)::timestamp at time zone 'Asia/Tashkent') - interval '1 second',
           'done', x.done_at is not null, 'missed', x.done_at is null and t.due_on < d, 'done_today', false) order by t.due_on, t.created_at), '[]')
    into part
    from todo_group_tasks t
    join (select group_id, min(created_at) joined from group_members where student_id = me group by group_id) g on g.group_id = t.group_id
    left join todo_group_done x on x.task_id = t.id and x.student_id = me
   where case when x.done_at is not null then t.due_on >= d or (x.done_at at time zone 'Asia/Tashkent')::date = d
              else t.due_on >= d or t.due_on >= (g.joined at time zone 'Asia/Tashkent')::date end;
  must := must || part;

  -- 5. The student's own tasks. Open ones stay; a ticked one leaves the next day (or the next week).
  select coalesce(jsonb_agg(jsonb_build_object('key', 'o' || id, 'kind', 'own', 'id', id, 'title', title, 'scope', scope, 'done', done_at is not null) order by scope, created_at), '[]')
    into own
    from todo_items
   where student_id = me
     and (done_at is null or (done_at at time zone 'Asia/Tashkent')::date >= case scope when 'today' then d else wk end);

  -- 6. Two optional ideas a week: a page on the weakest question type (or the next Reading passage) and a Vocabulary unit.
  if not exists (select 1 from todo_week where student_id = me and week = wk) then
    select w.qtype into weak_type
      from _weak_spot_rows(array[me]) w
     where exists (select 1 from practice_items i where i.question_type = w.qtype and i.box in ('reading', 'listening'))
     group by w.qtype
    having sum(w.total) >= 5 and 100.0 * sum(w.correct) / sum(w.total) < 70
     order by 1.0 * sum(w.correct) / sum(w.total), w.qtype limit 1;
    select i.id, case when i.question_type = weak_type then 'weak' else 'passage' end into page, v_kind
      from practice_items i
     where ((weak_type is not null and i.question_type = weak_type and i.box in ('reading', 'listening')) or (i.box = 'reading' and i.kind = 'passage'))
       and not (i.url = any (array[
         -- the pages hidden from the Practice Bank (REPEATED_PAGES in src/lib/pageBank.js)
         '/practice/listening/part-1/test-5.html', '/practice/listening/part-2/test-5.html', '/practice/listening/part-3/test-5.html', '/practice/listening/part-4/test-5.html', '/practice/listening/part-1/test-48.html', '/practice/listening/part-2/test-53.html', '/practice/listening/part-2/test-26.html', '/practice/listening/part-3/test-45.html', '/practice/listening/part-4/test-39.html', '/practice/listening/part-4/test-27.html', '/practice/listening/part-1/test-22.html', '/practice/listening/part-3/test-27.html', '/practice/listening/part-4/test-12.html', '/practice/listening/part-4/test-16.html']::text[]))
       and not exists (select 1 from book_practice b where b.user_id = me and b.material_id = i.id)
     order by (i.question_type is not distinct from weak_type and weak_type is not null) desc, i.position, i.title limit 1;
    if page is not null then
      insert into todo_week (student_id, week, slot, kind, material_id) values (me, wk, 1, v_kind, page) on conflict do nothing;
    end if;
    page := null;
    select i.id into page from practice_items i
     where i.box = 'vocabulary' and not exists (select 1 from book_practice b where b.user_id = me and b.material_id = i.id)
     order by (i.kind = 'ielts') desc, i.position limit 1;
    if page is not null then
      insert into todo_week (student_id, week, slot, kind, material_id) values (me, wk, 2, 'vocabulary', page) on conflict do nothing;
    end if;
  end if;
  update todo_week t set done_at = now()
   where t.student_id = me and t.week = wk and t.done_at is null
     and exists (select 1 from book_practice b where b.user_id = me and b.material_id = t.material_id and b.created_at >= t.created_at);
  select coalesce(jsonb_agg(jsonb_build_object('key', 'w' || t.slot, 'kind', t.kind, 'done', t.done_at is not null,
           'item', jsonb_build_object('id', i.id, 'url', i.url, 'title', i.title, 'question_type', i.question_type, 'collection', i.collection, 'position', i.position, 'box', i.box, 'kind', i.kind)) order by t.slot), '[]')
    into ideas
    from todo_week t join practice_items i on i.id = t.material_id
   where t.student_id = me and t.week = wk;

  -- 7. The reward. coin_add() gives it once for one day.
  select coalesce(bool_and((m ->> 'done')::boolean), false), coalesce(bool_or((m ->> 'done_today')::boolean), false)
    into all_done, real_done from jsonb_array_elements(must) m;
  if all_done and real_done then
    is_new := coin_add(me, coins, 'To-do list finished', 'todo', d::text);
  end if;

  return jsonb_build_object('today', d, 'must', must, 'own', own, 'week', ideas,
    'reward', jsonb_build_object('coins', coins, 'new', is_new,
      'got', exists (select 1 from coin_ledger where user_id = me and ref_type = 'todo' and ref_key = d::text)));
end $$;

create or replace function public.todo_add(p_title text, p_scope text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g')); new_id uuid;
begin
  if me is null then raise exception 'Please sign in again.'; end if;
  if not exists (select 1 from profiles where id = me and role = 'student') then raise exception 'This list is for students.'; end if;
  if t = '' then raise exception 'Write the task first.'; end if;
  if char_length(t) > 80 then raise exception 'Please make the task shorter: 80 letters at most.'; end if;
  if p_scope is null or p_scope not in ('today', 'week') then raise exception 'Choose today or this week.'; end if;
  perform pg_advisory_xact_lock(hashtext('todo:' || me::text));
  if (select count(*) from todo_items where student_id = me and done_at is null) >= 20 then
    raise exception 'You have 20 open tasks. Finish or delete one first.';
  end if;
  insert into todo_items (student_id, title, scope) values (me, t, p_scope) returning id into new_id;
  return new_id;
end $$;

-- p_kind: 'own' (the student's task) or 'group' (a task from the teacher). Course work can't be ticked by hand.
create or replace function public.todo_tick(p_kind text, p_id uuid, p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Please sign in again.'; end if;
  if p_kind = 'own' then
    update todo_items set done_at = case when p_on then coalesce(done_at, now()) end where id = p_id and student_id = me;
    if not found then raise exception 'This task is not in your list any more.'; end if;
  elsif p_kind = 'group' then
    if not exists (select 1 from todo_group_tasks t join group_members m on m.group_id = t.group_id and m.student_id = me where t.id = p_id) then
      raise exception 'This task is not in your list any more.';
    end if;
    if p_on then insert into todo_group_done (task_id, student_id) values (p_id, me) on conflict do nothing;
    else delete from todo_group_done where task_id = p_id and student_id = me; end if;
  else
    raise exception 'This task ticks itself when the work is finished.';
  end if;
end $$;

create or replace function public.todo_delete(p_id uuid)
returns void
language sql security definer set search_path = public as $$ delete from todo_items where id = p_id and student_id = auth.uid() $$;

create or replace function public.todo_group_add(p_group uuid, p_title text, p_due date)
returns uuid
language plpgsql security definer set search_path = public as $$
declare t text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g')); new_id uuid;
begin
  if not is_teacher() then raise exception 'Only a teacher can add a task for a group.'; end if;
  if t = '' then raise exception 'Write the task first.'; end if;
  if char_length(t) > 80 then raise exception 'Please make the task shorter: 80 letters at most.'; end if;
  if p_due is null or p_due < todo_today() then raise exception 'Choose today or a later day.'; end if;
  insert into todo_group_tasks (group_id, title, due_on, created_by) values (p_group, t, p_due, auth.uid()) returning id into new_id;
  return new_id;
end $$;

create or replace function public.todo_group_delete(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'Only a teacher can delete a group task.'; end if;
  delete from todo_group_tasks where id = p_id;
end $$;

-- The teacher's page: the group's tasks with who finished them, and the tasks students added in the last 30 days.
create or replace function public.todo_group_overview(p_group uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'Teachers only.'; end if;
  return jsonb_build_object(
    'today', todo_today(),
    'students', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name,
        'own', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'scope', i.scope, 'done', i.done_at is not null) order by i.done_at is not null, i.created_at desc)
                           from todo_items i where i.student_id = p.id and (i.done_at is null or i.done_at > now() - interval '30 days')), '[]')) order by p.full_name)
      from profiles p where p.role = 'student' and exists (select 1 from group_members m where m.group_id = p_group and m.student_id = p.id)), '[]'),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'due_on', t.due_on,
        'done', coalesce((select jsonb_agg(x.student_id) from todo_group_done x where x.task_id = t.id), '[]')) order by t.due_on desc, t.created_at desc)
      from todo_group_tasks t where t.group_id = p_group and t.due_on > todo_today() - 60), '[]'));
end $$;

do $$
declare f text;
begin
  foreach f in array array['todo_today()', 'todo_home()', 'todo_add(text,text)', 'todo_tick(text,uuid,boolean)', 'todo_delete(uuid)',
                           'todo_group_add(uuid,text,date)', 'todo_group_delete(uuid)', 'todo_group_overview(uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
