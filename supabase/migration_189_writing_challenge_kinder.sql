-- migration_189_writing_challenge_kinder.sql  (30 Dec 2026, Jasur: "can we do that without connecting to AI?")
-- The Foundation "Writing challenge" (class part 'write') only accepted an exact match with 1-2 sample sentences.
-- 1. Small spelling slips count as right in the Writing challenge: exactly one word differs, that word has
--    5+ letters, the two spellings are one letter apart (wrong, missing, extra or two swapped letters), and the
--    difference is NOT grammar (an ending added or left out: -s, -es, -d, -ed, -er, -est, -ly ...; a possessive
--    apostrophe; a changed or doubled vowel as in become/became, choose/chose) and NOT a known confusable pair
--    (affect/effect, quite/quiet ...). Numbers are never forgiven. A pass lists the slips so the student sees them.
-- 2. The teacher's "Accept answers" list: fcourse_accepted holds extra answers the teacher ticked for one question.
--    They count as right in every part that is marked by keys (not only the Writing challenge), from now on.
--    Earlier attempts are NOT re-marked by this migration.
-- 3. fcourse_common_wrong: for the teacher, the wrong answers students typed most often for one part.
-- Nothing here changes a mark that students already have.

create table if not exists public.fcourse_accepted (
  lesson int not null,
  kind text not null,
  part text not null,
  item text not null,
  answer_norm text not null,
  answer text not null,
  added_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (lesson, kind, part, item, answer_norm)
);
alter table public.fcourse_accepted enable row level security;
drop policy if exists fca_teacher_read on public.fcourse_accepted;
create policy fca_teacher_read on public.fcourse_accepted for select to authenticated using (is_teacher());
revoke all on public.fcourse_accepted from anon, authenticated;
grant select on public.fcourse_accepted to authenticated;

-- Optimal string alignment distance (Levenshtein + swapped neighbours). Only called on single words.
create or replace function public.fcourse_osa(a text, b text)
returns int language plpgsql immutable set search_path to 'public' as $$
declare la int := length(a); lb int := length(b); w int := length(b) + 1; d int[]; i int; j int; c int;
begin
  if a = b then return 0; end if;
  if abs(la - lb) > 1 then return 2; end if;
  d := array_fill(0, array[(la + 1) * (lb + 1)]);
  for i in 0..la loop d[i * w + 1] := i; end loop;
  for j in 0..lb loop d[j + 1] := j; end loop;
  for i in 1..la loop
    for j in 1..lb loop
      c := case when substr(a, i, 1) = substr(b, j, 1) then 0 else 1 end;
      d[i * w + j + 1] := least(d[(i - 1) * w + j + 1] + 1, d[i * w + j] + 1, d[(i - 1) * w + j] + c);
      if i > 1 and j > 1 and substr(a, i, 1) = substr(b, j - 1, 1) and substr(a, i - 1, 1) = substr(b, j, 1) then
        d[i * w + j + 1] := least(d[i * w + j + 1], d[(i - 2) * w + j - 1] + 1);
      end if;
    end loop;
  end loop;
  return d[la * w + lb + 1];
end $$;

-- Is "got" the key sentence with one small spelling slip?
create or replace function public.fcourse_near(p_key text, p_got text)
returns boolean language plpgsql immutable set search_path to 'public' as $$
declare ka text[] := string_to_array(fcourse_norm(p_key), ' '); ga text[] := string_to_array(fcourse_norm(p_got), ' ');
  diff int := 0; x text; y text; s text; l text; i int;
  confusable text[] := array['affect|effect','accept|except','advice|advise','practice|practise','quite|quiet','loose|lose',
    'desert|dessert','principal|principle','complement|compliment','stationary|stationery','later|latter','adapt|adopt',
    'economic|economical','lightening|lightning','weather|whether','breath|breathe','cloth|clothe','dairy|diary','angel|angle',
    'device|devise','costume|custom','moral|morale','personal|personnel','sights|sites','their|there','three|there','where|were'];
