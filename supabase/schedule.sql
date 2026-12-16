-- Ascend: runs the reminder check every 5 minutes. Run once in the SQL Editor
-- AFTER deploying the "notify" function. Replace the two placeholders first.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('ascend-reminders') where exists (select 1 from cron.job where jobname = 'ascend-reminders');
select cron.schedule(
  'ascend-reminders',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://YOUR-PROJECT.supabase.co/functions/v1/notify',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer YOUR-ANON-PUBLIC-KEY"}'::jsonb,
    body := '{"type": "reminders"}'::jsonb
  );
  $$
);
