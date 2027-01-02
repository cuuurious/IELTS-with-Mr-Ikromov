-- migration_206b: a student's own tasks come from the Practice Bank (asked by Jasur, 2 Jan 2027). Run after migration_206.
--   * todo_item_pages: the 1 to 5 Practice Bank pages of one task.
--   * todo_items.due_at: the day and time the student chose as the deadline. A late task turns red and stays until it is done or deleted.
--   * A page counts when its result is saved after the task was added. The task ticks itself when all its pages are done:
--       Reading, Listening, Grammar, Vocabulary, lessons, shadowing: a saved score.
--       Writing Task 1 / Task 2: the essay is handed in (50 words or more) or marked by the AI.
--       Speaking: the AI has marked it (every part, for a full test).
--   * todo_add_pages(), todo_used_writing(): new. todo_home(), todo_tick(), todo_group_overview(): replaced, same answers plus the pages.
--   * practice_my_results(): a Speaking page marked by the AI now shows as done in the Practice Bank. Before, its address never matched.
-- Nothing else is changed. Safe to run twice.
-- Undo: run migration_206 and the practice_my_results() part of migration_175 again, then drop function todo_add_pages(uuid[],timestamptz), todo_used_writing(), _todo_refresh(uuid[]),
--   _todo_pages(uuid), _todo_page_done(uuid,uuid,timestamptz); drop table todo_item_pages; alter table todo_items drop column bank, drop column due_at;

set lock_timeout = '8s';

alter table public.todo_items add column if not exists bank boolean not null default false;
alter table public.todo_items add column if not exists due_at timestamptz;

create table if not exists public.todo_item_pages (
  item_id uuid not null references public.todo_items(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  position smallint not null,
  done_at timestamptz,
  primary key (item_id, material_id)
);
create index if not exists todo_item_pages_material on public.todo_item_pages (material_id);
alter table public.todo_item_pages enable row level security;
revoke all on public.todo_item_pages from public, anon, authenticated;

-- When the student finished this page after p_since, or null.
create or replace function public._todo_page_done(p_student uuid, p_material uuid, p_since timestamptz)
returns timestamptz
language sql stable security definer set search_path = public as $$
  with i as (
    select box, kind, collection,
           -- the address the Writing screen saves: 'practice/writing/task2/T01_x'
           regexp_replace(regexp_replace(ltrim(url, '/'), '[?#].*$', ''), '\.html$', '') as src
      from practice_items where id = p_material
  )
  select min(at) from (
    select b.created_at at from book_practice b
     where b.user_id = p_student and b.material_id = p_material and b.created_at >= p_since and b.max_score > 0
    union all
    select s.seen_at from practice_sample_seen s join i on s.source = i.src and i.kind ~ '^t[12]:'
     where s.student_id = p_student and s.seen_at >= p_since and s.words >= 50
    union all
    select coalesce(c.done_at, c.created_at) from practice_ai_checks c join i on c.source = i.src and i.kind ~ '^t[12]:'
     where c.student_id = p_student and c.status = 'done' and c.created_at >= p_since
    union all
    -- Speaking is marked part by part: 'practice/speaking/<id>#part2'
    select max(x.at) from (
      select c.part, min(coalesce(c.done_at, c.created_at)) at from practice_ai_checks c join i on i.box = 'speaking'
       where c.student_id = p_student and c.kind = 'speaking' and c.status = 'done' and c.created_at >= p_since
         and split_part(c.source, '#', 1) = 'practice/speaking/' || p_material::text
       group by c.part) x
    having count(*) >= (select case when kind <> 'full' then 1 when collection like 'Speaking Tests%' then 3 else 2 end from i)
  ) r
$$;

-- Ticks the finished pages and tasks of these students.
create or replace function public._todo_refresh(p_students uuid[])
returns void
language plpgsql security definer set search_path = public as $$
begin
  update todo_item_pages p set done_at = x.at
    from (select q.item_id, q.material_id, _todo_page_done(i.student_id, q.material_id, i.created_at) at
            from todo_item_pages q join todo_items i on i.id = q.item_id
           where i.student_id = any (p_students) and i.done_at is null and q.done_at is null) x
   where p.item_id = x.item_id and p.material_id = x.material_id and x.at is not null;
  update todo_items i set done_at = x.at
    from (select p.item_id, max(p.done_at) at from todo_item_pages p join todo_items t on t.id = p.item_id
           where t.student_id = any (p_students) and t.done_at is null
           group by p.item_id having bool_and(p.done_at is not null)) x
   where i.id = x.item_id;
end $$;

create or replace function public._todo_pages(p_item uuid)
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('done', p.done_at is not null,
           'item', jsonb_build_object('id', i.id, 'url', i.url, 'title', i.title, 'question_type', i.question_type, 'collection', i.collection, 'position', i.position, 'box', i.box, 'kind', i.kind)) order by p.position), '[]')
    from todo_item_pages p join practice_items i on i.id = p.material_id where p.item_id = p_item
