-- migration_150_homework_anti_cheat.sql
-- Stops fake and empty homework hand-ins. DRAFT written 19 Dec 2026, tested on a local Postgres 16 with copies of the
-- live functions (see tests/). NOT yet run on the live database.
-- BEFORE running: take a backup (Supabase > Database > Backups). Safe to run twice. Nothing is deleted.
-- The old text of everything this file changes is in rollback_homework_security.sql.
-- After this file: run keys_00_pages.sql and keys_01.sql ... keys_06.sql (answer keys), then deploy the new app,
-- then run migration_150b_revoke_old_score.sql.

begin;

-- 1. New settings on homework tasks (defaults change nothing: nothing is required until the teacher approves the task list)
alter table public.homework_tasks add column if not exists requires_score boolean not null default false;
alter table public.homework_tasks add column if not exists min_seconds integer not null default 0;
alter table public.homework_tasks add column if not exists pass_percent integer not null default 70;
alter table public.homework_tasks drop constraint if exists homework_tasks_pass_percent_chk;
alter table public.homework_tasks add constraint homework_tasks_pass_percent_chk check (pass_percent between 0 and 100);
alter table public.homework_tasks drop constraint if exists homework_tasks_min_seconds_chk;
alter table public.homework_tasks add constraint homework_tasks_min_seconds_chk check (min_seconds between 0 and 7200);

-- 2. Page lists and answer keys. Students have NO access: only the server functions below read them.
create table if not exists public.homework_pages (
  page_path     text primary key,
  kind          text not null,
  counter_total integer
);
create table if not exists public.homework_page_keys (
  page_path  text not null,
  q_key      text not null,
  ex_id      text not null,
  qtype      text not null,
  accept     jsonb,
  scored     boolean not null default true,
  group_key  text,
  word_limit integer,
  primary key (page_path, q_key)
);
alter table public.homework_pages enable row level security;
alter table public.homework_page_keys enable row level security;
revoke all on public.homework_pages from anon, authenticated;
revoke all on public.homework_page_keys from anon, authenticated;
-- teachers may read them (for the gradebook); nobody else.
drop policy if exists homework_pages_teacher_read on public.homework_pages;
create policy homework_pages_teacher_read on public.homework_pages for select to authenticated using (public.is_teacher());
drop policy if exists homework_page_keys_teacher_read on public.homework_page_keys;
create policy homework_page_keys_teacher_read on public.homework_page_keys for select to authenticated using (public.is_teacher());
grant select on public.homework_pages, public.homework_page_keys to authenticated;

