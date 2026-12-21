-- migration_153_foundation_course.sql  (run AFTER migration_152_foundation_schedule.sql, in the Supabase SQL editor, after a backup)
-- Foundation course core: 36 lessons, per-student saved pages, server-side marking, points, results, certificates data,
-- recordings, essay runs, Telegram link. Decisions of 20 Dec 2026 (see the master spec). Safe to run twice.
-- Students never read answer keys. Every student write goes through a function below.

-- ---------- tables ----------
create table if not exists fcourse_lessons(
  position int primary key check (position between 1 and 36),
  month int not null generated always as ((position - 1) / 12 + 1) stored,
  title text not null,
  has_class_file boolean not null default false,
  has_workbook_file boolean not null default false,
  has_deck boolean not null default false,
  class_audio_count int not null default 0,
  workbook_audio_count int not null default 0
);
insert into fcourse_lessons(position,title) select g,'Lesson '||g from generate_series(1,36) g on conflict do nothing;

-- the page's saved object (state) per student, lesson and kind. 'parts' is written ONLY by the server (marking functions).
create table if not exists fcourse_progress(
  student_id uuid not null references profiles(id) on delete cascade,
  lesson int not null references fcourse_lessons(position),
  kind text not null check (kind in ('class','workbook')),
  state jsonb not null default '{}'::jsonb check (length(state::text) <= 250000),
  parts text[] not null default '{}',
  rev int not null default 0,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (student_id, lesson, kind)
);

-- answer keys: NO policy for students at all
create table if not exists fcourse_keys(
  lesson int not null references fcourse_lessons(position),
  kind text not null check (kind in ('class','workbook')),
  part text not null,
  keys jsonb not null,   -- {"items":{"<id>":{"a":["accepted","variants"],"why":"explanation"}}}  or {"script":"full text"}
  primary key (lesson, kind, part)
);

-- every marked attempt
create table if not exists fcourse_attempts(
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  lesson int not null references fcourse_lessons(position),
  kind text not null check (kind in ('class','workbook')),
  part text not null,
  attempt_no int not null,
  status text not null default 'marked' check (status in ('pending','marked','failed_check')),
  answers jsonb,
  score numeric, max_score numeric, pct numeric,
  spelling_pct numeric,
  band numeric,
  passed boolean,
  is_first boolean not null default false,
  practice boolean not null default false,        -- after a pass or after a teacher unlock: no points
  detail jsonb,                                   -- AI feedback, per-sentence marks, recording paths
  created_at timestamptz not null default now(),
  marked_at timestamptz,
  unique (student_id, lesson, kind, part, attempt_no)
);
create index if not exists fcourse_attempts_lookup on fcourse_attempts(student_id, lesson, kind, part);

create table if not exists fcourse_points(
  student_id uuid not null references profiles(id) on delete cascade,
  lesson int not null references fcourse_lessons(position),
  kind text not null,
  part text not null,
  points int not null check (points >= 0),
  reason text,
  created_at timestamptz not null default now(),
  primary key (student_id, lesson, kind, part)
);

-- teacher unlocks a retake after a pass: practice only
create table if not exists fcourse_retake_unlocks(
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  lesson int not null, kind text not null, part text not null,
  unlocked_by uuid, created_at timestamptz not null default now(), used_at timestamptz
);

-- Workbook essay: the SERVER keeps the start time. 3 starts per lesson per day (Tashkent day).
create table if not exists fcourse_essay_runs(
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  lesson int not null,
  started_at timestamptz not null default now(),
  run_day date not null default ((now() at time zone 'Asia/Tashkent')::date),
  minutes int not null default 50,
  submitted_at timestamptz,
  attempt_id uuid
);

-- recordings (audio files live in the private bucket 'fcourse-rec'); kept until 3 months after the course end
create table if not exists fcourse_recordings(
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  lesson int not null, kind text not null, part text not null, clip text not null,
  path text not null unique,
  attempt_id uuid,
  created_at timestamptz not null default now(),
  delete_after date
);

