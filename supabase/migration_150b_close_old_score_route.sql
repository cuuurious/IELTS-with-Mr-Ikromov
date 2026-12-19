-- migration_150b_close_old_score_route.sql
-- Run ONLY after the new app (which uses submit_homework_score2) is live and one real student hand-in has worked.
-- Why not REVOKE: speaking, word-list and shadowing tasks, and Writing pages, still hand in through
-- submit_homework_score, so the function stays. It now refuses the pages the server checks. Everything else is unchanged.
-- To undo: run rollback_homework_security.sql (it holds the old function text).
begin;
CREATE OR REPLACE FUNCTION public.submit_homework_score(p_task_id uuid, p_score integer, p_max integer, p_details jsonb DEFAULT NULL::jsonb)
 RETURNS SETOF homework_attempts
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_task record;
  v_id uuid;
begin
  select t.*, h.group_id, h.due_date into v_task
    from public.homework_tasks t
    join public.homeworks h on h.id = t.homework_id
   where t.id = p_task_id;

  if v_task.id is null then
    raise exception 'This homework task no longer exists.';
  end if;
  if v_task.kind in ('reading', 'listening') then
    raise exception 'Tests are marked with submit_homework_attempt().';
  end if;
  if not public.is_group_member(v_task.group_id) then
    raise exception 'This homework is not for your group.';
  end if;
  -- 2026-12-19 (migration_150b): pages checked by the server (grammar, vocabulary, listening, reading) can no longer be
  -- handed in through this old route, because it trusts the score sent by the browser. Writing, speaking, shadowing and
  -- word-list tasks keep using this function.
  if v_task.html_url ~ '^/practice/(grammar|vocabulary|vocabulary-advanced|listening|listening-pretest|reading|reading-single|reading-full)/' then
    raise exception 'This homework page is now checked by the server. Reload the site (Ctrl+F5, or pull down to refresh on a phone), open the page again and hand in.';
  end if;
  if p_max is not null and (p_max < 0 or p_max > 1000) then
    raise exception 'Bad maximum score.';
  end if;
  if p_score is not null and (p_score < 0 or (p_max is not null and p_score > p_max)) then
    raise exception 'Bad score.';
  end if;

  -- Close any unfinished attempt first (one open attempt per task).
  delete from public.homework_attempts
   where task_id = p_task_id and user_id = auth.uid() and submitted_at is null;

  insert into public.homework_attempts (task_id, user_id, mode)
  values (p_task_id, auth.uid(), 'practice')
  returning id into v_id;

  perform set_config('app.homework_grading', 'on', true);
  update public.homework_attempts a
     set submitted_at = now(),
         score = p_score,
         max_score = p_max,
         results = p_details,
         late = (v_task.due_date is not null and now() > v_task.due_date)
   where a.id = v_id;
  perform set_config('app.homework_grading', 'off', true);

  return query select * from public.homework_attempts where id = v_id;
end;
$function$;
commit;
select 'old route closed for checked pages' as what,
       position('migration_150b' in pg_get_functiondef('public.submit_homework_score(uuid,integer,integer,jsonb)'::regprocedure)) > 0 as ok;
