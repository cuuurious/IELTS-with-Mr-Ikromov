-- migration_184_intensive_home_and_teacher_map.sql
-- Intensive IELTS ("pcourse"): read-only data for the new student Today page, lesson page and teacher course map.
-- Needs migrations 148 and 149. It changes NO table and NO existing function: two new functions only.
--   pcourse_home()                  student: everything the Today page, the 20-day path and the lesson page show
--   pcourse_teacher_map(p_group)    teacher: the students x lessons map, "behind" counts, today's part progress
-- Both are called only by signed-in users (revoked from anon and public).

create or replace function public.pcourse_home()
returns jsonb language plpgsql stable security definer set search_path = public as
$$
declare
  uid uuid := auth.uid();
  c record;
  start_day date;
  lessons jsonb;
  hist jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select e.course_id, e.enrolled_at, co.starts_on, co.title into c
    from public.pcourse_enrolments e join public.pcourse_courses co on co.id = e.course_id and co.is_active
   where e.student_id = uid order by e.enrolled_at limit 1;
  if not found then return null; end if;
  start_day := greatest((c.enrolled_at at time zone 'Asia/Tashkent')::date, coalesce(c.starts_on, '2000-01-01'::date));

  -- the working day each lesson is planned for if the student is on schedule: the n-th working day from the start
  with plan as (
    select row_number() over (order by d) n, d::date as day
      from generate_series(start_day, start_day + 200, interval '1 day') d
     where public.pcourse_is_working_day(d::date)
  ),
  my as (
    select st.id step_id, st.position, st.title, st.has_file, st.required_parts, st.speaking_count,
           pr.parts, pr.started_at, pr.finished_at,
           case when pr.finished_at is not null then 'finished'
                when public.pcourse_step_is_open(uid, st.id) then 'open' else 'locked' end state
      from public.pcourse_steps st
      left join public.pcourse_progress pr on pr.step_id = st.id and pr.student_id = uid
     where st.course_id = c.course_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'step_id', m.step_id, 'no', m.position, 'title', m.title, 'has_file', m.has_file, 'state', m.state,
      'planned_on', p.day,
      'started_at', m.started_at, 'finished_at', m.finished_at,
      'parts', (
        select jsonb_object_agg(q.part, case
            when q.part = any (coalesce(m.parts, '{}')) then 'done'
            when q.part in ('reading','listening') and exists (select 1 from public.pcourse_results r where r.student_id = uid and r.step_id = m.step_id and r.part = q.part) then 'review'
            else 'todo' end)
          from unnest(m.required_parts) q(part)),
      'bands', jsonb_build_object(
        'reading',   public.pcourse_part_band(uid, m.step_id, 'reading'),
        'listening', public.pcourse_part_band(uid, m.step_id, 'listening'),
        'writing',   public.pcourse_part_band(uid, m.step_id, 'writing'),
        'speaking',  public.pcourse_part_band(uid, m.step_id, 'speaking')),
      'overall', (select case when count(x) = 4 then public.pcourse_half(avg(x)) end
                    from (select public.pcourse_part_band(uid, m.step_id, t) x from unnest(array['reading','listening','writing','speaking']) t) z),
      'star', (select s.status from public.pcourse_stars s where s.student_id = uid and s.step_id = m.step_id)
    ) order by m.position), '[]'::jsonb)
    into lessons
    from my m left join plan p on p.n = m.position;

  select coalesce(jsonb_agg(jsonb_build_object('no', x.no, 'band', x.band) order by x.no), '[]'::jsonb) into hist
    from (select s.position no, (select case when count(v) = 4 then public.pcourse_half(avg(v)) end
                                   from (select public.pcourse_part_band(uid, s.id, t) v from unnest(array['reading','listening','writing','speaking']) t) z) band
            from public.pcourse_steps s join public.pcourse_progress pr on pr.step_id = s.id and pr.student_id = uid and pr.finished_at is not null
           where s.course_id = c.course_id) x
   where x.band is not null;

  return jsonb_build_object(
    'course', c.title,
    'today', public.pcourse_today(),
    'working_day', public.pcourse_is_working_day(public.pcourse_today()),
    'days_off', (select coalesce(jsonb_agg(jsonb_build_object('day', o.day, 'reason', o.reason) order by o.day), '[]'::jsonb)
                   from public.pcourse_days_off o where o.day >= start_day - 1),
    'lessons', lessons,
    'band_history', hist,
    'streak', public.pcourse_streak_now(uid),
    'stars', (select count(*) from public.pcourse_stars where student_id = uid),
    'points', (select coalesce(sum(points), 0) from public.pcourse_points where student_id = uid)
  );