create table if not exists fcourse_telegram(
  student_id uuid primary key references profiles(id) on delete cascade,
  chat_id bigint not null,
  linked_at timestamptz not null default now()
);
create table if not exists fcourse_telegram_tokens(
  token text primary key,
  student_id uuid not null references profiles(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);

-- ---------- small helpers ----------
create or replace function fcourse_parts(p_kind text) returns text[] language sql immutable as $$
  select case p_kind
    when 'class' then array['listen','read','lb_listen','lb_read','translation','script','art','write','speak']
    else array['listen','read','lb_listen','lb_read','translation','script','lab','write','speak'] end $$;

-- how a part is marked: 'pct' (answers against keys), 'script' (word accuracy), 'ai_pct' (translation), 'ai_band' (essay, speak), 'ai_free' (Ideas talk, no pass mark)
create or replace function fcourse_part_mode(p_kind text, p_part text) returns text language sql immutable as $$
  select case
    when p_part in ('listen','read','lb_listen','lb_read','lab') then 'pct'
    when p_part = 'write' and p_kind = 'class' then 'pct'
    when p_part = 'script' then 'ai_pct'   -- marked by the site with the SAME code as the page (ai-grading fcourse_trs.ts); 71% pass, first attempt gives points
    when p_part = 'translation' then 'ai_pct'
    when p_part = 'art' then 'ai_free'
    else 'ai_band' end $$;     -- workbook write (Essay), speak

create or replace function fcourse_norm(t text) returns text language sql immutable as $$
  select btrim(regexp_replace(regexp_replace(lower(coalesce(t,'')), '[^a-z0-9'' ]+', ' ', 'g'), '\s+', ' ', 'g')) $$;

create or replace function fcourse_month_of(p_lesson int) returns int language sql immutable as $$ select (p_lesson-1)/12+1 $$;

-- 71% exactly: 28/40 fails, 29/40 passes
create or replace function fcourse_pct_pass(p_score numeric, p_max numeric) returns boolean language sql immutable as $$
  select p_max > 0 and p_score * 100 >= 71 * p_max $$;

-- points for a percentage part: accuracy x 20, rounded (script: decided; the same scale is used for the other % parts, change here if needed)
create or replace function fcourse_pct_points(p_pct numeric) returns int language sql immutable as $$
  select round(p_pct * 20 / 100.0)::int $$;
-- Ideas talk: 3 to 10 points from the band (band 4.0 = 3 ... band 7.5 = 10)
create or replace function fcourse_art_points(p_band numeric) returns int language sql immutable as $$
  select least(10, greatest(3, round((p_band - 4) * 2)::int + 3)) $$;
-- Speaking and Essay: points = the band rounded, from the PASSING attempt
create or replace function fcourse_band_points(p_band numeric) returns int language sql immutable as $$
  select round(p_band)::int $$;

-- Script writing marks: word accuracy (longest common run of words) and spelling (words that exist in the script)
create or replace function fcourse_script_marks(p_ref text, p_typed text, out acc numeric, out spell numeric)
language plpgsql immutable as $$
declare r text[]; t text[]; n int; m int; i int; j int; prev int[]; cur int[]; tmp int[]; known text[]; ok int:=0;
begin
  r := string_to_array(fcourse_norm(p_ref),' '); t := string_to_array(fcourse_norm(p_typed),' ');
  n := coalesce(array_length(r,1),0); m := coalesce(array_length(t,1),0);
  if n = 0 then acc := 0; spell := 0; return; end if;
  if m = 0 then acc := 0; spell := 0; return; end if;
  prev := array_fill(0, array[m+1]);
  for i in 1..n loop
    cur := array_fill(0, array[m+1]);
    for j in 1..m loop
      if r[i] = t[j] then cur[j+1] := prev[j] + 1;
      else cur[j+1] := greatest(prev[j+1], cur[j]); end if;
    end loop;
    prev := cur;
  end loop;
  acc := round(100.0 * prev[m+1] / n, 2);
  known := r;
  for j in 1..m loop if t[j] = any(known) then ok := ok + 1; end if; end loop;
  spell := round(100.0 * ok / m, 2);
end $$;

-- is lesson p_lesson usable by the student right now? (enrolled, and open or catch-up)
create or replace function fcourse_lesson_usable(p_student uuid, p_lesson int) returns boolean
language plpgsql stable security definer set search_path=public as $$
declare g uuid;
begin
  g := foundation_my_group(p_student);
  if g is null then return false; end if;
  return foundation_lesson_status(p_student, g, p_lesson) <> 'locked';
end $$;

-- ---------- finishing a lesson ----------
create or replace function fcourse_recompute_done(p_student uuid, p_lesson int) returns void
language plpgsql security definer set search_path=public as $$
declare c boolean; w boolean; cp text[]; wp text[];
begin
  select parts into cp from fcourse_progress where student_id=p_student and lesson=p_lesson and kind='class';
  select parts into wp from fcourse_progress where student_id=p_student and lesson=p_lesson and kind='workbook';
  c := coalesce(cp @> fcourse_parts('class'), false);
  w := coalesce(wp @> fcourse_parts('workbook'), false);
  insert into foundation_progress(student_id, lesson, class_done_at, workbook_done_at)
  values (p_student, p_lesson, case when c then now() end, case when w then now() end)
  on conflict (student_id, lesson) do update set
    class_done_at = case when c then coalesce(foundation_progress.class_done_at, now()) else foundation_progress.class_done_at end,
    workbook_done_at = case when w then coalesce(foundation_progress.workbook_done_at, now()) else foundation_progress.workbook_done_at end;
  perform foundation_refresh_finished(p_student);
end $$;

-- add a finished part (server only) and give the points once
create or replace function fcourse_finish_part(p_student uuid, p_lesson int, p_kind text, p_part text, p_points int, p_reason text)
returns void language plpgsql security definer set search_path=public as $$
declare g uuid; allowed boolean;
begin
  insert into fcourse_progress(student_id,lesson,kind,parts) values (p_student,p_lesson,p_kind,array[p_part])
  on conflict (student_id,lesson,kind) do update
    set parts = (select array_agg(distinct x) from unnest(fcourse_progress.parts || array[p_part]) x), updated_at = now();
  if p_points is not null and p_points > 0 then
    g := foundation_my_group(p_student);
    -- Late lessons give 0 points, no minus; catch-up lessons give points
    allowed := g is null or foundation_points_allowed(p_student, g, p_lesson, now());
    if allowed then
      insert into fcourse_points(student_id,lesson,kind,part,points,reason) values (p_student,p_lesson,p_kind,p_part,p_points,p_reason)
      on conflict do nothing;
    end if;
  end if;
  perform fcourse_recompute_done(p_student, p_lesson);
end $$;

-- ---------- student: the page's saved object ----------
create or replace function fcourse_save_state(p_lesson int, p_kind text, p_state jsonb, p_rev int)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); cur int; rows int;
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_kind not in ('class','workbook') then raise exception 'bad kind'; end if;
  if not fcourse_lesson_usable(me, p_lesson) then raise exception 'This lesson is not open yet.'; end if;
  if length(p_state::text) > 250000 then raise exception 'saved state too large'; end if;
  select rev into cur from fcourse_progress where student_id=me and lesson=p_lesson and kind=p_kind;
  if cur is null then
    insert into fcourse_progress(student_id,lesson,kind,state,rev) values (me,p_lesson,p_kind,p_state,1)
    on conflict do nothing;
    select rev into cur from fcourse_progress where student_id=me and lesson=p_lesson and kind=p_kind;
    return jsonb_build_object('rev', cur, 'stale', false);
  end if;
  if p_rev is distinct from cur then
    return jsonb_build_object('stale', true, 'rev', cur);       -- never over newer work (the page reloads)
  end if;
  update fcourse_progress set state=p_state, rev=rev+1, updated_at=now()
   where student_id=me and lesson=p_lesson and kind=p_kind;
  return jsonb_build_object('rev', cur+1, 'stale', false);
