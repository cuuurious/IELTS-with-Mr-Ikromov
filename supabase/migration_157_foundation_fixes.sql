-- migration_157_foundation_fixes.sql (21 Dec 2026). Run in the Supabase SQL editor after migrations 152-156. Safe to run twice.
-- 1. An essay is never lost: after a page reload (or on another phone) the site finds the student's own essay timer by itself.
-- 2. If the AI could not mark a piece of work, sending it again marks THE SAME attempt. Before, the essay was stuck for good,
--    and a translation or script lost its "first attempt" points because of a site problem.
-- 3. Number answers: "321,000" = "321000" = "321 000"; "95%" = "95 percent" = "95"; a curly apostrophe = a straight one.
-- 4. The page shows the points that were really saved. Before, a late lesson (0 points) still showed points on the page.

create or replace function fcourse_norm(t text) returns text language sql immutable as $$
  select btrim(regexp_replace(regexp_replace(
           regexp_replace(
             regexp_replace(
               translate(lower(coalesce(t,'')), '’‘ʼʻ`´', ''''''''''''''),
               '(?<=[0-9])[, ](?=[0-9]{3}($|[^0-9]))', '', 'g'),
             '([0-9]) *(%|per ?cent\M)', '\1 ', 'g'),
           '[^a-z0-9'' ]+', ' ', 'g'), '\s+', ' ', 'g')) $$;

create or replace function fcourse_submit_ai(p_lesson int, p_kind text, p_part text, p_payload jsonb, p_run uuid default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); mode text; n int; aid uuid; r record; a record; already boolean; practice boolean:=false; unl uuid; first_try boolean; v_run uuid;
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_kind not in ('class','workbook') or not (p_part = any(fcourse_parts(p_kind))) then raise exception 'bad part'; end if;
  if not fcourse_lesson_usable(me, p_lesson) then raise exception 'This lesson is not open yet.'; end if;
  mode := fcourse_part_mode(p_kind, p_part);
  if mode not in ('ai_pct','ai_band','ai_free') then raise exception 'this part is not marked by the AI'; end if;
  if length(p_payload::text) > 200000 then raise exception 'too long'; end if;
  -- two clicks at the same moment wait for each other
  perform pg_advisory_xact_lock(hashtextextended(me::text||':'||p_lesson||':'||p_kind||':'||p_part, 0));

  if p_kind='workbook' and p_part='write' then
    if p_run is not null then
      select * into r from fcourse_essay_runs where id=p_run and student_id=me and lesson=p_lesson;
    else
      -- the page was reloaded: use the student's latest essay timer of this lesson
      select * into r from fcourse_essay_runs where student_id=me and lesson=p_lesson order by started_at desc limit 1;
    end if;
    if not found then raise exception 'Start the essay first.'; end if;
    v_run := r.id;
    if r.submitted_at is not null then
      -- sent before: give back the same attempt (marked: the saved result; not marked yet: it is marked now). The essay text never changes.
      select * into a from fcourse_attempts where id=r.attempt_id and student_id=me;
      if not found then raise exception 'This essay was already sent.'; end if;
      return jsonb_build_object('attempt', a.id, 'attempt_no', a.attempt_no, 'practice', a.practice, 'again', true);
    end if;
    -- NO early submit: the server checks the full time (3 s grace for the page clock)
    if now() < r.started_at + (r.minutes||' minutes')::interval - interval '3 seconds' then
      raise exception 'The essay can only be sent when the timer ends.';
    end if;
    update fcourse_essay_runs set submitted_at=now() where id=r.id;
  else
    -- the latest attempt was never marked (a site or AI problem): use it again, so nothing is lost and it still counts as the same attempt
    select * into a from fcourse_attempts where student_id=me and lesson=p_lesson and kind=p_kind and part=p_part order by attempt_no desc limit 1;
    if found and a.status in ('pending','failed_check') then
      if a.status='pending' and a.detail ? 'started_at' and (a.detail->>'started_at')::timestamptz > now() - interval '3 minutes' then
        return jsonb_build_object('attempt', a.id, 'attempt_no', a.attempt_no, 'practice', a.practice, 'again', true);  -- being marked right now
      end if;
      update fcourse_attempts set answers=p_payload, status='pending', detail=coalesce(detail,'{}'::jsonb) - 'started_at' - 'error' where id=a.id;
      return jsonb_build_object('attempt', a.id, 'attempt_no', a.attempt_no, 'practice', a.practice, 'again', true);
    end if;
  end if;

  already := exists(select 1 from fcourse_progress where student_id=me and lesson=p_lesson and kind=p_kind and p_part = any(parts));
  select id into unl from fcourse_retake_unlocks where student_id=me and lesson=p_lesson and kind=p_kind and part=p_part and used_at is null order by created_at limit 1;
  if already then practice := true; if unl is not null then update fcourse_retake_unlocks set used_at=now() where id=unl; end if; end if;
  -- translation: a retake after a pass never calls the AI (the page marks it itself and shows the model answer)
  if already and mode='ai_pct' then return jsonb_build_object('practice', true, 'ai', false); end if;

  select coalesce(max(attempt_no),0)+1 into n from fcourse_attempts where student_id=me and lesson=p_lesson and kind=p_kind and part=p_part;
  first_try := (n=1);
  insert into fcourse_attempts(student_id,lesson,kind,part,attempt_no,status,answers,is_first,practice,detail)
  values (me,p_lesson,p_kind,p_part,n,'pending',p_payload,first_try,practice, jsonb_build_object('run', v_run))
  returning id into aid;
  if v_run is not null then update fcourse_essay_runs set attempt_id=aid where id=v_run; end if;
  return jsonb_build_object('attempt', aid, 'attempt_no', n, 'practice', practice);