$$;

-- Writing questions this student already handed in. The essay is locked after that, so they can't be a new task.
create or replace function public.todo_used_writing()
returns setof uuid
language sql stable security definer set search_path = public as $$
  select i.id from practice_items i
   where i.kind ~ '^t[12]:'
     and regexp_replace(regexp_replace(ltrim(i.url, '/'), '[?#].*$', ''), '\.html$', '') in (
       select source from practice_sample_seen where student_id = auth.uid()
       union select source from practice_ai_checks where student_id = auth.uid() and status = 'done')
$$;

create or replace function public.todo_add_pages(p_pages uuid[], p_due timestamptz)
returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); new_id uuid; n int := coalesce(cardinality(p_pages), 0);
begin
  if me is null then raise exception 'Please sign in again.'; end if;
  if not exists (select 1 from profiles where id = me and role = 'student') then raise exception 'This list is for students.'; end if;
  if n = 0 then raise exception 'Choose something from the Practice Bank first.'; end if;
  if n > 5 then raise exception 'One task can have 5 pages at most.'; end if;
  if p_due is null or p_due <= now() then raise exception 'Choose a day and time that is still ahead.'; end if;
  if p_due > now() + interval '90 days' then raise exception 'Choose a day in the next 90 days.'; end if;
  if (select count(distinct i.id) from practice_items i where i.id = any (p_pages)) <> n then raise exception 'One of these pages is not in the Practice Bank any more. Choose again.'; end if;
  if exists (select 1 from todo_used_writing() u where u = any (p_pages)) then raise exception 'You already handed in one of these Writing questions. Choose a new one.'; end if;
  perform pg_advisory_xact_lock(hashtext('todo:' || me::text));
  perform _todo_refresh(array[me]);
  if (select count(*) from todo_items where student_id = me and done_at is null) >= 20 then
    raise exception 'You have 20 open tasks. Finish or delete one first.';
  end if;
  if exists (select 1 from todo_items i join todo_item_pages p on p.item_id = i.id
              where i.student_id = me and i.done_at is null and p.done_at is null and p.material_id = any (p_pages)) then
    raise exception 'One of these pages is already in your list.';
  end if;
  insert into todo_items (student_id, title, scope, bank, due_at) values (me, 'Practice Bank', 'today', true, p_due) returning id into new_id;
  insert into todo_item_pages (item_id, material_id, position) select new_id, x, o from unnest(p_pages) with ordinality t(x, o);
  return new_id;