end $$;

-- the page's own saved object plus what the server says is done (parts)
create or replace function fcourse_load_state(p_lesson int, p_kind text)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare me uuid := auth.uid(); r record;
begin
  if me is null then raise exception 'sign in first'; end if;
  if not fcourse_lesson_usable(me, p_lesson) then raise exception 'This lesson is not open yet.'; end if;
  select state, parts, rev into r from fcourse_progress where student_id=me and lesson=p_lesson and kind=p_kind;
  return jsonb_build_object('state', coalesce(r.state,'{}'::jsonb), 'parts', to_jsonb(coalesce(r.parts,'{}'::text[])), 'rev', coalesce(r.rev,0));
end $$;

-- ---------- student: marking a percentage part (listen, read, lb_*, lab, class Writing challenge, script) ----------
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
                            'explain', expl, 'practice', practice, 'points', coalesce(pts,0));
end $$;

-- ---------- student: Essay timer (server start time, 3 per lesson per day) ----------
create or replace function fcourse_essay_start(p_lesson int)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); today date := (now() at time zone 'Asia/Tashkent')::date; r record; cnt int;
begin
  if me is null then raise exception 'sign in first'; end if;
  if not fcourse_lesson_usable(me, p_lesson) then raise exception 'This lesson is not open yet.'; end if;
  -- an unfinished run continues (a page reload does not start a new one)
  select * into r from fcourse_essay_runs where student_id=me and lesson=p_lesson and submitted_at is null
     and started_at + (minutes || ' minutes')::interval > now() order by started_at desc limit 1;
  if found then
    return jsonb_build_object('run', r.id, 'seconds_left', ceil(extract(epoch from (r.started_at + (r.minutes||' minutes')::interval - now())))::int);
  end if;
  select count(*) into cnt from fcourse_essay_runs where student_id=me and lesson=p_lesson and run_day=today;
  if cnt >= 3 then raise exception 'You have used your 3 essays for this lesson today. Try again tomorrow.'; end if;
  insert into fcourse_essay_runs(student_id,lesson) values (me,p_lesson) returning * into r;
  return jsonb_build_object('run', r.id, 'seconds_left', r.minutes*60);
end $$;

