-- migration_151_native_pages.sql (2026-12-19)
-- Run order: migration_150, keys_00..07.sql, THIS FILE, then keys_08_workshop_a/b/c.sql (all keys files are private).
-- The practice pages become the site's own screens (Listening first). The screen gets the questions from
-- public/native/*.json, which hold NO answers. Answers are marked here, on the server, from the keys that
-- migration_150 loaded (homework_page_keys). Run AFTER migration_150 and keys_00..06.sql. Safe to run twice.

-- 1. Fix the Listening part keys. Each part page (listening/part-1..4) carried the keys of the whole 40-question
--    test, so a page with 10 questions was marked out of 40. Keep only the page's own questions.
delete from public.homework_page_keys k
 where k.page_path ~ '^/practice/listening/part-[1-4]/'
   and (k.q_key !~ '^[0-9]+$'
        or k.q_key::integer not between ((substring(k.page_path from 'part-([1-4])')::integer - 1) * 10 + 1)
                                    and (substring(k.page_path from 'part-([1-4])')::integer * 10));
update public.homework_pages p set counter_total = 10
 where p.page_path ~ '^/practice/listening/part-[1-4]/' and p.counter_total is distinct from 10;

-- 2. May this person see the answers of a page? Teachers: yes. Students: yes, unless the page is homework of one of
--    their groups that they have not handed in yet (so this cannot be used to look up homework answers).
create or replace function public.native_page_open(p_page text)
returns boolean
language sql stable security definer set search_path to 'public' as $$
  select public.is_teacher() or not exists (
    select 1
      from public.homework_tasks t
      join public.homeworks h on h.id = t.homework_id
     where t.html_url = p_page
       and public.is_group_member(h.group_id)
       and not exists (select 1 from public.homework_attempts a
                        where a.task_id = t.id and a.user_id = auth.uid() and a.submitted_at is not null));
$$;
revoke all on function public.native_page_open(text) from public, anon, authenticated;

-- 3. Check answers on a site page and get the correct answers back for the review.
create or replace function public.native_page_check(p_page text, p_answers jsonb default '{}'::jsonb)
returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_mark record;
  v_key jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_page is null or p_page !~ '^/practice/' then raise exception 'Unknown page.'; end if;
  if not exists (select 1 from public.homework_page_keys k where k.page_path = p_page and k.scored) then
    raise exception 'This page has no answer key on the server yet.';
  end if;
  if not public.native_page_open(p_page) then
    raise exception 'This page is your homework. Hand it in from Homework first; after that you can check it here as often as you like.';
  end if;

  select * into v_mark from public.hw_mark_page(p_page, coalesce(p_answers, '{}'::jsonb));
  select coalesce(jsonb_object_agg(k.q_key, k.accept), '{}'::jsonb) into v_key
    from public.homework_page_keys k where k.page_path = p_page and k.scored and k.accept is not null;

  return jsonb_build_object('score', v_mark.score, 'max', v_mark.max,
                            'right', v_mark.right_keys, 'wrong', v_mark.wrong_keys, 'key', v_key);
end;
$$;
revoke all on function public.native_page_check(text, jsonb) from public, anon;
grant execute on function public.native_page_check(text, jsonb) to authenticated;

-- 4. The Reading Workshop parts that show answers (paraphrase table, evidence hunt; Jasur 19 Dec: "words before,
--    evidence after"). Loaded by keys_08_workshop_*.sql. Students have no access to the table; they get a page's
--    parts from native_page_extras() only after the hand-in.
create table if not exists public.native_page_extras (
  page_path text primary key,
  data      jsonb not null
);
alter table public.native_page_extras enable row level security;
revoke all on public.native_page_extras from anon, authenticated;

create or replace function public.native_page_extras(p_page text)
returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare v jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not public.native_page_open(p_page) then
    raise exception 'Hand in first; the paraphrase table and the evidence hunt open after that.';
  end if;
  select e.data into v from public.native_page_extras e where e.page_path = p_page;
  return coalesce(v, '{}'::jsonb);
end;
$$;
revoke all on function public.native_page_extras(text) from public, anon;
grant execute on function public.native_page_extras(text) to authenticated;

-- 5. Check: the functions exist and no Listening part page is marked out of more than 10.
select 'functions' as what, (select count(*) from pg_proc where proname in ('native_page_check', 'native_page_open', 'native_page_extras')) = 3 as ok
union all
select 'extras table', exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'native_page_extras')
union all
select 'listening parts marked out of 10', not exists (
  select 1 from public.homework_page_keys k where k.page_path ~ '^/practice/listening/part-[1-4]/' and k.scored
   group by k.page_path having count(*) > 10);
