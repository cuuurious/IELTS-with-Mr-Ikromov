-- migration_231_parent_messages_timer.sql (2 Jan 2027)
-- Run LAST: after migration_230 and after the parent-sms function is deployed.
-- Every 15 minutes, 08:00-19:59 Tashkent, the parent-sms function checks who is due a message.
-- It sends nothing while the page says Off or Trial.

select cron.unschedule(jobid) from cron.job where jobname = 'parent-lesson-msgs';
select cron.schedule(
  'parent-lesson-msgs',
  '*/15 3-14 * * *',
  $job$
  select net.http_post(
    url := 'https://grdfwleehlgoooizyowz.supabase.co/functions/v1/parent-sms',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'parent_sms_secret')
    ),
    body := '{"mode":"lesson"}'::jsonb,
    timeout_milliseconds := 120000
  );
  $job$
);

-- To stop everything at once: update public.parent_msg_settings set enabled = false where id = 1;
-- To remove the job:         select cron.unschedule(jobid) from cron.job where jobname = 'parent-lesson-msgs';