begin
  if ka is null or ga is null or coalesce(array_length(ka, 1), 0) = 0 or array_length(ka, 1) <> coalesce(array_length(ga, 1), 0) then return false; end if;
  for i in 1..array_length(ka, 1) loop
    if ka[i] <> ga[i] then diff := diff + 1; x := ka[i]; y := ga[i]; end if;
  end loop;
  if diff <> 1 then return false; end if;
  if length(x) < 5 or x ~ '[0-9]' or y ~ '[0-9]' then return false; end if;
  if (x || '|' || y) = any(confusable) or (y || '|' || x) = any(confusable) then return false; end if;
  if fcourse_osa(x, y) > 1 then return false; end if;
  -- Grammar is the point of the exercise, never a spelling slip:
  -- an ending added or left out (member/members, introduce/introduced, employee/employees, cheap/cheaper)
  s := case when length(x) <= length(y) then x else y end;
  l := case when length(x) <= length(y) then y else x end;
  if left(l, length(s)) = s and substr(l, length(s) + 1) in ('s', 'es', 'd', 'ed', 'r', 'er', 'st', 'est', 'ly', 'y', 'n', 'en') then return false; end if;
  -- the apostrophe of a possessive (mother's / mothers')
  if replace(x, '''', '') = replace(y, '''', '') then return false; end if;
  if (x || y) ~ '''' and regexp_replace(x, '''?s?''?$', '') = regexp_replace(y, '''?s?''?$', '') then return false; end if;
  -- a changed vowel (become/became, sing/sang) or a doubled vowel (choose/chose, feel/fel)
  if length(x) = length(y) then
    for i in 1..length(x) loop
      if substr(x, i, 1) <> substr(y, i, 1) then
        if substr(x, i, 1) ~ '[aeiou]' and substr(y, i, 1) ~ '[aeiou]' and substr(x, i + 1) = substr(y, i + 1) then return false; end if;
        exit;
      end if;
    end loop;
  else
    for i in 1..length(l) loop
      if left(l, i - 1) || substr(l, i + 1) = s then
        if substr(l, i, 1) ~ '[aeiou]' and (substr(l, i - 1, 1) = substr(l, i, 1) or substr(l, i + 1, 1) = substr(l, i, 1)) then return false; end if;
      end if;
    end loop;
  end if;
  return true;
end $$;

-- The marking: the same as before, plus the teacher's accepted answers and (Writing challenge only) spelling slips.
create or replace function public.fcourse_score_part(p_lesson integer, p_kind text, p_part text, p_answers jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); mode text; k jsonb; it record; got text; sc numeric:=0; mx numeric:=0; pct numeric; spell numeric;
  n int; passed boolean; first_try boolean; already boolean; practice boolean:=false; unl uuid; missing text[]:='{}'; aid uuid;
  expl jsonb:='{}'::jsonb; pts int; arr jsonb; hit int; exam boolean; slips text[] := '{}';
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_kind not in ('class','workbook') or not (p_part = any(fcourse_parts(p_kind))) then raise exception 'bad part'; end if;
  exam := p_part in ('listen','read');
  if not fcourse_lesson_usable(me, p_lesson) then raise exception 'This lesson is not open yet.'; end if;
  mode := fcourse_part_mode(p_kind, p_part);
  if mode not in ('pct','script') then raise exception 'this part is marked by the AI'; end if;
  select keys into k from fcourse_keys where lesson=p_lesson and kind=p_kind and part=p_part;
  if k is null then raise exception 'The answers of this part are not uploaded yet.'; end if;

  already := exists(select 1 from fcourse_progress where student_id=me and lesson=p_lesson and kind=p_kind and p_part = any(parts));
  select id into unl from fcourse_retake_unlocks where student_id=me and lesson=p_lesson and kind=p_kind and part=p_part and used_at is null order by created_at limit 1;
  if already and unl is null then
    -- retake after a pass: practice only (no points). Allowed freely, never changes the first attempt.
    practice := true;
  elsif already then practice := true; update fcourse_retake_unlocks set used_at=now() where id=unl; end if;

  if mode = 'pct' then
    for it in select key as id, value as v from jsonb_each(k->'items') loop
      mx := mx + 1;
      if it.v ? 'pick' then
        -- "choose TWO letters": the answers of the group g arrive as an array under "p<g>"; question number idx is right when more than idx picks are correct
        arr := p_answers -> ('p' || (it.v->'pick'->>'g'));
        if jsonb_typeof(arr) <> 'array' then arr := '[]'::jsonb; end if;
        if jsonb_array_length(arr) <= (it.v->'pick'->>'idx')::int then
          if not exam then missing := missing || it.id; end if;
        else
          hit := (select count(*) from jsonb_array_elements_text(arr) x where exists(select 1 from jsonb_array_elements_text(it.v->'a') a where upper(btrim(a)) = upper(btrim(x))));
          if hit > (it.v->'pick'->>'idx')::int then sc := sc + 1; end if;
        end if;
        continue;
      end if;
      got := p_answers ->> it.id;
      if got is null or btrim(got) = '' then
        if not exam then missing := missing || it.id; end if;   -- the two exams may be handed in with blanks (time is up): a blank is simply wrong
        continue;
      end if;
      if exists(select 1 from jsonb_array_elements_text(it.v->'a') a where fcourse_norm(a) = fcourse_norm(got))
         or exists(select 1 from fcourse_accepted x where x.lesson=p_lesson and x.kind=p_kind and x.part=p_part and x.item=it.id and x.answer_norm=fcourse_norm(got)) then
        sc := sc + 1;
      elsif p_part = 'write' and exists(select 1 from jsonb_array_elements_text(it.v->'a') a where fcourse_near(a, got)) then
        sc := sc + 1; slips := slips || it.id;   -- 189: one small spelling slip in the Writing challenge
      end if;
      if it.v ? 'why' then expl := expl || jsonb_build_object(it.id, it.v->'why'); end if;
    end loop;
    if array_length(missing,1) > 0 then
      raise exception 'Answer every question first. Missing: %', array_to_string(missing, ', ');
    end if;
    pct := round(100.0 * sc / nullif(mx,0), 2);
    passed := fcourse_pct_pass(sc, mx);
  else  -- script
    if btrim(coalesce(p_answers->>'text','')) = '' then raise exception 'Write the script first.'; end if;
    select m.acc, m.spell into pct, spell from fcourse_script_marks(k->>'script', p_answers->>'text') m;
    sc := pct; mx := 100; passed := fcourse_pct_pass(pct, 100);
  end if;

  select coalesce(max(attempt_no),0)+1 into n from fcourse_attempts where student_id=me and lesson=p_lesson and kind=p_kind and part=p_part;
  first_try := (n = 1);
  insert into fcourse_attempts(student_id,lesson,kind,part,attempt_no,answers,score,max_score,pct,spelling_pct,passed,is_first,practice,marked_at)
  values (me,p_lesson,p_kind,p_part,n,p_answers,sc,mx,pct,spell,passed,first_try,practice,now()) returning id into aid;

  if passed and not already then
    -- points: first attempt only (a later pass by retry gives none)
    pts := case when first_try then fcourse_pct_points(pct) else 0 end;
    perform fcourse_finish_part(me, p_lesson, p_kind, p_part, pts, 'first attempt');
  end if;

  -- below the pass mark: only "Not passed". After a pass: the score and the explanations.
  if not passed then
    return jsonb_build_object('passed', false, 'pct', pct, 'score', sc, 'max', mx, 'pass_mark', 71, 'attempt', n);   -- a failed attempt shows only the result ("4 out of 10"): never which questions were wrong, never answers or explanations; retry at once, no points on a retry
  end if;
  return jsonb_build_object('passed', true, 'pct', pct, 'score', sc, 'max', mx, 'attempt', n, 'spelling_pct', spell,
                            'explain', expl, 'practice', practice, 'slips', to_jsonb(slips),
                            'points', coalesce((select f.points from fcourse_points f where f.student_id=me and f.lesson=p_lesson and f.kind=p_kind and f.part=p_part),0));
end $function$;

-- For the teacher: the wrong answers typed most often for one part (last 90 days), with the right answers beside them.
create or replace function public.fcourse_common_wrong(p_lesson int, p_kind text, p_part text)
returns table(item text, answer text, students int, tries int, keys jsonb)
language plpgsql stable security definer set search_path to 'public' as $$
declare k jsonb;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  select f.keys into k from fcourse_keys f where f.lesson=p_lesson and f.kind=p_kind and f.part=p_part;
  if k is null then return; end if;
  return query
  with typed as (
    select a.student_id, e.key as item, e.value #>> '{}' as got
    from fcourse_attempts a, jsonb_each(a.answers) e
    where a.lesson=p_lesson and a.kind=p_kind and a.part=p_part and a.marked_at > now() - interval '90 days'
      and jsonb_typeof(e.value) = 'string' and btrim(e.value #>> '{}') <> '' and k->'items' ? e.key
  ), wrong as (
    select t.* from typed t
    where not exists(select 1 from jsonb_array_elements_text(k->'items'->t.item->'a') a where fcourse_norm(a) = fcourse_norm(t.got))
      and not exists(select 1 from fcourse_accepted x where x.lesson=p_lesson and x.kind=p_kind and x.part=p_part and x.item=t.item and x.answer_norm=fcourse_norm(t.got))
      and not (p_part = 'write' and exists(select 1 from jsonb_array_elements_text(k->'items'->t.item->'a') a where fcourse_near(a, t.got)))
  )
  select w.item, min(w.got), count(distinct w.student_id)::int, count(*)::int, k->'items'->w.item->'a'
  from wrong w group by w.item, fcourse_norm(w.got)
  having count(distinct w.student_id) >= 1
  order by count(distinct w.student_id) desc, count(*) desc
  limit 300;
end $$;

-- For the teacher: accept (or take back) one answer for one question.
create or replace function public.fcourse_accept_answer(p_lesson int, p_kind text, p_part text, p_item text, p_answer text, p_on boolean default true)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  if btrim(coalesce(p_answer, '')) = '' or fcourse_norm(p_answer) = '' then raise exception 'empty answer'; end if;
  if p_on then
    insert into fcourse_accepted(lesson, kind, part, item, answer_norm, answer)
    values (p_lesson, p_kind, p_part, p_item, fcourse_norm(p_answer), btrim(p_answer)) on conflict do nothing;
  else
    delete from fcourse_accepted where lesson=p_lesson and kind=p_kind and part=p_part and item=p_item and answer_norm=fcourse_norm(p_answer);
  end if;
  return p_on;
end $$;

revoke all on function public.fcourse_osa(text, text), public.fcourse_near(text, text) from public, anon;
revoke all on function public.fcourse_common_wrong(int, text, text), public.fcourse_accept_answer(int, text, text, text, text, boolean) from public, anon;
grant execute on function public.fcourse_common_wrong(int, text, text), public.fcourse_accept_answer(int, text, text, text, text, boolean) to authenticated;
grant execute on function public.fcourse_osa(text, text), public.fcourse_near(text, text) to authenticated;
