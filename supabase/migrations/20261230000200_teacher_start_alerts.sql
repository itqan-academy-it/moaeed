begin;

-- Every delivery recorded before this migration was an advance reminder.
-- Keep its state, including any pending retry, separate from the start alert.
alter table public.teacher_reminder_delivery
  add column reminder_kind text not null default 'advance' check (reminder_kind in ('advance', 'start')),
  drop constraint teacher_reminder_delivery_pkey,
  add primary key (session_id, teacher_id, starts_at, reminder_kind);

-- The dispatcher and the worker both use the same non-overlapping windows.
-- Allow a late cron tick or a short retry, but never announce an ended session.
drop function public.due_teacher_reminders();
create function public.due_teacher_reminders()
returns table (session_id text, teacher_id uuid, starts_at timestamptz, reminder_kind text)
language sql stable set search_path = ''
as $$
  select s.id, t.id, s.starts_at, alarm.kind
  from public.sessions s
  join public.teachers t on t.id = s.teacher_id
  cross join public.teacher_reminder_settings settings
  cross join lateral (
    select case when s.starts_at > now() then 'advance' else 'start' end as kind
  ) alarm
  left join public.teacher_reminder_delivery d
    on d.session_id = s.id and d.teacher_id = t.id and d.starts_at = s.starts_at
    and d.reminder_kind = alarm.kind
  where not s.demo and t.alerts_enabled and t.telegram_chat_id is not null
    and s.starts_at <= now() + make_interval(mins => settings.lead_minutes)
    and s.starts_at > now() - interval '5 minutes' and s.ends_at > now()
    and (d.session_id is null or (d.status = 'retry' and d.retry_at <= now()));
$$;
revoke execute on function public.due_teacher_reminders() from public, anon, authenticated;

create or replace function public.claim_teacher_reminder() returns jsonb
language sql security definer set search_path = ''
as $$
  with next_reminder as (
    select due.session_id, due.teacher_id, due.starts_at, due.reminder_kind
    from public.due_teacher_reminders() due
    join public.sessions s on s.id = due.session_id
    order by due.starts_at, due.session_id
    limit 1
    for update of s skip locked
  ), claimed as (
    insert into public.teacher_reminder_delivery as delivery (session_id, teacher_id, starts_at, reminder_kind)
    select session_id, teacher_id, starts_at, reminder_kind from next_reminder
    on conflict (session_id, teacher_id, starts_at, reminder_kind) do update
      set attempt_id = gen_random_uuid(), attempts = delivery.attempts + 1,
          status = 'sending', updated_at = now(), retry_at = null
      where delivery.status = 'retry' and delivery.retry_at <= now()
    returning attempt_id, session_id, teacher_id, starts_at, reminder_kind
  )
  select jsonb_build_object(
    'attempt_id', c.attempt_id, 'chat_id', t.telegram_chat_id::text,
    'reminder_kind', c.reminder_kind, 'notes', coalesce(p.notes, ''),
    'title', s.title, 'meeting_url', s.meeting_url, 'time_zone', t.time_zone, 'time_zone_label', z.label,
    'local_date', local_start.value::date, 'local_time', local_start.value::time
  )
  from claimed c
  join public.sessions s on s.id = c.session_id
  join public.teachers t on t.id = c.teacher_id
  join public.time_zones z on z.id = t.time_zone
  left join public.session_progress p on p.session_id = c.session_id
  cross join lateral (
    select case when z.iana_name is not null then c.starts_at at time zone z.iana_name
      else (c.starts_at at time zone 'UTC') + make_interval(mins => z.utc_offset_minutes)
    end as value
  ) local_start;
$$;
revoke execute on function public.claim_teacher_reminder() from public, anon, authenticated;
grant execute on function public.claim_teacher_reminder() to service_role;

notify pgrst, 'reload schema';
commit;