end $$;
revoke all on function fcourse_submit_ai(int,text,text,jsonb,uuid) from public, anon;
grant execute on function fcourse_submit_ai(int,text,text,jsonb,uuid) to authenticated;

-- the same two functions as before; only the 'points' in the answer changed (create or replace keeps who may call them)
create or replace function fcourse_score_part(p_lesson int, p_kind text, p_part text, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); mode text; k jsonb; it record; got text; sc numeric:=0; mx numeric:=0; pct numeric; spell numeric;
  n int; passed boolean; first_try boolean; already boolean; practice boolean:=false; unl uuid; missing text[]:='{}'; aid uuid;
  expl jsonb:='{}'::jsonb; pts int; arr jsonb; hit int; exam boolean;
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
      if exists(select 1 from jsonb_array_elements_text(it.v->'a') a where fcourse_norm(a) = fcourse_norm(got)) then sc := sc + 1; end if;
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
                            'explain', expl, 'practice', practice, 'points', coalesce((select f.points from fcourse_points f where f.student_id=me and f.lesson=p_lesson and f.kind=p_kind and f.part=p_part),0));
end $$;

create or replace function fcourse_set_ai_result(p_attempt uuid, p_band numeric, p_pct numeric, p_detail jsonb, p_spelling numeric default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare a record; mode text; v_pass boolean; pts int; already boolean;
begin
  if auth.role() <> 'service_role' and not is_teacher() then raise exception 'not allowed'; end if;
  select * into a from fcourse_attempts where id=p_attempt for update;
  if not found then raise exception 'unknown attempt'; end if;
  mode := fcourse_part_mode(a.kind, a.part);
  already := exists(select 1 from fcourse_progress where student_id=a.student_id and lesson=a.lesson and kind=a.kind and a.part = any(parts));
  if mode = 'ai_band' then v_pass := p_band >= 6.0;
  elsif mode = 'ai_pct' then v_pass := fcourse_pct_pass(p_pct, 100);
  else v_pass := true; end if;        -- Ideas talk: no pass mark
  update fcourse_attempts set status='marked', band=p_band, pct=p_pct, score=p_pct, max_score=case when p_pct is null then null else 100 end,
         spelling_pct=p_spelling, passed=v_pass, detail=coalesce(detail,'{}'::jsonb) || coalesce(p_detail,'{}'::jsonb), marked_at=now()
   where id=p_attempt;
  if v_pass and not already then
    pts := case mode
      when 'ai_band' then fcourse_band_points(p_band)                         -- from the PASSING attempt
      when 'ai_free' then fcourse_art_points(p_band)
      else case when a.is_first then fcourse_pct_points(p_pct) else 0 end end; -- translation: first attempt only
    perform fcourse_finish_part(a.student_id, a.lesson, a.kind, a.part, pts, case when mode='ai_pct' then 'first attempt' else 'passing attempt' end);
  end if;
  return jsonb_build_object('passed', v_pass, 'band', p_band, 'pct', p_pct, 'points', coalesce((select f.points from fcourse_points f where f.student_id=a.student_id and f.lesson=a.lesson and f.kind=a.kind and f.part=a.part),0));
end $$;

-- check: select fcourse_norm('321,000'), fcourse_norm('95 per cent'), fcourse_norm('it’s');   -- expect 321000 | 95 | it's
