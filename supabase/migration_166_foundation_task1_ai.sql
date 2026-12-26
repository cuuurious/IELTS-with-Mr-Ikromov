-- migration_166_foundation_task1_ai.sql  (2026-12-26; sent by the teacher as migration_157_task1_ai.sql, renumbered because 157 is taken)
-- Foundation course, Writing Task 1 marked by the AI.
--   workbook  't1'      the whole Task 1 report (20 minutes): marked like the essay: a band, pass 6.0, points = the band
--   class     't1intro' the Step 1 introduction box:  AI pass/fail check (any correct wording passes): 5 points on the first try, 3 later
--   class     't1ov'    the Step 1 overview box:      same
-- These three parts are EXTRA: the lesson is finished by the same parts as before (fcourse_parts is not changed),
-- the lesson percentage is not changed (fcourse_lesson_pct has its own fixed list).
-- Run this file first, then the 4 seed files (seed157_task1_keys_1.sql ... _4.sql), then deploy the edge function.
-- Safe to run twice.

create or replace function fcourse_task1_part(p_kind text, p_part text) returns boolean
language sql immutable as $$
  select (p_kind = 'workbook' and p_part = 't1') or (p_kind = 'class' and p_part in ('t1intro','t1ov'))
$$;

create or replace function fcourse_part_mode(p_kind text, p_part text) returns text language sql immutable as $$
  select case
    when p_part in ('listen','read','lb_listen','lb_read','lab') then 'pct'
    when p_part = 'write' and p_kind = 'class' then 'pct'
    when p_part = 'script' then 'ai_pct'
    when p_part = 'translation' then 'ai_pct'
    when p_part = 'art' then 'ai_free'
    when p_part in ('t1intro','t1ov') then 'ai_check'   -- Task 1 introduction / overview: AI pass or fail
    else 'ai_band' end $$;                              -- includes workbook 't1'

CREATE OR REPLACE FUNCTION public.fcourse_submit_ai(p_lesson integer, p_kind text, p_part text, p_payload jsonb, p_run uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); mode text; n int; aid uuid; r record; a record; already boolean; practice boolean:=false; unl uuid; first_try boolean; v_run uuid; today_n int; cap int;
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_kind not in ('class','workbook') or not (p_part = any(fcourse_parts(p_kind)) or fcourse_task1_part(p_kind, p_part)) then raise exception 'bad part'; end if;
  if not fcourse_lesson_usable(me, p_lesson) then raise exception 'This lesson is not open yet.'; end if;
  mode := fcourse_part_mode(p_kind, p_part);
  if mode not in ('ai_pct','ai_band','ai_free','ai_check') then raise exception 'this part is not marked by the AI'; end if;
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

  -- Task 1: a limit per day, so one student cannot run up the AI cost (6 reports, 15 introduction/overview checks, per lesson)
  if fcourse_task1_part(p_kind, p_part) and not practice then
    cap := case when p_part = 't1' then 6 else 15 end;
    select count(*) into today_n from fcourse_attempts
     where student_id=me and lesson=p_lesson and kind=p_kind and part=p_part
       and (created_at at time zone 'Asia/Tashkent')::date = (now() at time zone 'Asia/Tashkent')::date;
    if today_n >= cap then raise exception 'You have used all tries for this part today. Try again tomorrow.'; end if;
  end if;

  select coalesce(max(attempt_no),0)+1 into n from fcourse_attempts where student_id=me and lesson=p_lesson and kind=p_kind and part=p_part;
  first_try := (n=1);
  insert into fcourse_attempts(student_id,lesson,kind,part,attempt_no,status,answers,is_first,practice,detail)
  values (me,p_lesson,p_kind,p_part,n,'pending',p_payload,first_try,practice, jsonb_build_object('run', v_run))
  returning id into aid;
  if v_run is not null then update fcourse_essay_runs set attempt_id=aid where id=v_run; end if;
  return jsonb_build_object('attempt', aid, 'attempt_no', n, 'practice', practice);
end $function$;

CREATE OR REPLACE FUNCTION public.fcourse_set_ai_result(p_attempt uuid, p_band numeric, p_pct numeric, p_detail jsonb, p_spelling numeric DEFAULT NULL::numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a record; mode text; v_pass boolean; pts int; already boolean;
begin
  if auth.role() <> 'service_role' and not is_teacher() then raise exception 'not allowed'; end if;
  select * into a from fcourse_attempts where id=p_attempt for update;
  if not found then raise exception 'unknown attempt'; end if;
  mode := fcourse_part_mode(a.kind, a.part);
  already := exists(select 1 from fcourse_progress where student_id=a.student_id and lesson=a.lesson and kind=a.kind and a.part = any(parts));
  if mode = 'ai_band' then v_pass := p_band >= 6.0;
  elsif mode = 'ai_pct' then v_pass := fcourse_pct_pass(p_pct, 100);
  elsif mode = 'ai_check' then v_pass := coalesce(p_pct,0) >= 70;      -- Task 1 introduction / overview
  else v_pass := true; end if;        -- Ideas talk: no pass mark
  update fcourse_attempts set status='marked', band=p_band, pct=p_pct, score=p_pct, max_score=case when p_pct is null then null else 100 end,
         spelling_pct=p_spelling, passed=v_pass, detail=coalesce(detail,'{}'::jsonb) || coalesce(p_detail,'{}'::jsonb), marked_at=now()
   where id=p_attempt;
  if v_pass and not already then
    pts := case mode
      when 'ai_band' then fcourse_band_points(p_band)                         -- from the PASSING attempt
      when 'ai_free' then fcourse_art_points(p_band)
      when 'ai_check' then case when a.is_first then 5 else 3 end              -- introduction / overview: 5 on the first try, 3 after
      else case when a.is_first then fcourse_pct_points(p_pct) else 0 end end; -- translation: first attempt only
    perform fcourse_finish_part(a.student_id, a.lesson, a.kind, a.part, pts, case when mode='ai_pct' then 'first attempt' else 'passing attempt' end);
  end if;
  return jsonb_build_object('passed', v_pass, 'band', p_band, 'pct', p_pct, 'points', coalesce((select f.points from fcourse_points f where f.student_id=a.student_id and f.lesson=a.lesson and f.kind=a.kind and f.part=a.part),0));
end $function$;

-- check (read-only), expect: ai_band, ai_check, ai_check, true
-- select fcourse_part_mode('workbook','t1'), fcourse_part_mode('class','t1intro'), fcourse_part_mode('class','t1ov'), fcourse_task1_part('class','t1ov');
