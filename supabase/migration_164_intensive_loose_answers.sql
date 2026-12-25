-- migration 164 (2026-12-25): Intensive course (Practice Book) Reading/Listening marking accepts correct answers written
-- a little differently, the same rule as the fixed Listening pages (Mavluda, 25 Dec): phone/card numbers with or without
-- spaces or hyphens, postcodes with or without the space, times with or without a.m./p.m./o'clock and 4:30 = 4.30,
-- 3,000 = 3000, £115 = 115, 25% = 25, an article at the start. It is tried only after the normal check fails, and a
-- wrong digit is still wrong (5.96 is not 596, 12 is not 21, "2 minutes" is not "2"). Existing results are not changed.

-- Found while testing: the normal check removed every dot, so 596 was accepted for 5.96. A dot between two digits is
-- now kept (2.5 stays 2.5); every other dot is still ignored (U.S. = US, a final full stop does not matter).
create or replace function public.pcourse_norm(s text) returns text
language sql immutable set search_path=public as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    translate(lower(coalesce(s, '')), '’‘', ''''''), '(\d),(\d)', '\1\2', 'g'), '[-–—]', ' ', 'g'),
    '(?<!\d)\.|\.(?!\d)|[,;:!?"“”]', '', 'g'), '\s+', ' ', 'g'))
$$;

create or replace function public.pcourse_loose(s text) returns text
language plpgsql immutable set search_path=public as $$
declare t text; d text;
begin
  t := translate(lower(coalesce(s, '')), '’‘', '''''');
  t := regexp_replace(t, '\([^)]*\)', ' ', 'g');
  t := regexp_replace(t, '[£$€]', '', 'g');
  t := regexp_replace(t, '(\d)\s*(%|per ?cent\M)', '\1', 'g');
  t := regexp_replace(t, '\m[ap]\.?\s?m\M\.?', ' ', 'g');
  t := regexp_replace(t, '\mo''?clock\M', ' ', 'g');
  t := regexp_replace(t, '(\d):(\d)', '\1.\2', 'g');
  t := regexp_replace(t, '(\d),(?=\d{3}\M)', '\1', 'g');
  d := regexp_replace(t, '\D', '', 'g');
  if btrim(t) ~ '^[0-9\s().+\-–—]+$' and length(d) >= 6 then return d; end if;
  t := regexp_replace(t, '(\d)\.(?=\d)', E'\\1\x01', 'g');
  t := regexp_replace(t, '[-–—]', ' ', 'g');
  t := regexp_replace(t, '[.,;:!?"“”]+', '', 'g');
  t := replace(t, E'\x01', '.');
  t := btrim(regexp_replace(t, '\s+', ' ', 'g'));
  t := regexp_replace(t, '^(a|an|the)\s+', '');
  if t ~ '\d' then t := replace(t, ' ', ''); end if;
  return t;
