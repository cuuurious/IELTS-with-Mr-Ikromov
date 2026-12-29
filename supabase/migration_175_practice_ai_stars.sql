-- =============================================================================================
-- migration_175: Practice AI checking with daily stars (29 Dec 2026)
-- Jasur's rule: 6 stars a day for each student; Writing Task 1 = 1 star, Task 2 = 1 star,
-- each Speaking part = 1 star. The day resets at midnight Tashkent time (UTC+5).
-- These "AI stars" are separate from the Foundation course stars (fcourse_points).
-- The Edge Function practice-ai-check takes a star (practice_ai_take) BEFORE marking and gives
-- it back (practice_ai_refund) if marking fails. Students can only read; all writes go through
-- the service role inside the function.
-- =============================================================================================

create table if not exists public.practice_ai_checks (
  id          bigint generated always as identity primary key,
  student_id  uuid not null references auth.users(id) on delete cascade,
  day         date not null,                       -- Tashkent day the star belongs to
  kind        text not null check (kind in ('task1', 'task2', 'speaking')),
  part        smallint check (part between 1 and 3),
  source      text,                                -- page id, e.g. practice/writing/task2/test-07
  status      text not null default 'marking' check (status in ('marking', 'done', 'refunded')),
  band        numeric(3,1),
  result      jsonb,
  created_at  timestamptz not null default now(),
  done_at     timestamptz
);
create index if not exists practice_ai_checks_student_day on public.practice_ai_checks(student_id, day);

alter table public.practice_ai_checks enable row level security;
drop policy if exists pac_read on public.practice_ai_checks;
create policy pac_read on public.practice_ai_checks for select using (student_id = auth.uid() or is_teacher());
revoke insert, update, delete on public.practice_ai_checks from anon, authenticated;

create or replace function public.practice_ai_day() returns date
language sql stable set search_path = public as $$ select (now() at time zone 'Asia/Tashkent')::date $$;

-- Stars left today for the signed-in student.
create or replace function public.practice_stars_today()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); used int;
begin
  if me is null then raise exception 'sign in first'; end if;
  select count(*) into used from practice_ai_checks where student_id = me and day = practice_ai_day() and status <> 'refunded';
  return jsonb_build_object('limit', 6, 'used', used, 'left', greatest(0, 6 - used),
    'resets_at', ((practice_ai_day() + 1)::timestamp at time zone 'Asia/Tashkent'));
end $$;
revoke all on function public.practice_stars_today() from public, anon;
grant execute on function public.practice_stars_today() to authenticated;

-- Service role only: take one star. Returns the new check id, or null when no stars are left.
create or replace function public.practice_ai_take(p_student uuid, p_kind text, p_part smallint, p_source text)
returns bigint language plpgsql security definer set search_path = public as $$
declare used int; new_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('practice_ai:' || p_student::text));
  select count(*) into used from practice_ai_checks where student_id = p_student and day = practice_ai_day() and status <> 'refunded';
  if used >= 6 then return null; end if;
  insert into practice_ai_checks(student_id, day, kind, part, source)
    values (p_student, practice_ai_day(), p_kind, case when p_kind = 'speaking' then p_part end, left(p_source, 200))
    returning id into new_id;
  return new_id;
end $$;

create or replace function public.practice_ai_finish(p_id bigint, p_band numeric, p_result jsonb)
returns void language sql security definer set search_path = public as $$
  update practice_ai_checks set status = 'done', band = p_band, result = p_result, done_at = now() where id = p_id and status = 'marking';
$$;

create or replace function public.practice_ai_refund(p_id bigint)
returns void language sql security definer set search_path = public as $$
  update practice_ai_checks set status = 'refunded', done_at = now() where id = p_id and status = 'marking';
$$;

revoke all on function public.practice_ai_take(uuid, text, smallint, text) from public, anon, authenticated;
revoke all on function public.practice_ai_finish(bigint, numeric, jsonb) from public, anon, authenticated;
revoke all on function public.practice_ai_refund(bigint) from public, anon, authenticated;
grant execute on function public.practice_ai_take(uuid, text, smallint, text) to service_role;
grant execute on function public.practice_ai_finish(bigint, numeric, jsonb) to service_role;
grant execute on function public.practice_ai_refund(bigint) to service_role;

-- =============================================================================================
-- PRACTICE BANK progress (Command P1, 29 Dec 2026)
-- The bank's pages are already `materials` rows with a collection, so the item list is a view
-- over them (always in step with the bank, nothing to seed by hand). A page counts as done when
-- the student has a saved result for it: a book_practice row (the page's own check; converted
-- pages are checked on the server) or, for Writing and Speaking, a finished AI check.
-- =============================================================================================