-- ---------- student: hand in work the AI marks (essay, speaking, Ideas talk, translation) ----------
-- Creates a pending attempt. The ai-grading function (service role) marks it and calls fcourse_set_ai_result.
create or replace function fcourse_submit_ai(p_lesson int, p_kind text, p_part text, p_payload jsonb, p_run uuid default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); mode text; n int; aid uuid; r record; words int; already boolean; practice boolean:=false; unl uuid; first_try boolean;
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_kind not in ('class','workbook') or not (p_part = any(fcourse_parts(p_kind))) then raise exception 'bad part'; end if;
  if not fcourse_lesson_usable(me, p_lesson) then raise exception 'This lesson is not open yet.'; end if;
  mode := fcourse_part_mode(p_kind, p_part);
  if mode not in ('ai_pct','ai_band','ai_free') then raise exception 'this part is not marked by the AI'; end if;
  if length(p_payload::text) > 200000 then raise exception 'too long'; end if;

  if p_kind='workbook' and p_part='write' then
    select * into r from fcourse_essay_runs where id=p_run and student_id=me and lesson=p_lesson;
    if not found then raise exception 'Start the essay first.'; end if;
    if r.submitted_at is not null then raise exception 'This essay was already sent.'; end if;
    -- NO early submit: the server checks the full time (3 s grace for the page clock)
    if now() < r.started_at + (r.minutes||' minutes')::interval - interval '3 seconds' then
      raise exception 'The essay can only be sent when the timer ends.';
    end if;
    update fcourse_essay_runs set submitted_at=now() where id=r.id;
  end if;

  already := exists(select 1 from fcourse_progress where student_id=me and lesson=p_lesson and kind=p_kind and p_part = any(parts));
  select id into unl from fcourse_retake_unlocks where student_id=me and lesson=p_lesson and kind=p_kind and part=p_part and used_at is null order by created_at limit 1;
  if already then practice := true; if unl is not null then update fcourse_retake_unlocks set used_at=now() where id=unl; end if; end if;
  -- translation: a retake after a pass never calls the AI (the page marks it itself and shows the model answer)
  if already and mode='ai_pct' then return jsonb_build_object('practice', true, 'ai', false); end if;

  select coalesce(max(attempt_no),0)+1 into n from fcourse_attempts where student_id=me and lesson=p_lesson and kind=p_kind and part=p_part;
  first_try := (n=1);
  insert into fcourse_attempts(student_id,lesson,kind,part,attempt_no,status,answers,is_first,practice,detail)
  values (me,p_lesson,p_kind,p_part,n,'pending',p_payload,first_try,practice, jsonb_build_object('run', p_run))
  returning id into aid;
  if p_run is not null then update fcourse_essay_runs set attempt_id=aid where id=p_run; end if;
  return jsonb_build_object('attempt', aid, 'attempt_no', n, 'practice', practice);
end $$;

-- the server (service role) writes the AI result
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
  return jsonb_build_object('passed', v_pass, 'band', p_band, 'pct', p_pct, 'points', coalesce(pts,0));
end $$;

create or replace function fcourse_mark_failed_check(p_attempt uuid, p_error text) returns void
language plpgsql security definer set search_path=public as $$
begin
  if auth.role() <> 'service_role' and not is_teacher() then raise exception 'not allowed'; end if;
  update fcourse_attempts set status='failed_check', detail=coalesce(detail,'{}'::jsonb)||jsonb_build_object('error',p_error) where id=p_attempt;
end $$;

-- ---------- recordings ----------
create or replace function fcourse_add_recording(p_lesson int, p_kind text, p_part text, p_clip text, p_path text)
returns uuid language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); id uuid; g uuid; endd date;
begin
  if me is null then raise exception 'sign in first'; end if;
  if not fcourse_lesson_usable(me, p_lesson) then raise exception 'This lesson is not open yet.'; end if;
  if p_path not like me::text || '/%' then raise exception 'bad path'; end if;
  g := foundation_my_group(me);
  select course_end into endd from foundation_group_schedule where group_id=g;
  insert into fcourse_recordings(student_id,lesson,kind,part,clip,path,delete_after)
  values (me,p_lesson,p_kind,p_part,p_clip,p_path, (coalesce(endd,current_date) + interval '3 months')::date) returning fcourse_recordings.id into id;
  return id;
end $$;

-- paths to delete (the cleanup job removes the files, then calls fcourse_forget_recordings)
create or replace function fcourse_expired_recordings() returns table(path text)
language sql stable security definer set search_path=public as $$
  select path from fcourse_recordings where delete_after < current_date and (auth.role()='service_role' or is_teacher()) $$;
create or replace function fcourse_forget_recordings(p_paths text[]) returns int
language plpgsql security definer set search_path=public as $$
declare n int;
begin
  if auth.role() <> 'service_role' and not is_teacher() then raise exception 'not allowed'; end if;
  delete from fcourse_recordings where path = any(p_paths); get diagnostics n = row_count; return n;
end $$;

-- ---------- student: the lesson list ----------
create or replace function fcourse_my_path()
returns table(lesson int, month int, title text, state text, open_at timestamptz, due_at timestamptz, late boolean, catchup boolean,
              class_parts text[], workbook_parts text[], finished boolean, pct numeric, points int)
language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); g uuid;
begin
  if me is null then raise exception 'sign in first'; end if;
  g := foundation_my_group(me);
  if g is null then return; end if;
  perform foundation_mark_late(now(), me);
  return query
  select l.position, l.month, l.title,
         foundation_lesson_status(me, g, l.position),
         case when foundation_lesson_status(me,g,l.position)='locked' then foundation_gate_time(me,g,l.position) else foundation_open_time(me,g,l.position) end,
         foundation_due(me, g, l.position),
         coalesce(fp.late,false),
         foundation_is_catchup(me, g, l.position),
         coalesce((select p.parts from fcourse_progress p where p.student_id=me and p.lesson=l.position and p.kind='class'),'{}'),
         coalesce((select p.parts from fcourse_progress p where p.student_id=me and p.lesson=l.position and p.kind='workbook'),'{}'),
         coalesce(fp.finished_at is not null,false),
         fcourse_lesson_pct(me, l.position),
         coalesce((select sum(x.points)::int from fcourse_points x where x.student_id=me and x.lesson=l.position),0)
  from fcourse_lessons l
  left join foundation_progress fp on fp.student_id=me and fp.lesson=l.position
  order by l.position;