-- 3. Same text rules for the answer and the key: lower case, curly quotes, final punctuation, spaces, common short forms.
create or replace function public.hw_norm(s text) returns text
language sql immutable as $$
  select btrim(regexp_replace(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            regexp_replace(
              regexp_replace(
                regexp_replace(
                  regexp_replace(
                    regexp_replace(lower(coalesce(s,'')), '[’‘`´]', '''', 'g'),
                  '[.!?,;]+\s*$', '', 'g'),
                '\mcan''t\M', 'cannot', 'g'),
              '\mwon''t\M', 'will not', 'g'),
            'n''t\M', ' not', 'g'),
          '''m\M', ' am', 'g'),
        '''re\M', ' are', 'g'),
      '''ve\M', ' have', 'g'),
    '''ll\M', ' will', 'g'),
  '\s+', ' ', 'g'));
$$;

-- 4. Marks a page from the student's raw answers. answers = { "<q_key>": "<answer text>" }.
-- Returns score, max, and a list of question numbers answered right.
create or replace function public.hw_mark_page(p_page text, p_answers jsonb)
returns table(score integer, max integer, right_keys jsonb, wrong_keys jsonb)
language plpgsql stable security definer set search_path to 'public' as $$
declare
  r record;
  a text;
  ok boolean;
  s integer := 0; m integer := 0;
  good text[] := '{}'; bad text[] := '{}';
  seen text[];
  gk text;
  words integer;
  allow integer;
begin
  for r in
    select k.* from public.homework_page_keys k
     where k.page_path = p_page and k.scored and k.accept is not null
     order by k.group_key nulls first, k.q_key
  loop
    m := m + 1;
    a := nullif(btrim(coalesce(p_answers ->> r.q_key, '')), '');
    ok := false;
    if a is not null then
      if r.group_key is not null then
        -- groups ("choose TWO letters", in any order): the answer must be one of the set, and not given twice in the group
        gk := r.page_path || '|' || r.group_key;
        select array_agg(hw_norm(p_answers ->> k2.q_key)) into seen
          from public.homework_page_keys k2
         where k2.page_path = r.page_path and k2.group_key = r.group_key and k2.q_key < r.q_key and k2.scored;
        ok := exists (select 1 from jsonb_array_elements_text(r.accept) x where hw_norm(x) = hw_norm(a))
              and not (hw_norm(a) = any (coalesce(seen, '{}')));
      else
        ok := exists (select 1 from jsonb_array_elements_text(r.accept) x where hw_norm(x) = hw_norm(a));
        if ok and r.word_limit is not null then
          words := array_length(regexp_split_to_array(btrim(a), '\s+'), 1);
          allow := r.word_limit;
          if a ~ '^\s*[0-9]' then allow := allow + 1; end if;   -- "a number" may be written as 40 millimetres
          if words > allow then ok := false; end if;
        end if;
      end if;
    end if;
    if ok then s := s + 1; good := good || r.q_key; else bad := bad || r.q_key; end if;
  end loop;
  return query select s, m, to_jsonb(good), to_jsonb(bad);
end;
$$;
revoke all on function public.hw_mark_page(text, jsonb) from public, anon, authenticated;

-- 5. Student opens the page: the server writes the start time (it cannot be forged or skipped).
create or replace function public.homework_open_page(p_task_id uuid)
returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare
  v_task record;
  v_id uuid;
begin
  select t.*, h.group_id into v_task
    from public.homework_tasks t join public.homeworks h on h.id = t.homework_id
   where t.id = p_task_id;
  if v_task.id is null then raise exception 'This homework task no longer exists.'; end if;
  if v_task.kind in ('reading', 'listening') then raise exception 'Tests are marked with submit_homework_attempt().'; end if;
  if not public.is_group_member(v_task.group_id) then raise exception 'This homework is not for your group.'; end if;
  -- keep the first open time of an unfinished attempt (a student who closes and reopens the page does not lose their time,
  -- and cannot restart the clock either); an unfinished attempt older than 12 hours is replaced.
  select a.id into v_id from public.homework_attempts a
   where a.task_id = p_task_id and a.user_id = auth.uid() and a.submitted_at is null
     and a.started_at > now() - interval '12 hours'
   order by a.started_at desc limit 1;
  if v_id is not null then return v_id; end if;
  delete from public.homework_attempts where task_id = p_task_id and user_id = auth.uid() and submitted_at is null;
  insert into public.homework_attempts (task_id, user_id, mode) values (p_task_id, auth.uid(), 'practice') returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.homework_open_page(uuid) from public, anon;
grant execute on function public.homework_open_page(uuid) to authenticated, service_role;

-- 6. The new hand-in. The old submit_homework_score stays until migration_150b (after the new app is live).
create or replace function public.submit_homework_score2(p_task_id uuid, p_score integer, p_max integer, p_details jsonb default null)
returns setof public.homework_attempts
language plpgsql security definer set search_path to 'public' as $$
declare
  v_task record;
  v_att record;
  v_page record;
  v_has_keys boolean;
  v_answers jsonb;
  v_prog jsonb;
  v_mark record;
  v_score integer := p_score;
  v_max integer := p_max;
  v_secs integer;
  v_need integer;
  v_pct integer;
  v_source text := 'browser';
  v_done integer; v_total integer;
  v_results jsonb;
  v_qs integer;
begin
  select t.*, h.group_id, h.due_date into v_task
    from public.homework_tasks t join public.homeworks h on h.id = t.homework_id
   where t.id = p_task_id;
  if v_task.id is null then raise exception 'This homework task no longer exists.'; end if;
  if v_task.kind in ('reading', 'listening') then raise exception 'Tests are marked with submit_homework_attempt().'; end if;
  if not public.is_group_member(v_task.group_id) then raise exception 'This homework is not for your group.'; end if;

  select a.* into v_att from public.homework_attempts a
   where a.task_id = p_task_id and a.user_id = auth.uid() and a.submitted_at is null
   order by a.started_at desc limit 1;
  if v_att.id is null then
    raise exception 'Open the page again before you hand in (the start of your work was not recorded).';
  end if;

  v_secs := greatest(0, floor(extract(epoch from (now() - v_att.started_at)))::integer);
  v_need := coalesce(v_task.min_seconds, 0);
  if v_secs < v_need then
    raise exception 'This homework needs at least % minutes. You have worked on it for % minutes % seconds. Keep going, then hand in.',
      ceil(v_need / 60.0)::integer, v_secs / 60, v_secs % 60;
  end if;

  v_answers := p_details -> 'answers';
  v_prog := p_details -> 'progress';
  select * into v_page from public.homework_pages where page_path = v_task.html_url;
  select exists (select 1 from public.homework_page_keys k where k.page_path = v_task.html_url and k.scored) into v_has_keys;

  -- Grammar and Vocabulary: every exercise the page counts must be finished.
  if v_page.page_path is not null and v_page.kind in ('grammar', 'vocabulary', 'vocabulary-old') and v_page.counter_total is not null then
    v_done := coalesce((v_prog ->> 'done')::integer, 0);
    v_total := coalesce((v_prog ->> 'total')::integer, 0);
    if v_done < v_page.counter_total then
      raise exception '% of % exercises finished. Finish every exercise, then hand in.', v_done, v_page.counter_total;
    end if;
  end if;

  if v_has_keys and jsonb_typeof(v_answers) = 'object' and v_answers <> '{}'::jsonb then
    -- the server works out the score itself; the number from the browser is ignored
    select * into v_mark from public.hw_mark_page(v_task.html_url, v_answers);
    v_score := v_mark.score; v_max := v_mark.max; v_source := 'server';
    v_results := coalesce(p_details, '{}'::jsonb) - 'answers';
    v_results := v_results || jsonb_build_object('answers', v_answers, 'server_right', v_mark.right_keys, 'server_wrong', v_mark.wrong_keys);
  else
    v_results := p_details;
  end if;

  if v_task.requires_score then
    if v_score is null or v_max is null or v_max < 1 then
      raise exception 'This homework needs a score. Press the page''s own Submit / Check button first, then hand in.';
    end if;
    if v_source = 'browser' and jsonb_typeof(p_details -> 'qs') = 'array' then
      v_qs := jsonb_array_length(p_details -> 'qs');
      if v_qs < v_max then
        raise exception 'Answer every question first. % of % are answered.', v_qs, v_max;
      end if;
    end if;
  end if;

  if v_max is not null and (v_max < 0 or v_max > 1000) then raise exception 'Bad maximum score.'; end if;
  if v_score is not null and (v_score < 0 or (v_max is not null and v_score > v_max)) then raise exception 'Bad score.'; end if;

  if v_score is not null and v_max is not null and v_max > 0 then
    v_pct := round(v_score * 100.0 / v_max);
    if v_pct < coalesce(v_task.pass_percent, 70) then
      raise exception '%', format('You scored %s%%. Homework is accepted from %s%%. Look at your mistakes, try the page again and hand in when you reach %s%%.',
        v_pct, v_task.pass_percent, v_task.pass_percent);
    end if;
  end if;

  v_results := coalesce(v_results, '{}'::jsonb) || jsonb_build_object('timing', jsonb_build_object(
      'seconds', v_secs, 'min_seconds', v_need, 'score_source', v_source,
      'checked_by_server', v_source = 'server', 'opened_at', v_att.started_at));

  perform set_config('app.homework_grading', 'on', true);
  update public.homework_attempts a
     set submitted_at = now(), score = v_score, max_score = v_max, results = v_results,
         late = (v_task.due_date is not null and now() > v_task.due_date)
   where a.id = v_att.id;
  perform set_config('app.homework_grading', 'off', true);

  return query select * from public.homework_attempts where id = v_att.id;
end;
$$;
revoke all on function public.submit_homework_score2(uuid, integer, integer, jsonb) from public, anon;
grant execute on function public.submit_homework_score2(uuid, integer, integer, jsonb) to authenticated, service_role;

-- 7. submissions: a student may not write marks, may not change whose row it is, and may only set 'done' for real.
create or replace function public.submissions_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare
  v_role text;
  v_hw record;
begin
  -- the server itself (edge functions with the service key, SQL editor) and staff are not limited
  if auth.uid() is null or coalesce(auth.role(), '') = 'service_role' then return new; end if;
  select role into v_role from public.profiles where id = auth.uid();
  if v_role is distinct from 'student' then return new; end if;

  select * into v_hw from public.homeworks where id = new.homework_id;
  if v_hw.id is null then raise exception 'This homework does not exist.'; end if;
  if new.student_id is distinct from auth.uid() then raise exception 'This is not your hand-in.'; end if;
  if new.group_id is distinct from v_hw.group_id or not public.is_group_member(v_hw.group_id) then
    raise exception 'This homework is not for your group.';
  end if;

  if tg_op = 'INSERT' then
    if new.examiner_band is not null or new.examiner_feedback is not null or new.examiner_reviewed_by is not null
       or new.examiner_reviewed_at is not null or new.ai_result is not null or new.ai_status is not null
       or new.ai_evaluated_at is not null or new.ai_error is not null then
      raise exception 'Marks can only be written by your teacher.';
    end if;
  else
    if new.homework_id is distinct from old.homework_id or new.student_id is distinct from old.student_id
       or new.group_id is distinct from old.group_id then
      raise exception 'This hand-in cannot be moved.';
    end if;
    if new.examiner_band is distinct from old.examiner_band or new.examiner_feedback is distinct from old.examiner_feedback
       or new.examiner_reviewed_by is distinct from old.examiner_reviewed_by
       or new.examiner_reviewed_at is distinct from old.examiner_reviewed_at
       or new.ai_result is distinct from old.ai_result or new.ai_status is distinct from old.ai_status
       or new.ai_evaluated_at is distinct from old.ai_evaluated_at or new.ai_error is distinct from old.ai_error then
      raise exception 'Marks can only be written by your teacher.';
    end if;
  end if;

  -- 'done' for a homework that has site tasks only when every task has a handed-in attempt (same rule as site_homework_done)
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done')
     and not (coalesce(v_hw.enable_speaking, false) or coalesce(v_hw.homework_type, 'standard') <> 'standard') then
    if exists (
      select 1 from public.homework_tasks t
       where t.homework_id = v_hw.id
         and not exists (select 1 from public.homework_attempts a
                          where a.task_id = t.id and a.user_id = auth.uid() and a.submitted_at is not null)
    ) then
      raise exception 'Finish every task of this homework first, then it is marked as done.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_submissions_guard on public.submissions;
create trigger trg_submissions_guard before insert or update on public.submissions
  for each row execute function public.submissions_guard();

commit;

-- 8. Check: every line should say true.
select 'columns' as what, (select count(*) = 3 from information_schema.columns where table_name='homework_tasks' and column_name in ('requires_score','min_seconds','pass_percent')) as ok
union all select 'tables', (select count(*) = 2 from information_schema.tables where table_name in ('homework_pages','homework_page_keys'))
union all select 'functions', (select count(*) = 5 from pg_proc where proname in ('hw_norm','hw_mark_page','homework_open_page','submit_homework_score2','submissions_guard'))
union all select 'guard trigger', (select count(*) = 1 from pg_trigger where tgname='trg_submissions_guard');