end $$;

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

  -- 5. The student's own tasks. Open ones stay; a finished one leaves the next day (or the next week).
  perform _todo_refresh(array[me]);
  select coalesce(jsonb_agg(jsonb_build_object('key', 'o' || id, 'kind', 'own', 'id', id, 'title', title, 'scope', scope, 'done', done_at is not null, 'bank', bank, 'pages', _todo_pages(id),
           'due_at', due_at, 'missed', done_at is null and due_at is not null and due_at < now()) order by due_at nulls last, created_at), '[]')
    into own
    from todo_items
   where student_id = me and (not bank or exists (select 1 from todo_item_pages x where x.item_id = todo_items.id))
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

create or replace function public.todo_tick(p_kind text, p_id uuid, p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Please sign in again.'; end if;
  if p_kind = 'own' then
    if exists (select 1 from todo_items where id = p_id and student_id = me and bank) then
      raise exception 'This task ticks itself when you finish it in the Practice Bank.';
    end if;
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

create or replace function public.todo_group_overview(p_group uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'Teachers only.'; end if;
  perform _todo_refresh(array(select student_id from group_members where group_id = p_group));
  return jsonb_build_object(
    'today', todo_today(),
    'students', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name,
        'own', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'scope', i.scope, 'done', i.done_at is not null, 'bank', i.bank, 'pages', _todo_pages(i.id),
                           'due_at', i.due_at, 'missed', i.done_at is null and i.due_at is not null and i.due_at < now()) order by i.done_at is not null, i.created_at desc)
                           from todo_items i where i.student_id = p.id and (not i.bank or exists (select 1 from todo_item_pages x where x.item_id = i.id)) and (i.done_at is null or i.done_at > now() - interval '30 days')), '[]')) order by p.full_name)
      from profiles p where p.role = 'student' and exists (select 1 from group_members m where m.group_id = p_group and m.student_id = p.id)), '[]'),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'due_on', t.due_on,
        'done', coalesce((select jsonb_agg(x.student_id) from todo_group_done x where x.task_id = t.id), '[]')) order by t.due_on desc, t.created_at desc)
      from todo_group_tasks t where t.group_id = p_group and t.due_on > todo_today() - 60), '[]'));
end $$;

-- The student's own results in the Practice Bank. New here: the Speaking part. A full test counts when every part is marked,
-- and its result is the average of the parts.
create or replace function public.practice_my_results()
returns table(material_id uuid, best_pct integer, tries integer, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  with sp as (
    select i.id, i.kind, i.collection, c.band, c.created_at at,
           row_number() over (partition by i.id, c.part order by c.created_at) as try_no
      from practice_ai_checks c join practice_items i on i.box = 'speaking' and split_part(c.source, '#', 1) = 'practice/speaking/' || i.id::text
     where c.student_id = auth.uid() and c.kind = 'speaking' and c.status = 'done' and c.band is not null
  ), r as (
    select b.material_id, 100.0 * b.score / nullif(b.max_score, 0) pct, b.created_at at
      from book_practice b where b.user_id = auth.uid() and b.max_score > 0
    union all
    select i.id, round(100.0 * c.band / 9), c.created_at
      -- the page sends its address as 'practice/writing/task2/T01_x' (no slash, no .html, no #part)
      from practice_ai_checks c join practice_items i
        on regexp_replace(regexp_replace(ltrim(i.url, '/'), '[?#].*$', ''), '\.html$', '') = c.source
     where c.student_id = auth.uid() and c.status = 'done' and c.band is not null
    union all
    select id, 100.0 * avg(band) / 9, max(at) from sp
     group by id, kind, collection, try_no
    having count(*) >= case when kind <> 'full' then 1 when collection like 'Speaking Tests%' then 3 else 2 end
  )
  select material_id, max(round(pct))::int, count(*)::int, max(at) from r group by material_id
$$;

do $$
declare f text;
begin
  foreach f in array array['_todo_page_done(uuid,uuid,timestamptz)', '_todo_refresh(uuid[])', '_todo_pages(uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['todo_home()', 'todo_tick(text,uuid,boolean)', 'todo_group_overview(uuid)', 'todo_used_writing()', 'todo_add_pages(uuid[],timestamptz)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
