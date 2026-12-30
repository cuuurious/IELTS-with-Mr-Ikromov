-- migration_201_ranking_by_skill.sql (30 Dec 2026, Jasur: "add the grammar and vocabulary as well")
-- Grammar and Vocabulary pages already earn ranking points (practice_check_save marks them on the server).
-- This adds where a student's points come from, by skill, with exactly the same rules as gym_events
-- (first verified save of a page, 10 x score / max, at most 120 page points a day; AI checks by band).
-- Read-only: changes no points.

create or replace function public.gym_my_split(p_period text default 'all')
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  with fin as (
    select distinct on (b.user_id, b.material_id) b.user_id sid, b.created_at ts,
           round(10.0 * b.score / nullif(b.max_score, 0))::int pts,
           coalesce(pi.box,
             case when m.url ~ '^/practice/grammar/' then 'grammar'
                  when m.url ~ '^/practice/vocabulary' then 'vocabulary'
                  when m.url ~ 'listening' then 'listening'
                  else 'reading' end) box
      from book_practice b
      join materials m on m.id = b.material_id
      left join practice_items pi on pi.id = b.material_id
     where b.verified and b.max_score > 0 and b.user_id = auth.uid()
     order by b.user_id, b.material_id, b.created_at
  ), pr as (
    select box, (ts at time zone 'Asia/Tashkent')::date d, pts,
           sum(pts) over (partition by (ts at time zone 'Asia/Tashkent')::date order by ts rows unbounded preceding) run
      from fin
  ), ev as (
    select box, d, least(pts, greatest(0, 120 - (run - pts)))::int pts from pr
    union all
    select case when a.kind = 'speaking' then 'speaking' else 'writing' end,
           (coalesce(a.done_at, a.created_at) at time zone 'Asia/Tashkent')::date,
           greatest(2, round((a.band - 2) * 3))::int
      from practice_ai_checks a
     where a.status = 'done' and a.band is not null and a.student_id = auth.uid()
  )
  select coalesce(jsonb_object_agg(box, pts), '{}'::jsonb)
    from (select box, sum(pts)::int pts from ev where d >= gym_start(p_period) group by box) x
$$;

revoke all on function public.gym_my_split(text) from public, anon;
grant execute on function public.gym_my_split(text) to authenticated;