end $$;

-- ---------- percentages (best attempt) ----------
create or replace view fcourse_best as
select student_id, lesson, kind, part,
       max(pct) as best_pct, max(band) as best_band, bool_or(coalesce(passed,false)) as passed,
       count(*) as attempts,
       max(pct) filter (where is_first) as first_pct
  from fcourse_attempts where status='marked'
 group by student_id, lesson, kind, part;
alter view fcourse_best set (security_invoker = on);
revoke all on fcourse_best from anon, authenticated;
grant select on fcourse_best to authenticated;      -- the view runs as the caller: a student sees nothing (attempts is teacher-only), the teacher sees all

-- the lesson percentage = the average of the best percentages of its percentage-scored parts (14 per lesson; an undone part counts 0)
create or replace function fcourse_lesson_pct(p_student uuid, p_lesson int) returns numeric
language sql stable security definer set search_path=public as $$
  select round(avg(coalesce(b.best_pct,0)), 0) from (
    select k.kind, k.part from (values ('class','listen'),('class','read'),('class','lb_listen'),('class','lb_read'),('class','translation'),('class','script'),('class','write'),
                                       ('workbook','listen'),('workbook','read'),('workbook','lb_listen'),('workbook','lb_read'),('workbook','translation'),('workbook','script'),('workbook','lab')) k(kind,part)
  ) q left join fcourse_best b on b.student_id=p_student and b.lesson=p_lesson and b.kind=q.kind and b.part=q.part
$$;

-- a student's own attempts: scores are shown (also for a failed attempt, as in the approved design); the per-question answers and explanations only appear after a pass
create or replace function fcourse_my_attempts(p_lesson int)
returns table(kind text, part text, attempt_no int, status text, passed boolean, pct numeric, band numeric, practice boolean, created_at timestamptz, detail jsonb)
language sql stable security definer set search_path=public as $$
  select a.kind, a.part, a.attempt_no, a.status, a.passed,
         a.pct, a.band, a.practice, a.created_at,
         case when fcourse_part_mode(a.kind,a.part) in ('ai_band','ai_free') or a.passed then a.detail - 'run' else null end
    from fcourse_attempts a where a.student_id = auth.uid() and a.lesson = p_lesson order by a.kind, a.part, a.attempt_no
$$;

-- ---------- student: My progress ----------
create or replace function fcourse_my_progress()
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); g uuid; res jsonb;
begin
  if me is null then raise exception 'sign in first'; end if;
  g := foundation_my_group(me);
  if g is null then return jsonb_build_object('enrolled', false); end if;
  perform foundation_mark_late(now(), me);
  res := jsonb_build_object(
    'enrolled', true,
    'group', g,
    'current_lesson', foundation_group_lesson(g, now()),
    'course_end', (select course_end from foundation_group_schedule where group_id=g),
    'lessons', coalesce((select jsonb_agg(to_jsonb(p) order by p.lesson) from fcourse_my_path() p), '[]'::jsonb),
    'parts', coalesce((select jsonb_agg(jsonb_build_object('lesson',b.lesson,'kind',b.kind,'part',b.part,'pct',b.best_pct,'band',b.best_band,'passed',b.passed,'attempts',b.attempts) order by b.lesson,b.kind,b.part)
                        from fcourse_best b where b.student_id=me), '[]'::jsonb),
    'points_total', coalesce((select sum(points) from fcourse_points where student_id=me),0),
    'months', (select jsonb_agg(fcourse_month_card(me, g, m) order by m) from generate_series(1,3) m),
    'telegram_linked', exists(select 1 from fcourse_telegram where student_id=me)
  );
  return res;
end $$;

-- label of a month for a student (the four rules of Jasur)
create or replace function fcourse_month_card(p_student uuid, p_group uuid, p_month int) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare l int; opened int:=0; passed int:=0; notpassed int:=0; anylate boolean:=false; sumpct numeric:=0; lbl text; st text; pct numeric; fin boolean; lt boolean; pts int; rk int; total int;
begin
  for l in select position from fcourse_lessons where month=p_month order by position loop
    st := foundation_lesson_status(p_student, p_group, l);
    if st <> 'locked' then
      opened := opened + 1;
      fin := foundation_is_finished(p_student, l);
      select coalesce(late,false) into lt from foundation_progress where student_id=p_student and lesson=l;
      if coalesce(lt,false) then anylate := true; end if;
      if fin then passed := passed + 1; sumpct := sumpct + coalesce(fcourse_lesson_pct(p_student,l),0); else notpassed := notpassed + 1; end if;
    end if;
  end loop;
  lbl := case
    when opened = 0 then null
    when notpassed >= 3 then 'behind'
    when notpassed >= 1 or anylate then 'needs_attention'
    when passed > 0 and sumpct / passed >= 80 then 'on_track'
    else 'good' end;
  select coalesce(sum(points),0) into pts from fcourse_points where student_id=p_student and fcourse_month_of(lesson)=p_month;
  select count(*)+1 into rk from (
     select m.student_id, coalesce(sum(p.points) filter (where fcourse_month_of(p.lesson)=p_month),0) s
       from foundation_enrolment m left join fcourse_points p on p.student_id=m.student_id where m.group_id=p_group group by m.student_id) x
   where x.s > pts;
  select count(*) into total from foundation_enrolment where group_id=p_group;
  return jsonb_build_object('month',p_month,'opened',opened,'passed',passed,'not_passed',notpassed,'label',lbl,'points',pts,'rank',rk,'of',total);
