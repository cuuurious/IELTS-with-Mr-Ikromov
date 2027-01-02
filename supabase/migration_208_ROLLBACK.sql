-- migration_208_ROLLBACK.sql: puts the OLD coin system back. Only run this if IkroCoin must be switched off.
-- Warning: coins earned in IkroCoin stay in ikro_ledger (kept), but students go back to their old balances.
-- FIX 5: this file now also puts back the three old earning triggers and the mock prices (100 and 50).
begin;
drop trigger if exists ikro_book_practice on public.book_practice;
drop trigger if exists ikro_homework_attempt on public.homework_attempts;
drop trigger if exists ikro_fcourse_attempt on public.fcourse_attempts;
drop trigger if exists ikro_foundation_progress on public.foundation_progress;
drop trigger if exists ikro_pcourse_result on public.pcourse_results;
drop trigger if exists ikro_pcourse_progress on public.pcourse_progress;
drop trigger if exists ikro_pcourse_flag on public.pcourse_flags;
drop trigger if exists ikro_marathon on public.marathon_results;
drop trigger if exists ikro_word_review on public.word_review_sessions;
drop trigger if exists ikro_ai_check on public.practice_ai_checks;
drop trigger if exists ikro_mock_attempt on public.mock_attempts;
drop trigger if exists ikro_writing_mock on public.writing_mock_attempts;
drop trigger if exists ikro_speaking_mock on public.speaking_mocks;
drop trigger if exists ikro_full_mock on public.full_mock_attempts;
create or replace function public.coin_add(p_user uuid, p_amount integer, p_reason text, p_ref_type text, p_ref_key text)
 returns boolean language plpgsql security definer set search_path to 'public'
as $f$
declare v_rows integer;
begin
  if p_amount = 0 then return false; end if;
  insert into public.coin_ledger (user_id, amount, reason, ref_type, ref_key) values (p_user, p_amount, p_reason, p_ref_type, p_ref_key)
  on conflict on constraint coin_ledger_once do nothing;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end $f$;
create or replace function public.coin_balance_of(p_user uuid) returns integer language sql stable security definer set search_path to 'public'
as $f$ select coalesce(sum(amount), 0)::integer from public.coin_ledger where user_id = p_user; $f$;
do $r$
declare r record; d text;
begin
  for r in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
            and p.proname not in ('coin_add', 'coin_balance_of') and pg_get_functiondef(p.oid) like '%ikro_ledger%'
            and p.proname not like 'ikro\_%' loop
    d := replace(replace(pg_get_functiondef(r.oid), 'ikro_ledger_all', 'coin_ledger'), 'ikro_ledger', 'coin_ledger'); execute d;
  end loop;
end $r$;
update public.pcourse_courses set rules = coalesce(rules, '{}'::jsonb) - 'coins_finish' - 'coins_box';
update public.coin_settings set homework_late = 1, speaking_warmup = true, mock_slot_price = 100, speaking_mock_price = 50 where id = 1;
drop trigger if exists trg_coins_for_task_score on public.homework_attempts;
create trigger trg_coins_for_task_score after update of submitted_at on public.homework_attempts for each row execute function public.coins_for_task_score();
drop trigger if exists trg_coins_for_task_band on public.homework_attempts;
create trigger trg_coins_for_task_band after update of band on public.homework_attempts for each row execute function public.coins_for_task_band();
drop trigger if exists trg_coins_for_repractice on public.homework_attempts;
create trigger trg_coins_for_repractice after update of submitted_at on public.homework_attempts for each row execute function public.coins_for_repractice();
commit;
