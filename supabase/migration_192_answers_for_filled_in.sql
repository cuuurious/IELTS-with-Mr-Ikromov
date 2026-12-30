-- Migration 192 (2026-12-29): a check shows the right answer only for the questions the student filled in.
-- Before, a blank check gave back every answer of the page. After the page is handed in as homework (and for
-- teachers) everything is shown, as before. Safe to run again.

-- Has this student handed this page in, in class homework or in the course's own homework?
create or replace function public.native_page_handed_in(p_page text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select public.is_teacher()
      or exists (select 1 from public.homework_attempts a join public.homework_tasks t on t.id = a.task_id
                  where t.html_url = p_page and a.user_id = auth.uid() and a.submitted_at is not null)
      or exists (select 1 from public.pcourse_extras e
                  where e.page_url = p_page and e.student_id = auth.uid() and e.submitted_at is not null)
$$;
revoke all on function public.native_page_handed_in(text) from public, anon, authenticated;

-- The questions with an answer in p_answers. In "choose TWO letters" one letter opens the whole group.
create or replace function public.native_page_filled(p_page text, p_answers jsonb) returns text[]
language sql stable security definer set search_path to 'public' as $$
  with k as (select q_key, group_key, btrim(coalesce(p_answers ->> q_key, '')) <> '' as f
               from public.homework_page_keys where page_path = p_page and scored)
  select coalesce(array_agg(k.q_key), '{}') from k
   where k.f or (k.group_key is not null and exists (select 1 from k x where x.group_key = k.group_key and x.f))
$$;
revoke all on function public.native_page_filled(text, jsonb) from public, anon, authenticated;

create or replace function public.native_page_check(p_page text, p_answers jsonb default '{}'::jsonb)
returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_mark record;
  v_key jsonb;
  v_all boolean;
  v_filled text[];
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
  v_all := public.native_page_handed_in(p_page);
  v_filled := public.native_page_filled(p_page, coalesce(p_answers, '{}'::jsonb));
  select coalesce(jsonb_object_agg(k.q_key, k.accept), '{}'::jsonb) into v_key
    from public.homework_page_keys k
   where k.page_path = p_page and k.scored and k.accept is not null and (v_all or k.q_key = any (v_filled));

  return jsonb_build_object('score', v_mark.score, 'max', v_mark.max,
                            'right', v_mark.right_keys, 'wrong', v_mark.wrong_keys, 'key', v_key);
end;
$$;
revoke all on function public.native_page_check(text, jsonb) from public, anon;
grant execute on function public.native_page_check(text, jsonb) to authenticated;

-- The explanations: each one opens with its own question. The paraphrase table and the evidence hunt use the answers
-- of the whole page, so they open when every question has an answer.
create or replace function public.native_page_extras(p_page text, p_answers jsonb)
returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v jsonb;
  v_filled text[];
  v_total integer;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not public.native_page_open(p_page) then
    raise exception 'Hand in first; the paraphrase table and the evidence hunt open after that.';
  end if;
  select e.data into v from public.native_page_extras e where e.page_path = p_page;
  if v is null then return '{}'::jsonb; end if;
  if public.native_page_handed_in(p_page) then return v; end if;
  v_filled := public.native_page_filled(p_page, coalesce(p_answers, '{}'::jsonb));
  select count(*) into v_total from public.homework_page_keys k where k.page_path = p_page and k.scored;
  if v_total > 0 and coalesce(array_length(v_filled, 1), 0) >= v_total then return v; end if;
  return jsonb_build_object(
    'part', true,
    'expl', coalesce((select jsonb_object_agg(x.key, x.value) from jsonb_each(case when jsonb_typeof(v -> 'expl') = 'object' then v -> 'expl' else '{}'::jsonb end) x
                       where x.key = any (v_filled)), '{}'::jsonb))
    || case when jsonb_typeof(v -> 'full') = 'array' then jsonb_build_object('full',   -- full Reading tests: one entry per passage
         (select jsonb_agg(jsonb_build_object('ptab', '[]'::jsonb, 'q',
                   coalesce((select jsonb_agg(q.value order by q.n) from jsonb_array_elements(p.value -> 'q') with ordinality q(value, n)
                              where q.value ->> 'n' = any (v_filled)), '[]'::jsonb)) order by p.n)
            from jsonb_array_elements(v -> 'full') with ordinality p(value, n))) else '{}'::jsonb end;
end;
$$;
revoke all on function public.native_page_extras(text, jsonb) from public, anon;
grant execute on function public.native_page_extras(text, jsonb) to authenticated;

-- Pages opened before the update ask without answers: they get the explanations only after the hand-in.
create or replace function public.native_page_extras(p_page text)
returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select public.native_page_extras(p_page, '{}'::jsonb)
$$;
revoke all on function public.native_page_extras(text) from public, anon;
grant execute on function public.native_page_extras(text) to authenticated;

-- The entry test (/entry, no account): the server marks it. The page sends the answers, never a score.
create or replace function public.entry_submit(p_id uuid, p_secret uuid, p_section text, p_answers jsonb)
returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v public.entry_tests%rowtype;
  v_page text;
  v_from integer;
  v_to integer;
  v_mark record;
  v_qs jsonb;
  v_score integer;
  v_max integer;
begin
  select * into v from public.entry_tests where id = p_id and secret = p_secret;
  if v.id is null then raise exception 'not_found'; end if;
  if p_section = 'listening' then v_page := v.listening_url; v_from := 11; v_to := 20;
  elsif p_section = 'reading' then v_page := v.reading_url; v_from := 1; v_to := 13;
  else raise exception 'bad_result'; end if;
  if pg_column_size(coalesce(p_answers, '{}'::jsonb)) > 20000 then raise exception 'bad_result'; end if;

  select * into v_mark from public.hw_mark_page(v_page, coalesce(p_answers, '{}'::jsonb));
  select coalesce(jsonb_agg(jsonb_build_object('n', n, 'ok', ok) order by n), '[]'::jsonb), count(*) filter (where ok), count(*)
    into v_qs, v_score, v_max
    from (select x::integer as n, true as ok from jsonb_array_elements_text(v_mark.right_keys) x where x ~ '^[0-9]{1,2}$'
          union all
          select x::integer, false from jsonb_array_elements_text(v_mark.wrong_keys) x where x ~ '^[0-9]{1,2}$') m
   where n between v_from and v_to;
  if v_max = 0 then raise exception 'no_key'; end if;
  return public.entry_save(p_id, p_secret, p_section, v_score, v_max, v_qs);
end;
$$;
revoke all on function public.entry_submit(uuid, uuid, text, jsonb) from public;
grant execute on function public.entry_submit(uuid, uuid, text, jsonb) to anon, authenticated;
