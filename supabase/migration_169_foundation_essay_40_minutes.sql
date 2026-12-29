-- 169: Foundation course essay = ONE 40-minute timer (was 50).
-- New essay runs now get 40 minutes. Runs already started keep the minutes they were created with.
alter table fcourse_essay_runs alter column minutes set default 40;

-- Check (read-only): the default should now say 40
-- select column_default from information_schema.columns
--  where table_name = 'fcourse_essay_runs' and column_name = 'minutes';