end $$;

-- group board: first name + first letter of the surname, points per month and whole course, rank
create or replace function fcourse_group_board()
returns table(student_id uuid, display text, is_me boolean, points_all int, points_m1 int, points_m2 int, points_m3 int, rank_all int)
language plpgsql stable security definer set search_path=public as $$
declare me uuid := auth.uid(); g uuid;
begin
  g := foundation_my_group(me);
  if g is null then return; end if;
  return query
  with s as (
    select e.student_id,
           coalesce(sum(p.points),0)::int a,
           coalesce(sum(p.points) filter (where fcourse_month_of(p.lesson)=1),0)::int m1,
           coalesce(sum(p.points) filter (where fcourse_month_of(p.lesson)=2),0)::int m2,
           coalesce(sum(p.points) filter (where fcourse_month_of(p.lesson)=3),0)::int m3
      from foundation_enrolment e left join fcourse_points p on p.student_id=e.student_id
     where e.group_id=g group by e.student_id)
  select s.student_id,
         split_part(coalesce(pr.full_name,pr.username,'Student'),' ',1) || coalesce(' '||left(nullif(split_part(coalesce(pr.full_name,''),' ',2),''),1)||'.',''),
         s.student_id=me, s.a, s.m1, s.m2, s.m3,
         (rank() over (order by s.a desc))::int
    from s join profiles pr on pr.id=s.student_id
   order by s.a desc, 2;
end $$;

-- ---------- Telegram ----------
create or replace function fcourse_telegram_token() returns text
language plpgsql security definer set search_path=public as $$
declare t text := replace(gen_random_uuid()::text,'-',''); me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first'; end if;
  delete from fcourse_telegram_tokens where student_id=me and used_at is null;
  insert into fcourse_telegram_tokens(token,student_id,expires_at) values (t,me,now()+interval '30 minutes');
  return t;
end $$;
create or replace function fcourse_telegram_link(p_token text, p_chat bigint) returns uuid
language plpgsql security definer set search_path=public as $$
declare r record;
begin
  if auth.role() <> 'service_role' then raise exception 'not allowed'; end if;
  select * into r from fcourse_telegram_tokens where token=p_token and used_at is null and expires_at>now();
  if not found then return null; end if;
  update fcourse_telegram_tokens set used_at=now() where token=p_token;
  insert into fcourse_telegram(student_id,chat_id) values (r.student_id,p_chat)
  on conflict (student_id) do update set chat_id=excluded.chat_id, linked_at=now();
  return r.student_id;
end $$;

-- ---------- teacher ----------
-- day view: one row per student, one cell per part for ONE lesson
create or replace function fcourse_teacher_day(p_group uuid, p_lesson int)
returns table(student_id uuid, name text, cells jsonb, lesson_pct numeric, status text, late boolean)
language plpgsql stable security definer set search_path=public as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  return query
  select e.student_id, coalesce(pr.full_name,pr.username),
         (select coalesce(jsonb_object_agg(b.kind||'.'||b.part, jsonb_build_object('pct',b.best_pct,'band',b.best_band,'passed',b.passed,'attempts',b.attempts)),'{}'::jsonb)
            from fcourse_best b where b.student_id=e.student_id and b.lesson=p_lesson),
         fcourse_lesson_pct(e.student_id,p_lesson),
         foundation_lesson_status(e.student_id,e.group_id,p_lesson),
         coalesce((select fp.late from foundation_progress fp where fp.student_id=e.student_id and fp.lesson=p_lesson),false)
    from foundation_enrolment e join profiles pr on pr.id=e.student_id
   where e.group_id=p_group order by 2;
end $$;

-- whole-course view: one row per student, one box per lesson 1..36
create or replace function fcourse_teacher_course(p_group uuid)
returns table(student_id uuid, name text, boxes jsonb, points int, labels jsonb)
language plpgsql stable security definer set search_path=public as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  return query
  select e.student_id, coalesce(pr.full_name,pr.username),
         (select jsonb_agg(jsonb_build_object('lesson',l.position,'status',foundation_lesson_status(e.student_id,e.group_id,l.position),
                  'pct',fcourse_lesson_pct(e.student_id,l.position),'finished',foundation_is_finished(e.student_id,l.position),
                  'late',coalesce((select fp.late from foundation_progress fp where fp.student_id=e.student_id and fp.lesson=l.position),false)) order by l.position)
            from fcourse_lessons l),
         coalesce((select sum(p.points)::int from fcourse_points p where p.student_id=e.student_id),0),
         (select jsonb_agg(fcourse_month_card(e.student_id,e.group_id,m)->'label' order by m) from generate_series(1,3) m)
    from foundation_enrolment e join profiles pr on pr.id=e.student_id
   where e.group_id=p_group order by 2;
