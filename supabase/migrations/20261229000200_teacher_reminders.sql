begin;

select cron.unschedule(jobid) from cron.job where jobname = 'daily-telegram-cairo';
drop function if exists public.dispatch_daily_telegram();

alter table public.teachers add column time_zone text not null default 'Africa/Cairo';
grant select (time_zone), insert (time_zone), update (time_zone) on public.teachers to authenticated;

create function public.validate_teacher_time_zone() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.time_zone <> 'UTC' and (
    new.time_zone !~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+)+$'
    or not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone)
  ) then
    raise exception 'Invalid teacher time zone' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger validate_teacher_time_zone before insert or update of time_zone on public.teachers
  for each row execute function public.validate_teacher_time_zone();

revoke execute on function public.validate_teacher_time_zone() from public, anon, authenticated;

alter table public.sessions add column teacher_time_zone text not null default 'Africa/Cairo';
create index sessions_reminder_date_idx on public.sessions (session_date) where not demo and teacher_id is not null;

create or replace function public.set_session_teacher_name() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.teacher_id is not null then
    select name, time_zone into new.teacher, new.teacher_time_zone
    from public.teachers where id = new.teacher_id for share;
  end if;
  return new;
end;
$$;

drop trigger set_session_teacher_name on public.sessions;
create trigger set_session_teacher_name
  before insert or update of teacher_id, teacher, teacher_time_zone on public.sessions
  for each row execute function public.set_session_teacher_name();

create or replace function public.sync_teacher_session_names() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.sessions set teacher = new.name, teacher_time_zone = new.time_zone where teacher_id = new.id;
  return new;
end;
$$;

drop trigger sync_teacher_session_names on public.teachers;
create trigger sync_teacher_session_names
  after update of name, time_zone on public.teachers
  for each row when (old.name is distinct from new.name or old.time_zone is distinct from new.time_zone)
  execute function public.sync_teacher_session_names();

create or replace function public.replace_schedule_week(p_source date, p_target date, p_expected_ids text[])
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_schedule_member() then
    raise exception 'Schedule access required' using errcode = '42501';
  end if;
  if p_source is null or p_target is null or p_target <= p_source
     or extract(dow from p_source) <> 6 or extract(dow from p_target) <> 6 then
    raise exception 'Select a later schedule week' using errcode = '22023';
  end if;

  lock table public.sessions in share row exclusive mode;
  if not exists (select 1 from public.sessions where session_date between p_source and p_source + 6)
     or array(select id from public.sessions where session_date between p_target and p_target + 6 order by id)
        <> array(select id from unnest(p_expected_ids) as expected(id) order by id) then
    raise exception 'Week changed since preview' using errcode = '40001';
  end if;

  delete from public.sessions where session_date between p_target and p_target + 6;
  insert into public.sessions
    (id, title, session_date, start_time, end_time, ends_next_day, teacher, teacher_id, teacher_time_zone,
     coordinator, room_id, meeting_url, demo, color)
  select gen_random_uuid()::text, title, p_target + (session_date - p_source), start_time, end_time,
    ends_next_day, teacher, teacher_id, teacher_time_zone, coordinator, room_id, meeting_url, false, color
  from public.sessions where session_date between p_source and p_source + 6;
end;
$$;

create table public.teacher_reminder_settings (
  singleton boolean primary key default true check (singleton),
  lead_minutes integer not null default 30 check (lead_minutes between 1 and 1440)
);
insert into public.teacher_reminder_settings default values;
alter table public.teacher_reminder_settings enable row level security;
revoke all on public.teacher_reminder_settings from public, anon, authenticated;
grant select, update (lead_minutes) on public.teacher_reminder_settings to authenticated;
create policy "Schedule members can manage reminder settings" on public.teacher_reminder_settings
  for all to authenticated using ((select public.is_schedule_member()))
  with check ((select public.is_schedule_member()));