end $$;
CREATE OR REPLACE FUNCTION public.pcourse_mark(c jsonb, p_answers jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare key jsonb := c->'key'; either jsonb := coalesce(c->'either', '[]'::jsonb); grp jsonb; sel jsonb; want text[]; q integer; idx integer; hits integer; n integer := 0; ok boolean; a text; marks jsonb := '{}'::jsonb;
begin
  for q in 1..40 loop
    grp := (select g from jsonb_array_elements(either) g where g @> to_jsonb(q) limit 1);
    if grp is not null then
      want := array(select public.pcourse_norm(key->x->>0) from jsonb_array_elements_text(grp) x);
      idx := (select o::integer - 1 from jsonb_array_elements_text(grp) with ordinality t(x, o) where x::integer = q);
      sel := p_answers->(q::text);
      hits := 0;
      if jsonb_typeof(sel) = 'array' and jsonb_array_length(sel) <= jsonb_array_length(grp) then
        hits := (select count(distinct public.pcourse_norm(v)) from jsonb_array_elements_text(sel) v where public.pcourse_norm(v) = any (want));
      end if;
      ok := idx < hits;
    else
      a := public.pcourse_norm(p_answers->>(q::text));
      ok := a <> '' and exists (select 1 from jsonb_array_elements_text(coalesce(key->(q::text), '[]'::jsonb)) k where public.pcourse_norm(k) = a or (public.pcourse_loose(p_answers->>(q::text)) <> '' and public.pcourse_loose(k) = public.pcourse_loose(p_answers->>(q::text))));
    end if;
    if ok then n := n + 1; end if;
    marks := marks || jsonb_build_object(q::text, ok);
  end loop;
  return jsonb_build_object('score', n, 'marks', marks);
end
$function$

;
-- next
CREATE OR REPLACE FUNCTION public.pcourse_submit_test(p_step uuid, p_part text, p_answers jsonb, p_info jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  uid uuid := auth.uid();
  c jsonb; key jsonb; either jsonb; grp jsonb; sel jsonb; want text[];
  q integer; idx integer; hits integer; n integer := 0; ok boolean; a text; marks jsonb := '{}'::jsonb;
  att integer; row public.pcourse_results%rowtype;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if p_part not in ('reading','listening') then raise exception 'bad part'; end if;
  if not public.pcourse_step_is_open(uid, p_step) then raise exception 'lesson is locked'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 20000 then raise exception 'bad answers'; end if;
  c := public.pcourse_open_part(p_step, p_part);
  if c is null or c->'key' is null then raise exception 'the answers of this lesson are not uploaded yet'; end if;
  key := c->'key'; either := coalesce(c->'either', '[]'::jsonb);
  for q in 1..40 loop
    grp := (select g from jsonb_array_elements(either) g where g @> to_jsonb(q) limit 1);
    if grp is not null then
      want := array(select public.pcourse_norm(key->x->>0) from jsonb_array_elements_text(grp) x);
      idx := (select o::integer - 1 from jsonb_array_elements_text(grp) with ordinality t(x, o) where x::integer = q);
      sel := p_answers->(q::text);
      hits := 0;
      if jsonb_typeof(sel) = 'array' and jsonb_array_length(sel) <= jsonb_array_length(grp) then
        hits := (select count(distinct public.pcourse_norm(v)) from jsonb_array_elements_text(sel) v where public.pcourse_norm(v) = any (want));
      end if;
      ok := idx < hits;
    else
      a := public.pcourse_norm(p_answers->>(q::text));
      ok := a <> '' and exists (select 1 from jsonb_array_elements_text(coalesce(key->(q::text), '[]'::jsonb)) k where public.pcourse_norm(k) = a or (public.pcourse_loose(p_answers->>(q::text)) <> '' and public.pcourse_loose(k) = public.pcourse_loose(p_answers->>(q::text))));
    end if;
    if ok then n := n + 1; end if;
    marks := marks || jsonb_build_object(q::text, ok);
  end loop;
  perform 1 from public.pcourse_enrolments where student_id = uid for update;   -- two quick taps cannot get the same attempt number
  att := (select coalesce(max(attempt_no), 0) + 1 from public.pcourse_results where student_id = uid and step_id = p_step and part = p_part);
  insert into public.pcourse_results (student_id, step_id, part, attempt_no, score, max_score, band, results)
  values (uid, p_step, p_part, att, n, 40, public.pcourse_band(p_part, n),
          jsonb_build_object('answers', p_answers, 'marks', marks, 'info', case when length(coalesce(p_info, '{}'::jsonb)::text) < 2000 then p_info else '{}'::jsonb end))
  returning * into row;
  insert into public.pcourse_progress (student_id, step_id) values (uid, p_step) on conflict do nothing;
  return jsonb_build_object('attempt_no', att, 'score', n, 'band', row.band, 'unlock', c);
end
$function$

;
revoke execute on function public.pcourse_loose(text) from public, anon;
grant execute on function public.pcourse_loose(text) to authenticated;
