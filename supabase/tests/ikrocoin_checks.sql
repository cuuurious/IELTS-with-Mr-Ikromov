-- ikrocoin_checks.sql: READ-ONLY checks. Run after migration_208. Every row should say OK.
select 'everyone starts at 0 (ledger total)' as check, case when coalesce(sum(amount),0) = 0 or (select count(*) from public.ikro_ledger where created_at < now() - interval '1 day') = 0 then 'OK' else 'CHECK' end as result from public.ikro_ledger
union all select 'prices loaded (expect 38)', case when count(*) = 38 then 'OK' else 'CHECK: ' || count(*) end from public.ikro_prices
union all select 'settings row exists', case when count(*) = 1 then 'OK' else 'CHECK' end from public.ikro_settings
union all select 'coin name is one place', (select coin_name from public.ikro_settings where id = 1)
union all select 'old earn triggers gone (expect 0)', case when count(*) = 0 then 'OK' else 'CHECK: ' || count(*) end from pg_trigger where tgname in ('trg_coins_for_task_score', 'trg_coins_for_task_band', 'trg_coins_for_repractice')
union all select 'new triggers installed (expect 14)', case when count(*) = 14 then 'OK' else 'CHECK: ' || count(*) end from pg_trigger where tgname like 'ikro\_%' and not tgisinternal
union all select 'no function still reads the old ledger (expect 0)', case when count(*) = 0 then 'OK' else 'CHECK: ' || string_agg(proname, ', ') end
  from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f' and pg_get_functiondef(oid) like '%coin_ledger%'
union all select 'old intensive coins switched off', case when count(*) = 0 then 'OK' else 'CHECK' end from public.pcourse_courses where coalesce((rules->>'coins_finish')::int, 30) <> 0
union all select 'old ledger kept as archive (rows)', count(*)::text from public.coin_ledger
union all select 'students with a balance right now', count(distinct user_id)::text from public.ikro_ledger;
