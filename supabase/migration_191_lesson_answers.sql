-- Migration 191 (2026-12-29): Grammar and Vocabulary answers live only on the server.
-- The lesson pages of the site no longer carry any answers. Every answer is marked by these functions.
-- The answers themselves are loaded from a private file, never from this repository.

create table if not exists public.lesson_answers (
  page_path text primary key,
  data jsonb not null
);
alter table public.lesson_answers enable row level security;
revoke all on public.lesson_answers from anon, authenticated;

-- The same comparison the lessons have always used: capital letters, final full stops and short forms do not matter.
create or replace function public.lesson_norm(s text) returns text
language sql immutable set search_path to 'public' as $$
  with a as (select btrim(regexp_replace(regexp_replace(regexp_replace(lower(coalesce(s, '')), '[’‘`´]', '''', 'g'), '[.!?,;]+\s*$', ''), '\s+', ' ', 'g')) t),
  b as (select regexp_replace(regexp_replace(regexp_replace(t, '\mcan''t\M', 'cannot', 'g'), '\mwon''t\M', 'will not', 'g'), '\mshan''t\M', 'shall not', 'g') t from a),
  c as (select regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(t, 'n''t\M', ' not', 'g'), '''m\M', ' am', 'g'), '''re\M', ' are', 'g'), '''ve\M', ' have', 'g'), '''ll\M', ' will', 'g'), '''d\M', ' would', 'g') t from b),
  d as (select regexp_replace(t, '''s ([a-z]*ing)(?![a-z])', ' is \1', 'g') t from c),
  e as (select regexp_replace(t, '''s (been|just|already|never|ever|gone|lost|finished|done|left|broken|taken|made|seen|eaten|written|[a-z]*(?:ed|en))(?![a-z])', ' has \1', 'g') t from d),
  f as (select regexp_replace(t, '''s ([a-z]+)', ' is \1', 'g') t from e)
  select btrim(regexp_replace(t, '\s+', ' ', 'g')) from f
$$;

create or replace function public.lesson_plain(s text) returns text
language sql immutable set search_path to 'public' as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(lower(coalesce(s, '')), '[’‘`´]', '''', 'g'), '[.,!?;:]', '', 'g'), '\s+', ' ', 'g'))
$$;

-- Grammar: p_items = [["e1#0", "answer"], ...]. Gives back, in the same order, { ok, a, e }:
-- the accepted form and the explanation come only with a right answer.
create or replace function public.lesson_check(p_page text, p_items jsonb) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_data jsonb;
  v_out jsonb := '[]'::jsonb;
  it jsonb;
  k jsonb;
  v text;
  hit text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 600 then raise exception 'Too many answers at once.'; end if;
  select l.data into v_data from public.lesson_answers l where l.page_path = p_page;
  if v_data is null then raise exception 'This lesson has no answers on the server yet.'; end if;
  for it in select value from jsonb_array_elements(p_items) loop
    k := v_data -> (it ->> 0);
    v := left(coalesce(it ->> 1, ''), 400);
    hit := null;
    if k is not null and btrim(v) <> '' then
      select x.value into hit
        from jsonb_array_elements_text(k -> 'a') with ordinality x(value, n)
       where case k ->> 'k'
               when 'gap' then public.lesson_norm(x.value) = public.lesson_norm(v)
               when 'tiles' then public.lesson_plain(x.value) = public.lesson_plain(v)
               else x.value = v
             end
       order by x.n limit 1;
    end if;
    v_out := v_out || jsonb_build_array(
      case when hit is null then jsonb_build_object('ok', false)
           else jsonb_strip_nulls(jsonb_build_object('ok', true, 'a', hit, 'e', k ->> 'e')) end);
  end loop;
  return v_out;
end $$;

-- Grammar: "Show my mistakes and the correct answers". Not while the lesson is homework that is still open.
create or replace function public.lesson_review(p_page text, p_keys jsonb) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not public.native_page_open(p_page) then
    raise exception 'The correct answers open after you hand in this homework.';
  end if;
  return coalesce((select jsonb_object_agg(k.value, jsonb_strip_nulls(jsonb_build_object('a', l.data -> k.value -> 'a' ->> 0, 'e', l.data -> k.value ->> 'e')))
    from public.lesson_answers l, jsonb_array_elements_text(p_keys) k
   where l.page_path = p_page and l.data ? k.value), '{}'::jsonb);
end $$;

-- Vocabulary: Check shows the right answer next to a wrong one, so the page asks for the answers of the questions the
-- student has answered: p_want = { "1.2": [0, 3], "2.1": "all" }.
create or replace function public.lesson_vocab(p_page text, p_want jsonb) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_data jsonb;
  v_out jsonb := '{}'::jsonb;
  r record;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select l.data into v_data from public.lesson_answers l where l.page_path = p_page;
  if v_data is null then raise exception 'This unit has no answers on the server yet.'; end if;
  for r in select key, value from jsonb_each(coalesce(p_want, '{}'::jsonb)) loop
    continue when not v_data ? r.key;
    v_out := v_out || jsonb_build_object(r.key,
      case when jsonb_typeof(r.value) = 'array'
           then coalesce((select jsonb_object_agg(i.value, v_data -> r.key -> i.value) from jsonb_array_elements_text(r.value) i where v_data -> r.key ? i.value), '{}'::jsonb)
           else v_data -> r.key end);
  end loop;
  return v_out;
end $$;

revoke all on function public.lesson_check(text, jsonb), public.lesson_review(text, jsonb), public.lesson_vocab(text, jsonb) from public, anon;
grant execute on function public.lesson_check(text, jsonb), public.lesson_review(text, jsonb), public.lesson_vocab(text, jsonb) to authenticated;

-- Extra tasks of the Intensive course: the page sends the answers and the server marks them, as with homework.
create or replace function public.pcourse_submit_extra_answers(p_extra uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_page text;
  m record;
  v_qs jsonb;
  v_pct integer;
begin
  select e.page_url into v_page from public.pcourse_extras e where e.id = p_extra and e.student_id = auth.uid();
  if v_page is null then raise exception 'This extra task is not on your list any more.'; end if;
  if length(coalesce(p_answers::text, '')) > 300000 then raise exception 'This is too long to hand in.'; end if;
  select * into m from public.hw_mark_page(v_page, coalesce(p_answers, '{}'::jsonb));
  if coalesce(m.max, 0) = 0 then raise exception 'This page has no answer key on the server yet.'; end if;
  v_pct := round(100.0 * m.score / m.max);
  if v_pct < 70 then
    raise exception 'You scored %. Homework is accepted from 70%%. Look at your answers again, change them and hand in when you reach 70%%.', v_pct || '%';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('n', n, 'ok', ok) order by n), '[]'::jsonb) into v_qs
    from (select x::integer as n, true as ok from jsonb_array_elements_text(m.right_keys) x where x ~ '^[0-9]{1,3}$'
          union all
          select x::integer, false from jsonb_array_elements_text(m.wrong_keys) x where x ~ '^[0-9]{1,3}$') q;
  return public.pcourse_submit_extra(p_extra, m.score, m.max, jsonb_build_object('answers', p_answers, 'qs', v_qs))
         || jsonb_build_object('score', m.score, 'max_score', m.max);
end $$;
revoke all on function public.pcourse_submit_extra_answers(uuid, jsonb) from public, anon;
grant execute on function public.pcourse_submit_extra_answers(uuid, jsonb) to authenticated;