end $$;

-- attempts of one part (the teacher opens a box)
create or replace function fcourse_teacher_attempts(p_student uuid, p_lesson int, p_kind text, p_part text)
returns setof fcourse_attempts language plpgsql stable security definer set search_path=public as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  return query select * from fcourse_attempts where student_id=p_student and lesson=p_lesson and kind=p_kind and part=p_part order by attempt_no;
end $$;

-- retake unlock: practice only, no new points
create or replace function fcourse_unlock_retake(p_student uuid, p_lesson int, p_kind text, p_part text)
returns uuid language plpgsql security definer set search_path=public as $$
declare id uuid;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  insert into fcourse_retake_unlocks(student_id,lesson,kind,part,unlocked_by) values (p_student,p_lesson,p_kind,p_part,auth.uid()) returning fcourse_retake_unlocks.id into id;
  return id;
end $$;

-- ---------- certificates (data for the template): a student with all 12 lessons of a month finished ----------
create or replace function fcourse_certificate(p_month int)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); g uuid; fin int; pr record; mp int; wp int; rk int; tot int;
begin
  g := foundation_my_group(me);
  select count(*) into fin from fcourse_lessons l where l.month<=p_month and l.position>(p_month-1)*12 and foundation_is_finished(me,l.position);
  if fin < 12 then return jsonb_build_object('available', false, 'finished', fin); end if;
  select full_name into pr from profiles where id=me;
  select coalesce(sum(points),0) into wp from fcourse_points where student_id=me and fcourse_month_of(lesson)<=p_month;   -- whole course so far
  select count(*)+1 into rk from (select e.student_id, coalesce(sum(p.points) filter (where fcourse_month_of(p.lesson)<=p_month),0) s
        from foundation_enrolment e left join fcourse_points p on p.student_id=e.student_id where e.group_id=g group by e.student_id) x where x.s>wp;
  select count(*) into tot from foundation_enrolment where group_id=g;
  return jsonb_build_object('available', true, 'month', p_month, 'name', pr.full_name, 'lessons_from', 1, 'lessons_to', p_month*12,
                            'points', wp, 'rank', rk, 'of', tot);
end $$;

-- ---------- storage: private bucket 'fcourse' (lesson pages, audio, decks) ----------
create or replace function fcourse_can_read_object(obj text) returns boolean
language plpgsql stable security definer set search_path=public as $$
declare me uuid := auth.uid(); n int; fname text;
begin
  if me is null then return false; end if;
  if obj !~ '^lesson-[0-9]{2}/' then return false; end if;
  n := substring(obj from '^lesson-([0-9]{2})/')::int;
  fname := substring(obj from '^lesson-[0-9]{2}/(.*)$');
  if fname ~ '^deck' or fname ~ '^answers' then return false; end if;                  -- decks and keys: teacher only
  if n < 1 or n > 36 then return false; end if;
  return fcourse_lesson_usable(me, n);
end $$;

-- ---------- row level security ----------
alter table fcourse_lessons enable row level security;
alter table fcourse_progress enable row level security;
alter table fcourse_keys enable row level security;
alter table fcourse_attempts enable row level security;
alter table fcourse_points enable row level security;
alter table fcourse_retake_unlocks enable row level security;
alter table fcourse_essay_runs enable row level security;
alter table fcourse_recordings enable row level security;
alter table fcourse_telegram enable row level security;
alter table fcourse_telegram_tokens enable row level security;

do $$ declare t text; begin
  foreach t in array array['fcourse_lessons','fcourse_progress','fcourse_keys','fcourse_attempts','fcourse_points','fcourse_retake_unlocks','fcourse_essay_runs','fcourse_recordings','fcourse_telegram','fcourse_telegram_tokens'] loop
    execute format('drop policy if exists "%1$s teacher" on %1$s', t);
    execute format('create policy "%1$s teacher" on %1$s for all to authenticated using (is_teacher()) with check (is_teacher())', t);
  end loop;
end $$;
drop policy if exists "fcourse_lessons read" on fcourse_lessons;
create policy "fcourse_lessons read" on fcourse_lessons for select to authenticated using (true);
drop policy if exists "fcourse_progress own" on fcourse_progress;
create policy "fcourse_progress own" on fcourse_progress for select to authenticated using (student_id = auth.uid());
-- attempts: teacher only (a student reads their own through fcourse_my_attempts, which hides the score of a failed attempt)
drop policy if exists "fcourse_points own" on fcourse_points;
create policy "fcourse_points own" on fcourse_points for select to authenticated using (student_id = auth.uid());
drop policy if exists "fcourse_recordings own" on fcourse_recordings;
create policy "fcourse_recordings own" on fcourse_recordings for select to authenticated using (student_id = auth.uid());
drop policy if exists "fcourse_telegram own" on fcourse_telegram;
create policy "fcourse_telegram own" on fcourse_telegram for select to authenticated using (student_id = auth.uid());

