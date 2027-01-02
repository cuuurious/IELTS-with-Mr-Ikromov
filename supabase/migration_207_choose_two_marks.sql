-- migration_207_choose_two_marks.sql  (2 Jan 2027, Jasur: "Correct the marks first")
-- "Choose TWO" was worth 1 mark instead of 2 when a choice ends with a full stop: in the joined answer
-- the full stop stood before the comma ("... to fly., C Birds ..."), so that choice was not recognised.
-- Now a full stop (or ; : ! ?) before a comma is ignored, in the choices, the key and the student's answer.
-- Nothing changes for choices without a full stop. Safe to run twice. Undo: the function in migration_83.

create or replace function public.mock_multi_select_marks(p_answer text, p_correct text, p_options jsonb)
returns integer
language sql
immutable
set search_path = public
as $function$
  with ch as (
    select distinct public.mock_normalise_answer(regexp_replace(c, '[\s.;:!?]*,\s*', ' , ', 'g')) v
      from jsonb_array_elements_text(coalesce(p_options -> 'choices', '[]'::jsonb)) c
     where public.mock_normalise_answer(c) <> ''
  ),
  given as (
    select ' , ' || public.mock_normalise_answer(regexp_replace(coalesce(p_answer, ''), '[\s.;:!?]*,\s*', ' , ', 'g')) || ' , ' a,
           ' , ' || public.mock_normalise_answer(regexp_replace(coalesce(p_correct, ''), '[\s.;:!?]*,\s*', ' , ', 'g')) || ' , ' k
  ),
  picked as (
    select v from ch, given where strpos(given.a, ' , ' || v || ' , ') > 0
  ),
  correct as (
    select v from ch, given where strpos(given.k, ' , ' || v || ' , ') > 0
  )
  select greatest(
    0,
    (select count(*) from picked where v in (select v from correct))::integer
      - greatest(0, (select count(*) from picked)::integer - (select count(*) from correct)::integer)
  );
$function$;