create table public.teacher_reminder_delivery (
  session_id text not null references public.sessions(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  starts_at timestamptz not null,
  attempt_id uuid not null unique default gen_random_uuid(),
  attempts integer not null default 1,
  status text not null default 'sending' check (status in ('sending', 'retry', 'sent', 'failed', 'uncertain')),
  updated_at timestamptz not null default now(),
  retry_at timestamptz,
  primary key (session_id, teacher_id, starts_at)
);

alter table public.teacher_reminder_delivery enable row level security;
revoke all on public.teacher_reminder_delivery from public, anon, authenticated;
create index teacher_reminder_delivery_sending_idx on public.teacher_reminder_delivery (updated_at) where status = 'sending';
create index teacher_reminder_delivery_teacher_idx on public.teacher_reminder_delivery (teacher_id);

create function public.due_teacher_reminders()
returns table (session_id text, teacher_id uuid, starts_at timestamptz)
language sql stable set search_path = ''
as $$
  select s.id, t.id, timing.starts_at
  from public.sessions as s
  join public.teachers as t on t.id = s.teacher_id
  cross join public.teacher_reminder_settings as settings
  cross join lateral (select (s.session_date + s.start_time) at time zone t.time_zone as starts_at) as timing
  left join public.teacher_reminder_delivery as d
    on d.session_id = s.id and d.teacher_id = t.id and d.starts_at = timing.starts_at
  where not s.demo and t.telegram_chat_id is not null
    -- A 24-hour lead and IANA offsets fit in this indexed date range.
    and s.session_date between (now() at time zone 'UTC')::date - 1 and (now() at time zone 'UTC')::date + 2
    and timing.starts_at > now()
    and timing.starts_at <= now() + make_interval(mins => settings.lead_minutes)
    and (d.session_id is null or (d.status = 'retry' and d.retry_at <= now()));
$$;

create function public.claim_teacher_reminder() returns jsonb
language sql security definer set search_path = ''
as $$
  with next_reminder as (
    select due.session_id, due.teacher_id, due.starts_at
    from public.due_teacher_reminders() as due
    join public.sessions as s on s.id = due.session_id
    order by due.starts_at, due.session_id
    limit 1
    for update of s skip locked
  ), claimed as (
    insert into public.teacher_reminder_delivery as delivery (session_id, teacher_id, starts_at)
    select session_id, teacher_id, starts_at from next_reminder
    on conflict (session_id, teacher_id, starts_at) do update
      set attempt_id = gen_random_uuid(), attempts = delivery.attempts + 1,
          status = 'sending', updated_at = now(), retry_at = null
      where delivery.status = 'retry' and delivery.retry_at <= now()
    returning attempt_id, session_id, teacher_id, starts_at
  )
  select jsonb_build_object(
    'attempt_id', c.attempt_id, 'chat_id', t.telegram_chat_id::text,
    'title', s.title, 'meeting_url', s.meeting_url, 'time_zone', t.time_zone,
    'local_date', (c.starts_at at time zone t.time_zone)::date,
    'local_time', (c.starts_at at time zone t.time_zone)::time
  )
  from claimed as c
  join public.sessions as s on s.id = c.session_id
  join public.teachers as t on t.id = c.teacher_id;
$$;

create function public.finish_teacher_reminder(p_attempt_id uuid, p_status text, p_retry_seconds integer default 60)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if p_status is null or p_status not in ('sent', 'retry', 'failed', 'uncertain') then
    raise exception 'Invalid reminder status' using errcode = '22023';
  end if;

  update public.teacher_reminder_delivery
  set status = case when p_status = 'retry' and attempts >= 5 then 'failed' else p_status end,
      retry_at = case when p_status = 'retry' and attempts < 5
        then now() + make_interval(secs => greatest(p_retry_seconds, 1)) end,
      updated_at = now()
  where attempt_id = p_attempt_id and status = 'sending';
end;
$$;

revoke execute on function public.due_teacher_reminders(), public.claim_teacher_reminder(),
  public.finish_teacher_reminder(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.claim_teacher_reminder(), public.finish_teacher_reminder(uuid, text, integer)
  to service_role;

create function public.dispatch_teacher_reminders() returns void
language plpgsql set search_path = ''
as $$
declare
  endpoint text;
  secret text;
begin
  -- An interrupted HTTP send may have reached Telegram. Keep it for review rather than resending it.
  update public.teacher_reminder_delivery set status = 'uncertain', updated_at = now()
  where status = 'sending' and updated_at < now() - interval '2 minutes';

  if not exists (select 1 from public.due_teacher_reminders()) then return; end if;

  select decrypted_secret into endpoint from vault.decrypted_secrets where name = 'telegram_reminder_function_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'telegram_cron_secret';
  if endpoint is null or secret is null then return; end if;

  perform net.http_post(url := endpoint,
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
end;
$$;

revoke execute on function public.dispatch_teacher_reminders() from public, anon, authenticated;
select cron.schedule('teacher-telegram-reminders', '* * * * *', 'select public.dispatch_teacher_reminders()');

commit;
