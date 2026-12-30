-- migration_186_practice_bank_for_students.sql  (2026-12-29)
-- Found after the second push: the Practice Bank showed 0 pages to every student, and a student could not save a result.
-- Cause: practice_items (migration 175) read `materials` with the student's own rights, and students may only see
-- materials that are on the Books shelf (on_shelf). Nothing is on the shelf, so students saw nothing. Teachers see all,
-- which is why it was not noticed. The insert rule of book_practice had the same on_shelf condition.
--
-- Fix:
--   1. practice_items is read with the owner's rights (security_invoker = false). It shows only the page list
--      (id, url, title, question type, collection, position, box, kind): no answers.
--   2. Only signed-in users can read it. Visitors and nobody else can write to it.
--   3. A student may save their own result for any page that is in the Practice Bank (or on the shelf, as before).
--
-- SHOW_PASSAGES: Jasur's choice. false = the 117 single Reading passages stay for homework only (as today).
--                                    true  = they show in the Practice Bank's "By passage" box.
-- Run on the live database 2026-12-30 (Jasur's choice: passages stay homework-only). Safe to run twice.

do $$
declare show_passages boolean := false;   -- <== Jasur's choice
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

revoke all on public.practice_items from public, anon, authenticated;
grant select on public.practice_items to authenticated;

drop policy if exists book_practice_own_insert on public.book_practice;
create policy book_practice_own_insert on public.book_practice for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      exists (select 1 from public.practice_items i where i.id = book_practice.material_id)
      or exists (select 1 from public.materials m where m.id = book_practice.material_id and m.on_shelf)
    )
  );

-- checks
select (select count(*) from public.practice_items) as bank_pages,
       (select count(*) from public.practice_items where kind = 'passage') as passages_shown,
       has_table_privilege('anon', 'public.practice_items', 'select') as anon_can_read,
       has_table_privilege('authenticated', 'public.practice_items', 'insert') as students_can_write;