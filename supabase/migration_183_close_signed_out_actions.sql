-- migration_183_close_signed_out_actions.sql  (2026-12-29)
-- Six database actions that only make sense for a signed-in person could still be called by a visitor who is not signed in.
-- Each one already refuses without a sign-in inside, so this is belt and braces: the visitor cannot reach them at all.
--
-- LEFT OPEN ON PURPOSE (signed-out pages need them):
--   login_email                                   new sign-in page (migration_180)
--   auth_email_for_username, password_reset_target old sign-in and "forgot password": closed by migration_180 Part B once the new pages are live
--   entry_start, entry_save                       the public level test
--   get_parent_report, get_parent_month_report, touch_parent_report   the parent report link
--   is_* helpers, shares_group_with, group_message_allowed, homework_exam_visible, my_wordlist_ids
--                                                 used inside table rules; for a visitor they just answer "no"; closing them
--                                                 would turn a visitor's harmless "no" into an error on public pages
-- Safe to run twice.
do $$ declare f text; begin
  foreach f in array array[
    'attach_request_receipt(uuid,text)',
    'cancel_speaking_request(uuid)',
    'request_speaking_slot(uuid,text)',
    'respond_speaking_request(uuid,boolean,text)',
    'set_examiner_roles(uuid,boolean,boolean)',
    'get_mock_answer_breakdown(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

select p.proname, has_function_privilege('anon', p.oid, 'execute') as anon_can, has_function_privilege('authenticated', p.oid, 'execute') as signed_in_can
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('attach_request_receipt','cancel_speaking_request','request_speaking_slot','respond_speaking_request','set_examiner_roles','get_mock_answer_breakdown')
 order by 1;
