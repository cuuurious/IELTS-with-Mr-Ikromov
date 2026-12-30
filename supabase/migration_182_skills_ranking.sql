-- migration_182_skills_ranking.sql  (2026-12-29)
-- Practice ranking: points, levels, badges, a ranking per group and for the whole school (week / month / all time).
-- Built from the idea in the 29 Dec "Skills Gym" pack (its migration_174), changed to fit the live site:
--   * AI checks come from practice_ai_checks (migration_175 live), not practice_attempts.
--   * Reading / Listening pages on the site's own screens are marked AND saved by the server (practice_check_save),
--     stamped verified. Only verified rows and AI checks earn points, so a score sent from the browser earns nothing.
--   * Grammar / Vocabulary join by themselves once their pages are saved through practice_check_save.
-- POINTS: a page earns round(10 x score / max) the FIRST time it is saved verified, at most 120 page points a day.
--         An AI check earns max(2, round((band - 2) x 3)): band 5 = 9, 6 = 12, 7 = 15, 8 = 18.
--         Day = Tashkent day, week starts Monday.
-- LEVELS: Bronze 0, Silver 300, Gold 1000, Platinum 2500 (all time).
-- WHO IS RANKED: approved students. Group list: full names of the student's own group. School list: top 10 as "First L." + own row.
-- Safe to run twice. Nothing existing is removed; book_practice gets one new column.

-- ---------- 1. the server-verified flag on book_practice ------------------------------------------------------------
alter table public.book_practice add column if not exists verified boolean not null default false;

create or replace function public.book_practice_verified_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- only practice_check_save() turns this switch on (inside its own transaction); every other insert is unverified
  new.verified := coalesce(current_setting('app.gym_verified', true), '') = 'on';
  return new;
end $$;
drop trigger if exists trg_book_practice_verified on public.book_practice;
create trigger trg_book_practice_verified before insert or update on public.book_practice
  for each row execute function public.book_practice_verified_guard();

create index if not exists book_practice_verified_idx on public.book_practice (user_id, material_id) where verified;

-- ---------- 2. mark on the server AND save (same marking as native_page_check) --------------------------------------
create or replace function public.practice_check_save(p_material uuid, p_answers jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); v_url text; r jsonb; v_qs jsonb; v_first boolean; v_row record;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select m.url into v_url from materials m where m.id = p_material;
  if v_url is null or v_url !~ '^/practice/' then raise exception 'Unknown page.'; end if;
  r := native_page_check(v_url, coalesce(p_answers, '{}'::jsonb));   -- raises for homework pages / pages without keys
  if coalesce((r->>'max')::int, 0) between 1 and 200 then
    select coalesce(jsonb_agg(jsonb_build_object('n', q::int, 'ok', true)), '[]'::jsonb) into v_qs
      from jsonb_array_elements_text(r->'right') q where q ~ '^[0-9]{1,3}$';
    select v_qs || coalesce(jsonb_agg(jsonb_build_object('n', q::int, 'ok', false)), '[]'::jsonb) into v_qs
      from jsonb_array_elements_text(r->'wrong') q where q ~ '^[0-9]{1,3}$';
    v_first := not exists (select 1 from book_practice b where b.user_id = me and b.material_id = p_material and b.verified);
    perform set_config('app.gym_verified', 'on', true);
    insert into book_practice (user_id, material_id, score, max_score, details)
    values (me, p_material, (r->>'score')::int, (r->>'max')::int, jsonb_build_object('qs', v_qs))
    returning material_id, score, max_score, created_at into v_row;
    perform set_config('app.gym_verified', 'off', true);
    r := r || jsonb_build_object('saved', jsonb_build_object('material_id', v_row.material_id, 'score', v_row.score,
                                  'max_score', v_row.max_score, 'created_at', v_row.created_at), 'first_try', v_first);
  end if;
  return r;
end $$;

-- ---------- 3. the events that earn points (nobody calls this directly) ---------------------------------------------
create or replace function public.gym_start(p_period text) returns date
language sql stable set search_path = '' as $$
  select case p_period
    when 'week'  then date_trunc('week',  (now() at time zone 'Asia/Tashkent'))::date
    when 'month' then date_trunc('month', (now() at time zone 'Asia/Tashkent'))::date
    else date '1900-01-01' end
$$;

