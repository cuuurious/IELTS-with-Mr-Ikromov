-- 160: Foundation month status (On track / Good / Needs attention / Behind) was unfair on day one.
-- Before: today's lesson counted as "not passed" the moment it opened, and catch-up lessons a student never had to do
-- (lessons before the group's first lesson) counted too, so every student of a group that started at lesson 13 or 25
-- showed "Needs attention" or "Behind" at once.
-- Now: a lesson counts as not passed only after its deadline. A catch-up lesson counts only when it is finished.
-- A month with only lessons still in progress gets the new status 'started' ("In progress").
create or replace function public.fcourse_month_card(p_student uuid, p_group uuid, p_month integer)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l int; opened int:=0; inprog int:=0; passed int:=0; notpassed int:=0; anylate boolean:=false; sumpct numeric:=0;
  lbl text; st text; fin boolean; lt boolean; due timestamptz; pts int; rk int; total int;
begin
  for l in select position from fcourse_lessons where month=p_month order by position loop
    st := foundation_lesson_status(p_student, p_group, l);
    if st = 'locked' then continue; end if;
    fin := foundation_is_finished(p_student, l);
    if st = 'catchup' and not fin then continue; end if;
    select coalesce(late,false) into lt from foundation_progress where student_id=p_student and lesson=l;
    if coalesce(lt,false) then anylate := true; end if;
    if fin then
      opened := opened + 1; passed := passed + 1; sumpct := sumpct + coalesce(fcourse_lesson_pct(p_student,l),0);
    else
      due := foundation_due(p_student, p_group, l);
      if due is not null and now() > due then opened := opened + 1; notpassed := notpassed + 1;
      else inprog := inprog + 1; end if;
    end if;
  end loop;
  lbl := case
    when opened = 0 and inprog = 0 then null
    when notpassed >= 3 then 'behind'
    when notpassed >= 1 or anylate then 'needs_attention'
    when passed > 0 and sumpct / passed >= 80 then 'on_track'
    when passed > 0 then 'good'
    else 'started' end;
  select coalesce(sum(points),0) into pts from fcourse_points where student_id=p_student and fcourse_month_of(lesson)=p_month;
  select count(*)+1 into rk from (
     select m.student_id, coalesce(sum(p.points) filter (where fcourse_month_of(p.lesson)=p_month),0) s
       from foundation_enrolment m left join fcourse_points p on p.student_id=m.student_id where m.group_id=p_group group by m.student_id) x
   where x.s > pts;
  select count(*) into total from foundation_enrolment where group_id=p_group;
  return jsonb_build_object('month',p_month,'opened',opened+inprog,'in_progress',inprog,'passed',passed,'not_passed',notpassed,
                            'label',lbl,'points',pts,'rank',rk,'of',total);
end $$;
