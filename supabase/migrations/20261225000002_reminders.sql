-- Reminders: the database checks every minute, and calls the push function only when one is due.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Claims due reminders in one step, so a second run at the same time cannot claim them again.
-- A claim that the push function never finished can be retried after 10 minutes.
-- The push function marks sent_at BEFORE sending, so a reminder is sent at most once.
create or replace function private.dispatch_due_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  claimed jsonb;
  n integer;
  fn_url text;
  fn_secret text;
begin
  with due as (
    select r.user_id, r.id
    from public.reminders r
    where r.fire_at <= now()
      and r.fire_at > now() - interval '6 hours'   -- very old ones are skipped, not sent late
      and r.sent_at is null
      and r.deleted_at is null
      and (r.claimed_at is null or r.claimed_at < now() - interval '10 minutes')
    order by r.fire_at
    limit 200
    for update skip locked
  ), upd as (
    update public.reminders r
    set claimed_at = now()
    from due
    where r.user_id = due.user_id and r.id = due.id
    returning r.user_id, r.id
  )
  select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'id', id)), '[]'::jsonb), count(*)
  into claimed, n
  from upd;

  if n = 0 then
    return 0; -- nothing due: no function call, no cost
  end if;

  select decrypted_secret into fn_url from vault.decrypted_secrets where name = 'send_push_url';
  select decrypted_secret into fn_secret from vault.decrypted_secrets where name = 'send_push_secret';
  if fn_url is null or fn_secret is null then
    raise warning 'Roz Qalam: reminder secrets are missing in Vault. See SETUP.md.';
    return 0;
  end if;

  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-roz-secret', fn_secret),
    body := jsonb_build_object('reminders', claimed),
    timeout_milliseconds := 20000
  );
  return n;
end $$;

revoke all on function private.dispatch_due_reminders() from public, anon, authenticated;

select cron.schedule('roz-qalam-reminders', '* * * * *', $$select private.dispatch_due_reminders()$$);
