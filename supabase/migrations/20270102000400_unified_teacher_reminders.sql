begin;

-- Existing rows represent Telegram sends. A push destination is a subscription UUID.
alter table public.teacher_reminder_delivery
  add column destination text not null default 'telegram',
  drop constraint teacher_reminder_delivery_pkey,
  add primary key (session_id, teacher_id, starts_at, reminder_kind, destination);

create function public.due_teacher_deliveries()
returns table (session_id text, teacher_id uuid, starts_at timestamptz, reminder_kind text, destination text)
language sql stable set search_path = ''
as $$
  select s.id, t.id, s.starts_at, alarm.kind, dest.key
  from public.sessions s
  join public.teachers t on t.id = s.teacher_id
  cross join public.teacher_reminder_settings settings
  cross join lateral (
    select case when s.starts_at > now() then 'advance' else 'start' end as kind
  ) alarm
  cross join lateral (
    select 'telegram' as key where t.telegram_chat_id is not null
    union all
    select p.id::text from public.push_subscriptions p
      where p.user_id = t.user_id and p.disabled_at is null
  ) dest
  left join public.teacher_reminder_delivery d
    on d.session_id = s.id and d.teacher_id = t.id and d.starts_at = s.starts_at
    and d.reminder_kind = alarm.kind and d.destination = dest.key
  where not s.demo and t.alerts_enabled
    and s.starts_at <= now() + make_interval(mins => settings.lead_minutes)
    and s.starts_at > now() - interval '5 minutes' and s.ends_at > now()
    and (d.session_id is null or (d.status = 'retry' and d.retry_at <= now()));
$$;
revoke execute on function public.due_teacher_deliveries() from public, anon, authenticated;

create or replace function public.due_teacher_reminders()
returns table (session_id text, teacher_id uuid, starts_at timestamptz, reminder_kind text)
language sql stable set search_path = ''
as $$
  select session_id, teacher_id, starts_at, reminder_kind
  from public.due_teacher_deliveries() where destination = 'telegram';
$$;

create function public.claim_teacher_delivery(p_push boolean) returns jsonb
language sql security definer set search_path = ''
as $$
  with candidate as (
    select * from public.due_teacher_deliveries()
    where (destination <> 'telegram') = p_push
    order by starts_at, session_id, destination
    limit 1
  ), claimed as (
    insert into public.teacher_reminder_delivery as d (session_id,teacher_id,starts_at,reminder_kind,destination)
    select session_id,teacher_id,starts_at,reminder_kind,destination from candidate
    on conflict (session_id,teacher_id,starts_at,reminder_kind,destination) do update
      set attempt_id = gen_random_uuid(), attempts = d.attempts + 1,
          status = 'sending', updated_at = now(), retry_at = null
      where d.status = 'retry' and d.retry_at <= now()
    returning *
  )
  select jsonb_build_object(
    'attempt_id', c.attempt_id, 'reminder_kind', c.reminder_kind,
    'title', s.title, 'time_zone', t.time_zone, 'time_zone_label', z.label,
    'local_date', local_start.value::date, 'local_time', local_start.value::time
  ) || case when p_push then jsonb_build_object(
    'endpoint', device.endpoint, 'p256dh', device.p256dh, 'auth', device.auth,
    'session_id', s.id, 'starts_at', s.starts_at,
    'expires_at', case when c.reminder_kind = 'advance' then s.starts_at
      else least(s.ends_at, s.starts_at + interval '5 minutes') end
  ) else jsonb_build_object(
    'chat_id', t.telegram_chat_id::text, 'notes', coalesce(p.notes, ''), 'meeting_url', s.meeting_url
  ) end
  from claimed c
  join public.sessions s on s.id = c.session_id
  join public.teachers t on t.id = c.teacher_id
  join public.time_zones z on z.id = t.time_zone
  left join public.push_subscriptions device on device.id = nullif(c.destination,'telegram')::uuid
  left join public.session_progress p on p.session_id = c.session_id
  cross join lateral (
    select case when z.iana_name is not null then c.starts_at at time zone z.iana_name
      else (c.starts_at at time zone 'UTC') + make_interval(mins => z.utc_offset_minutes)
    end as value
  ) local_start;
$$;
revoke execute on function public.claim_teacher_delivery(boolean) from public, anon, authenticated;
grant execute on function public.claim_teacher_delivery(boolean) to service_role;

-- Preserve the Telegram RPC during rolling deployment.
create or replace function public.claim_teacher_reminder() returns jsonb
language sql security definer set search_path = ''
as $$ select public.claim_teacher_delivery(false); $$;

create function public.expire_teacher_push(p_attempt_id uuid) returns void
language sql security definer set search_path = ''
as $$
  with expired as (
    update public.teacher_reminder_delivery set status = 'failed', updated_at = now()
    where attempt_id = p_attempt_id and destination <> 'telegram' and status = 'sending'
    returning destination
  )
  delete from public.push_subscriptions p using expired e where p.id = e.destination::uuid;
$$;
revoke execute on function public.expire_teacher_push(uuid) from public, anon, authenticated;
grant execute on function public.expire_teacher_push(uuid) to service_role;

create or replace function public.dispatch_teacher_reminders() returns void
language plpgsql set search_path = ''
as $$
declare
  endpoint text;
  secret text;
begin
  -- An interrupted HTTP send may have reached the provider. Keep it for review rather than resending it.
  update public.teacher_reminder_delivery set status = 'uncertain', updated_at = now()
  where status = 'sending' and updated_at < now() - interval '2 minutes';

  if not exists (select 1 from public.due_teacher_deliveries()) then return; end if;

  select decrypted_secret into endpoint from vault.decrypted_secrets where name = 'telegram_reminder_function_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'telegram_cron_secret';
  if endpoint is null or secret is null then return; end if;

  perform net.http_post(url := endpoint,
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
end;
$$;

revoke execute on function public.dispatch_teacher_reminders() from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