create or replace function public.gym_events(p_student uuid default null)
returns table (student_id uuid, day date, kind text, points int, at timestamptz)
language sql stable security definer set search_path = public as $$
  with fin as (            -- the first verified save of each page
    select distinct on (b.user_id, b.material_id) b.user_id sid, b.created_at ts,
           round(10.0 * b.score / nullif(b.max_score, 0))::int pts
      from book_practice b
     where b.verified and b.max_score > 0 and (p_student is null or b.user_id = p_student)
     order by b.user_id, b.material_id, b.created_at
  ), pr as (
    select sid, (ts at time zone 'Asia/Tashkent')::date d, ts, pts,
           sum(pts) over (partition by sid, (ts at time zone 'Asia/Tashkent')::date order by ts rows unbounded preceding) run
      from fin
  )
  select sid, d, 'page'::text, least(pts, greatest(0, 120 - (run - pts)))::int, ts from pr
  union all
  select a.student_id, (coalesce(a.done_at, a.created_at) at time zone 'Asia/Tashkent')::date,
         case when a.kind = 'speaking' then 'speaking' else 'writing' end,
         greatest(2, round((a.band - 2) * 3))::int, coalesce(a.done_at, a.created_at)
    from practice_ai_checks a
   where a.status = 'done' and a.band is not null and (p_student is null or a.student_id = p_student)
$$;

create or replace function public.gym_totals(p_period text)
returns table (student_id uuid, points int)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(sum(e.points), 0)::int
    from profiles p
    left join gym_events() e on e.student_id = p.id and e.day >= gym_start(p_period)
   where p.role = 'student' and p.status = 'approved'
   group by p.id
$$;

create or replace function public.gym_streaks(p_student uuid, out cur int, out best int)
language sql stable security definer set search_path = public as $$
  with d as (select distinct day from gym_events(p_student)),
  isl as (select count(*)::int cnt, max(day) last from (select day, day - (row_number() over (order by day))::int g from d) x group by g)
  select coalesce(max(cnt) filter (where last >= (now() at time zone 'Asia/Tashkent')::date - 1), 0), coalesce(max(cnt), 0) from isl
$$;

create or replace function public.gym_level(p_points int) returns text
language sql immutable set search_path = '' as $$
  select case when p_points >= 2500 then 'Platinum' when p_points >= 1000 then 'Gold' when p_points >= 300 then 'Silver' else 'Bronze' end
$$;

-- ---------- 4. what a student sees about themselves -----------------------------------------------------------------
create or replace function public.gym_my() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid(); tot int; wk int; mo int; cur int; best int; pages int; checks int; maxband numeric; lvl text;
  nxt int; v_groups jsonb; sch jsonb; days jsonb; badges jsonb;
begin
  if me is null then raise exception 'sign in first'; end if;
  select coalesce(sum(points), 0), coalesce(sum(points) filter (where day >= gym_start('week')), 0),
         coalesce(sum(points) filter (where day >= gym_start('month')), 0),
         count(*) filter (where kind = 'page'), count(*) filter (where kind <> 'page')
    into tot, wk, mo, pages, checks from gym_events(me);
  select s.cur, s.best into cur, best from gym_streaks(me) s;
  select max(band) into maxband from practice_ai_checks where student_id = me and status = 'done';
  lvl := gym_level(tot);
  nxt := case lvl when 'Bronze' then 300 when 'Silver' then 1000 when 'Gold' then 2500 else null end;

  select coalesce(jsonb_agg(jsonb_build_object('group_id', g.id, 'name', g.name,
           'rank', 1 + (select count(*) from gym_totals('week') t join group_members m2 on m2.student_id = t.student_id and m2.group_id = g.id
                         where t.points > wk),
           'of',   (select count(*) from group_members m3 join profiles p3 on p3.id = m3.student_id and p3.role = 'student' and p3.status = 'approved'
                     where m3.group_id = g.id))), '[]'::jsonb)
    into v_groups
    from group_members gm join groups g on g.id = gm.group_id where gm.student_id = me;
  select jsonb_build_object('rank', 1 + (select count(*) from gym_totals('week') where points > wk),
                            'of', (select count(*) from gym_totals('week'))) into sch;

  select coalesce(jsonb_agg(jsonb_build_object('day', x.d::date, 'points', coalesce(e.pts, 0)) order by x.d), '[]'::jsonb) into days
    from generate_series((now() at time zone 'Asia/Tashkent')::date - 13, (now() at time zone 'Asia/Tashkent')::date, interval '1 day') x(d)
    left join (select day, sum(points) pts from gym_events(me) group by day) e on e.day = x.d::date;

  badges := jsonb_build_array(
    jsonb_build_object('key','first_page','title','First page','hint','Finish one Reading or Listening page','earned', pages >= 1),
    jsonb_build_object('key','first_check','title','First AI check','hint','Get one Writing or Speaking checked by the AI','earned', checks >= 1),
    jsonb_build_object('key','streak3','title','3-day streak','hint','Practise 3 days in a row','earned', best >= 3),
    jsonb_build_object('key','streak7','title','7-day streak','hint','Practise 7 days in a row','earned', best >= 7),
    jsonb_build_object('key','streak14','title','14-day streak','hint','Practise 14 days in a row','earned', best >= 14),
    jsonb_build_object('key','streak30','title','30-day streak','hint','Practise 30 days in a row','earned', best >= 30),
    jsonb_build_object('key','pages10','title','10 pages','hint','Finish 10 different pages','earned', pages >= 10),
    jsonb_build_object('key','pages50','title','50 pages','hint','Finish 50 different pages','earned', pages >= 50),
    jsonb_build_object('key','band7','title','Band 7','hint','Get band 7 or more in an AI check','earned', coalesce(maxband, 0) >= 7),
    jsonb_build_object('key','pts1000','title','1000 points','hint','Reach 1000 points','earned', tot >= 1000));

  return jsonb_build_object('total', tot, 'week', wk, 'month', mo, 'level', lvl, 'next_at', nxt, 'streak', cur, 'best_streak', best,
                            'pages', pages, 'checks', checks, 'groups', v_groups, 'school', sch, 'days', days, 'badges', badges);
