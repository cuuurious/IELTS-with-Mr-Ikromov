-- Grammar lesson 1: the server still counted four exercises (52 questions) that are not on the page any more,
-- and asked for 15 finished exercises when the page has 11. Homework from this lesson could never be handed in.
update public.homework_page_keys set scored = false
 where page_path = '/practice/grammar/lesson-01.html' and ex_id in ('e1', 'e4', 'sortING', 'sortS');
update public.homework_pages set counter_total = 11 where page_path = '/practice/grammar/lesson-01.html';
select counter_total as exercises, (select count(*) from public.homework_page_keys k where k.page_path = p.page_path and k.scored) as questions
  from public.homework_pages p where page_path = '/practice/grammar/lesson-01.html'; -- expect 11 and 140