end
$$;

create or replace function public.pcourse_teacher_map(p_group uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as
$$
declare
  cid uuid;
  steps jsonb;
  rows_ jsonb;
  prog jsonb;
begin
  if not public.is_teacher() then raise exception 'teachers only'; end if;
  select id into cid from public.pcourse_courses where is_active order by created_at limit 1;
  if cid is null then return null; end if;

  with ppl as (
    select e.student_id, e.group_id, p.full_name, public.pcourse_expected_step(e.student_id, e.course_id) expected
      from public.pcourse_enrolments e join public.profiles p on p.id = e.student_id
     where e.course_id = cid and (p_group is null or e.group_id = p_group)
  ),
  fin as (
    select pr.student_id, count(*) n from public.pcourse_progress pr
      join public.pcourse_steps s on s.id = pr.step_id and s.course_id = cid
     where pr.finished_at is not null group by pr.student_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'student_id', x.student_id, 'name', x.full_name, 'group_id', x.group_id,
      'finished', coalesce(f.n, 0), 'expected', least(x.expected, 20),
      'behind', coalesce(f.n, 0) < least(x.expected, 20) - 1,
      'stars', (select count(*) from public.pcourse_stars z where z.student_id = x.student_id),
      'points', (select coalesce(sum(points), 0) from public.pcourse_points z where z.student_id = x.student_id),
      'cells', (select jsonb_agg(jsonb_build_object('no', s.position,
                 'state', case when pr.finished_at is not null then 'finished'
                               when pr.started_at is not null then 'started'
                               when s.position <= least(x.expected, 20) - 1 then 'missed'
                               when s.position = least(x.expected, 20) then 'today'
                               else 'later' end,
                 'band', case when pr.finished_at is not null then
                    (select case when count(v) = 4 then public.pcourse_half(avg(v)) end
                       from (select public.pcourse_part_band(x.student_id, s.id, t) v from unnest(array['reading','listening','writing','speaking']) t) z) end)
                 order by s.position)
                 from public.pcourse_steps s left join public.pcourse_progress pr on pr.step_id = s.id and pr.student_id = x.student_id
                where s.course_id = cid)
    ) order by x.full_name), '[]'::jsonb)
    into rows_
    from ppl x left join fin f on f.student_id = x.student_id;

  -- how many students have each part of THEIR lesson of the day done
  select jsonb_build_object('students', count(*),
      'reading',      count(*) filter (where 'reading' = any (t.parts)),
      'listening',    count(*) filter (where 'listening' = any (t.parts)),
      'lb_reading',   count(*) filter (where 'lb_reading' = any (t.parts)),
      'lb_listening', count(*) filter (where 'lb_listening' = any (t.parts)),
      'writing',      count(*) filter (where 'writing' = any (t.parts)),
      'speaking',     count(*) filter (where 'speaking' = any (t.parts)))
    into prog
    from (
      select coalesce(pr.parts, '{}') parts
        from public.pcourse_enrolments e
        join public.pcourse_steps s on s.course_id = e.course_id and s.position = least(public.pcourse_expected_step(e.student_id, e.course_id), 20)
        left join public.pcourse_progress pr on pr.step_id = s.id and pr.student_id = e.student_id
       where e.course_id = cid and (p_group is null or e.group_id = p_group)
    ) t;

  return jsonb_build_object('today', public.pcourse_today(), 'working_day', public.pcourse_is_working_day(public.pcourse_today()),
                            'students', rows_, 'parts_today', prog);
end
$$;

revoke all on function public.pcourse_home() from public, anon;
revoke all on function public.pcourse_teacher_map(uuid) from public, anon;
grant execute on function public.pcourse_home() to authenticated;
grant execute on function public.pcourse_teacher_map(uuid) to authenticated;