-- students may NOT write any fcourse table directly: only the functions do (they are security definer)
revoke insert, update, delete on fcourse_lessons, fcourse_progress, fcourse_keys, fcourse_attempts, fcourse_points, fcourse_retake_unlocks,
  fcourse_essay_runs, fcourse_recordings, fcourse_telegram, fcourse_telegram_tokens from anon, authenticated;
revoke all on fcourse_keys from anon, authenticated;
grant insert, update, delete on fcourse_lessons, fcourse_keys to authenticated;   -- guarded by the teacher policies

-- who may call what. Supabase gives every new function to anon and authenticated, so take ALL away first, then give back only what each role needs.
revoke all on function
  fcourse_parts(text), fcourse_part_mode(text,text), fcourse_norm(text), fcourse_month_of(int), fcourse_pct_pass(numeric,numeric), fcourse_pct_points(numeric),
  fcourse_art_points(numeric), fcourse_band_points(numeric), fcourse_script_marks(text,text), fcourse_lesson_usable(uuid,int), fcourse_recompute_done(uuid,int),
  fcourse_finish_part(uuid,int,text,text,int,text), fcourse_save_state(int,text,jsonb,int), fcourse_load_state(int,text), fcourse_score_part(int,text,text,jsonb),
  fcourse_essay_start(int), fcourse_submit_ai(int,text,text,jsonb,uuid), fcourse_set_ai_result(uuid,numeric,numeric,jsonb,numeric), fcourse_mark_failed_check(uuid,text),
  fcourse_add_recording(int,text,text,text,text), fcourse_expired_recordings(), fcourse_forget_recordings(text[]), fcourse_my_path(), fcourse_lesson_pct(uuid,int),
  fcourse_my_attempts(int), fcourse_my_progress(), fcourse_month_card(uuid,uuid,int), fcourse_group_board(), fcourse_telegram_token(), fcourse_telegram_link(text,bigint),
  fcourse_teacher_day(uuid,int), fcourse_teacher_course(uuid), fcourse_teacher_attempts(uuid,int,text,text), fcourse_unlock_retake(uuid,int,text,text),
  fcourse_certificate(int), fcourse_can_read_object(text)
  from public, anon, authenticated;
grant execute on function
  fcourse_save_state(int,text,jsonb,int), fcourse_load_state(int,text), fcourse_score_part(int,text,text,jsonb), fcourse_essay_start(int),
  fcourse_submit_ai(int,text,text,jsonb,uuid), fcourse_add_recording(int,text,text,text,text), fcourse_my_path(), fcourse_my_attempts(int), fcourse_my_progress(),
  fcourse_group_board(), fcourse_telegram_token(), fcourse_certificate(int), fcourse_can_read_object(text),
  fcourse_teacher_day(uuid,int), fcourse_teacher_course(uuid), fcourse_teacher_attempts(uuid,int,text,text), fcourse_unlock_retake(uuid,int,text,text),
  foundation_announce_day_off(uuid,date,date,text,uuid), foundation_cancel_day_off(uuid), foundation_setup_group(uuid,jsonb,date,int,date),
  foundation_teach(uuid), foundation_suggest_end_for(jsonb,date,int), foundation_calendar(uuid,date,int)
  to authenticated;
grant execute on function fcourse_set_ai_result(uuid,numeric,numeric,jsonb,numeric), fcourse_mark_failed_check(uuid,text),
  fcourse_telegram_link(text,bigint), fcourse_expired_recordings(), fcourse_forget_recordings(text[]) to service_role;

-- storage rules (the buckets 'fcourse' and 'fcourse-rec' are created in the dashboard, both PRIVATE; 'fcourse' file size limit >= 25 MB)
do $$ begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists "fcourse files read" on storage.objects;
    create policy "fcourse files read" on storage.objects for select to authenticated
      using (bucket_id = 'fcourse' and (is_teacher() or fcourse_can_read_object(name)));
    drop policy if exists "fcourse files teacher write" on storage.objects;
    create policy "fcourse files teacher write" on storage.objects for insert to authenticated with check (bucket_id='fcourse' and is_teacher());
    drop policy if exists "fcourse files teacher update" on storage.objects;
    create policy "fcourse files teacher update" on storage.objects for update to authenticated using (bucket_id='fcourse' and is_teacher());
    drop policy if exists "fcourse files teacher delete" on storage.objects;
    create policy "fcourse files teacher delete" on storage.objects for delete to authenticated using (bucket_id='fcourse' and is_teacher());
    -- recordings: a student writes only into their own folder <uid>/..., the teacher reads all; nobody else reads
    drop policy if exists "fcourse rec own write" on storage.objects;
    create policy "fcourse rec own write" on storage.objects for insert to authenticated
      with check (bucket_id='fcourse-rec' and (storage.foldername(name))[1] = auth.uid()::text);
    drop policy if exists "fcourse rec read" on storage.objects;
    create policy "fcourse rec read" on storage.objects for select to authenticated
      using (bucket_id='fcourse-rec' and (is_teacher() or (storage.foldername(name))[1] = auth.uid()::text));
  end if;
end $$;

-- check: select count(*) from information_schema.tables where table_name like 'fcourse\_%';   -- expect 10 (+ the view fcourse_best)