create or replace view public.practice_items with (security_invoker = true) as
select m.id, m.url, m.title, m.question_type, m.collection, m.position, x.box, x.kind
  from materials m
  cross join lateral (select
    case
      when m.collection like 'Full Reading Tests%' then 'reading'
      when m.collection like 'Single Reading Passages%' then 'reading'
      when m.collection like 'Thematic Reading%' then 'reading'
      when m.collection like 'Full Listening Tests%' then 'listening'
      when m.collection like 'Listen with Mr.Ikromov · Part %' then 'listening'
      when m.collection like 'Writing Task %' or m.collection like 'Task _ Lessons%' then 'writing'
      when m.collection in ('Speaking Topics · Part 1', 'Speaking Topics · Part 2', 'Speaking Topics · Part 3', 'Speaking Topics · Parts 2 & 3')
        or m.collection like 'Speaking Tests · %' or m.collection like 'Shadowing Studio%' then 'speaking'
      when m.collection like 'Vocabulary for IELTS%' then 'vocabulary'
      when m.collection like 'Grammar%' then 'grammar'
    end as box,
    case
      when m.collection like 'Full Reading Tests%' or m.collection like 'Full Listening Tests%' then 'full'
      when m.collection like 'Single Reading Passages%' then 'passage'
      when m.collection like 'Thematic Reading · %' then 'type:' || split_part(m.collection, ' · ', 2)
      when m.collection like 'Listen with Mr.Ikromov · Part %' then 'part' || right(m.collection, 1)
      when m.collection = 'Writing Task 1 · Sentence Lab' then 'lab'
      when m.collection like 'Writing Task 1 · %' then 't1:' || split_part(m.collection, ' · ', 2)
      when m.collection like 'Writing Task 2 · %' then 't2:' || split_part(m.collection, ' · ', 2)
      when m.collection like 'Task 1 Lessons%' then 't1lesson'
      when m.collection like 'Task 2 Lessons%' then 't2lesson'
      when m.collection like 'Shadowing Studio%' then 'shadowing'
      when m.collection = 'Speaking Topics · Parts 2 & 3' or m.collection = 'Speaking Tests · Full tests' then 'full'
      when m.collection like 'Speaking % · Part 1' then 'part1'
      when m.collection like 'Speaking % · Part 2' then 'part2'
      when m.collection like 'Speaking % · Part 3' then 'part3'
      when m.collection like 'Vocabulary for IELTS Advanced%' then 'advanced'
      when m.collection like 'Vocabulary for IELTS%' then 'ielts'
      when m.collection like 'Grammar%' then 'lesson'
    end as kind) x
 where m.collection is not null and x.box is not null;
grant select on public.practice_items to authenticated;

-- Last page each student opened, for "Pick up where you stopped".
create table if not exists public.practice_opened (
  student_id  uuid not null references auth.users(id) on delete cascade,
  material_id uuid not null references materials(id) on delete cascade,
  opened_at   timestamptz not null default now(),
  primary key (student_id, material_id)
);
alter table public.practice_opened enable row level security;
drop policy if exists po_read on public.practice_opened;
create policy po_read on public.practice_opened for select using (student_id = auth.uid() or is_teacher());
revoke insert, update, delete on public.practice_opened from anon, authenticated;

create or replace function public.practice_open(p_material uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if not exists (select 1 from practice_items where id = p_material) then return; end if;
  insert into practice_opened(student_id, material_id) values (auth.uid(), p_material)
    on conflict (student_id, material_id) do update set opened_at = now();
end $$;
revoke all on function public.practice_open(uuid) from public, anon;
grant execute on function public.practice_open(uuid) to authenticated;

-- The signed-in student's results per page: best %, tries, done. One row per page they tried.
create or replace function public.practice_my_results()
returns table (material_id uuid, best_pct int, tries int, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  with r as (
    select b.material_id, 100.0 * b.score / nullif(b.max_score, 0) pct, b.created_at at
      from book_practice b where b.user_id = auth.uid() and b.max_score > 0
    union all
    select i.id, round(100.0 * c.band / 9), c.created_at
      -- the page sends its address as 'practice/writing/task2/T01_x' (no slash, no .html, no #part)
      from practice_ai_checks c join practice_items i
        on regexp_replace(regexp_replace(ltrim(i.url, '/'), '[?#].*$', ''), '\.html$', '') = c.source
     where c.student_id = auth.uid() and c.status = 'done' and c.band is not null
  )
  select material_id, max(round(pct))::int, count(*)::int, max(at) from r group by material_id
$$;
revoke all on function public.practice_my_results() from public, anon;
grant execute on function public.practice_my_results() to authenticated;

-- Practice Bank home: per box the total and the student's done count, plus the last page opened.
create or replace function public.practice_home()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); boxes jsonb; last jsonb;
begin
  if me is null then raise exception 'sign in first'; end if;
  select jsonb_object_agg(box, jsonb_build_object('total', total, 'done', done)) into boxes from (
    select i.box, count(*) total, count(r.material_id) done
      from practice_items i left join practice_my_results() r on r.material_id = i.id
     group by i.box) t;
  select to_jsonb(x) into last from (
    select i.id, i.url, i.title, i.box, i.kind, o.opened_at
      from practice_opened o join practice_items i on i.id = o.material_id
     where o.student_id = me order by o.opened_at desc limit 1) x;
  return jsonb_build_object('boxes', coalesce(boxes, '{}'::jsonb), 'last', last, 'stars', practice_stars_today());
end $$;
revoke all on function public.practice_home() from public, anon;
grant execute on function public.practice_home() to authenticated;

-- Level of each bank page (Easy / Medium / Hard) from the average FIRST try of all students
-- (homework and shelf). Only the average and the count come back, never anyone's result.
create or replace function public.practice_levels()
returns table (material_id uuid, tries int, avg_pct int)
language sql stable security definer set search_path = public as $$
  with firsts as (
    select m.id, 100.0 * a.score / a.max_score pct
      from homework_attempts a join homework_tasks t on t.id = a.task_id join materials m on m.url = t.html_url
     where t.kind = 'html' and a.submitted_at is not null and a.attempt_no = 1 and a.max_score > 0
    union all
    select b.material_id, 100.0 * b.score / b.max_score
      from (select distinct on (user_id, material_id) * from book_practice order by user_id, material_id, created_at) b
     where b.max_score > 0
  )
  select id, count(*)::int, round(avg(pct))::int from firsts where id in (select id from practice_items) group by id
$$;
revoke all on function public.practice_levels() from public, anon;
grant execute on function public.practice_levels() to authenticated;
