-- migration_188_ranking_zero_and_open_passages.sql  (run on the live database 2026-12-30, Jasur's yes)
-- 1. The whole-school ranking leaves out students with 0 points. 2. The 117 single Reading passages open in the Practice Bank.
-- (migration_187 ran in the same go; the one empty 0/140 save from before 187 was reset, backup kept privately.)

-- Approved by Jasur on 30 Dec: the whole-school ranking leaves out students with 0 points (the group list is unchanged).
-- 4. Ranking fix found in testing: when everybody has 0 points, all 193 students tied at rank 1 and the whole school
--    list showed. The school list now leaves out students with 0 points (the group list still shows the whole group).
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
   where (p_scope = 'group' or r.rk <= 10 or r.student_id = me)
     and (p_scope = 'group' or r.points > 0 or r.student_id = me)   -- 186: nobody with 0 points in the school top 10
   order by r.rk, p.full_name;
end $$;

-- Approved by Jasur on 30 Dec: the 117 single Reading passages open in the Practice Bank.
do $$
declare show_passages boolean := true;   -- <== Jasur's choice
begin
  execute format($v$
create or replace view public.practice_items with (security_invoker = false) as
select m.id, m.url, m.title, m.question_type, m.collection, m.position, x.box, x.kind
  from materials m
  cross join lateral (select
    case
      when m.collection like 'Full Reading Tests%%' then 'reading'
      when m.collection like 'Single Reading Passages%%' then 'reading'
      when m.collection like 'Thematic Reading%%' then 'reading'
      when m.collection like 'Full Listening Tests%%' then 'listening'
      when m.collection like 'Listen with Mr.Ikromov · Part %%' then 'listening'
      when m.collection like 'Writing Task %%' or m.collection like 'Task _ Lessons%%' then 'writing'
      when m.collection = any (array['Speaking Topics · Part 1','Speaking Topics · Part 2','Speaking Topics · Part 3','Speaking Topics · Parts 2 & 3'])
        or m.collection like 'Speaking Tests · %%' or m.collection like 'Shadowing Studio%%' then 'speaking'
      when m.collection like 'Vocabulary for IELTS%%' then 'vocabulary'
      when m.collection like 'Grammar%%' then 'grammar'
      else null
    end as box,
    case
      when m.collection like 'Full Reading Tests%%' or m.collection like 'Full Listening Tests%%' then 'full'
      when m.collection like 'Single Reading Passages%%' then 'passage'
      when m.collection like 'Thematic Reading · %%' then 'type:' || split_part(m.collection, ' · ', 2)
      when m.collection like 'Listen with Mr.Ikromov · Part %%' then 'part' || right(m.collection, 1)
      when m.collection = 'Writing Task 1 · Sentence Lab' then 'lab'
      when m.collection like 'Writing Task 1 · %%' then 't1:' || split_part(m.collection, ' · ', 2)
      when m.collection like 'Writing Task 2 · %%' then 't2:' || split_part(m.collection, ' · ', 2)
      when m.collection like 'Task 1 Lessons%%' then 't1lesson'
      when m.collection like 'Task 2 Lessons%%' then 't2lesson'
      when m.collection like 'Shadowing Studio%%' then 'shadowing'
      when m.collection = 'Speaking Topics · Parts 2 & 3' or m.collection = 'Speaking Tests · Full tests' then 'full'
      when m.collection like 'Speaking %% · Part 1' then 'part1'
      when m.collection like 'Speaking %% · Part 2' then 'part2'
      when m.collection like 'Speaking %% · Part 3' then 'part3'
      when m.collection like 'Vocabulary for IELTS Advanced%%' then 'advanced'
      when m.collection like 'Vocabulary for IELTS%%' then 'ielts'
      when m.collection like 'Grammar%%' then 'lesson'
      else null
    end as kind) x
 where m.collection is not null and x.box is not null %s
$v$, case when show_passages then '' else $w$and x.kind <> 'passage'$w$ end);
end $$;

select (select count(*) from public.practice_items) bank_pages, (select count(*) from public.practice_items where kind='passage') passages, (select count(*) from public.book_practice where id='e2121b5e-cd58-450e-85eb-37ca749ea00f') empty_row_left, has_table_privilege('anon','public.practice_items','select') anon_read;