end $$;

-- ---------- 5. the ranking list ---------------------------------------------------------------------------------------
create or replace function public.gym_board(p_period text default 'week', p_scope text default 'school', p_group uuid default null)
returns table (rank int, student_id uuid, name text, points int, level text, streak int, is_me boolean)
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_period not in ('week', 'month', 'all') then raise exception 'bad period'; end if;
  if p_scope not in ('group', 'school') then raise exception 'bad scope'; end if;
  if p_scope = 'group' and not (is_group_member(p_group) or is_teacher()) then raise exception 'This is not your group.'; end if;
  return query
  with t as (
    select x.student_id, x.points from gym_totals(p_period) x
     where p_scope = 'school' or x.student_id in (select m.student_id from group_members m where m.group_id = p_group)
  ), r as (
    select t.student_id, t.points, rank() over (order by t.points desc)::int rk from t
  ), lv as (
    select e.student_id, sum(e.points)::int total from gym_events() e group by 1
  )
  select r.rk, case when p_scope = 'group' or r.student_id = me or is_teacher() then r.student_id end,
         case when p_scope = 'group' or r.student_id = me or is_teacher() then p.full_name
              else split_part(p.full_name, ' ', 1) || coalesce(' ' || nullif(left(split_part(p.full_name, ' ', 2), 1), '') || '.', '') end,
         r.points, gym_level(coalesce(lv.total, 0)), (select s.cur from gym_streaks(r.student_id) s), r.student_id = me
    from r join profiles p on p.id = r.student_id left join lv on lv.student_id = r.student_id
   where p_scope = 'group' or r.rk <= 10 or r.student_id = me
   order by r.rk, p.full_name;
end $$;

-- ---------- 6. the teacher's list ------------------------------------------------------------------------------------
create or replace function public.gym_teacher_board(p_period text default 'week', p_group uuid default null)
returns table (rank int, student_id uuid, name text, points int, pages int, checks int, active_days int, streak int, last_day date, level text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  if p_period not in ('week', 'month', 'all') then raise exception 'bad period'; end if;
  return query
  with ev as (select * from gym_events()), alltime as (select e.student_id, sum(e.points)::int total from ev e group by 1)
  select rank() over (order by coalesce(sum(e.points), 0) desc)::int, p.id, p.full_name, coalesce(sum(e.points), 0)::int,
         (count(*) filter (where e.kind = 'page'))::int, (count(*) filter (where e.kind in ('writing', 'speaking')))::int,
         count(distinct e.day)::int, (select s.cur from gym_streaks(p.id) s), max(e.day),
         gym_level(coalesce((select a.total from alltime a where a.student_id = p.id), 0))
    from profiles p
    left join ev e on e.student_id = p.id and e.day >= gym_start(p_period)
   where p.role = 'student' and p.status = 'approved'
     and (p_group is null or p.id in (select m.student_id from group_members m where m.group_id = p_group))
   group by p.id, p.full_name
   order by 1, p.full_name;
end $$;

-- ---------- 7. who may call what -------------------------------------------------------------------------------------
do $$ declare f text; begin
  foreach f in array array['gym_events(uuid)', 'gym_totals(text)', 'gym_streaks(uuid)', 'book_practice_verified_guard()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['practice_check_save(uuid,jsonb)', 'gym_my()', 'gym_board(text,text,uuid)', 'gym_teacher_board(text,uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------- 8. check -------------------------------------------------------------------------------------------------
select 'verified column' as what, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'book_practice' and column_name = 'verified') as ok
union all select 'functions', (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('practice_check_save','gym_events','gym_totals','gym_streaks','gym_my','gym_board','gym_teacher_board','gym_level','gym_start')) = 9
union all select 'anon cannot call gym_my', not has_function_privilege('anon', 'public.gym_my()', 'execute')
union all select 'old rows stay unverified', not exists (select 1 from public.book_practice where verified and created_at < now() - interval '1 minute');
