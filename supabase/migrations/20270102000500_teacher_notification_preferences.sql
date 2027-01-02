begin;

create table public.teacher_notification_preferences (
  user_id uuid primary key references public.teachers(user_id) on delete cascade,
  telegram boolean not null default true,
  push boolean not null default true
);
alter table public.teacher_notification_preferences enable row level security;
revoke all on public.teacher_notification_preferences from public, anon, authenticated;

-- The existing before-update trigger runs when an account link is removed or replaced.
create or replace function public.clear_unlinked_teacher_devices() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.teacher_notification_preferences where user_id = old.user_id;
  delete from public.push_subscriptions where user_id = old.user_id;
  return new;
end;
$$;

create function public.teacher_notification_settings(p_endpoint text)
returns table (alerts_enabled boolean, telegram_linked boolean, telegram boolean, push boolean, current_device uuid)
language sql stable security definer set search_path = ''
as $$
  select t.alerts_enabled, t.telegram_chat_id is not null, coalesce(p.telegram,true), coalesce(p.push,true), d.id
  from public.teachers t
  left join public.teacher_notification_preferences p on p.user_id = t.user_id
  left join public.push_subscriptions d on d.user_id = t.user_id and d.endpoint = p_endpoint and d.disabled_at is null
  where t.user_id = auth.uid();
$$;

create function public.set_teacher_notification_channel(p_channel text, p_enabled boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if p_channel is null or p_channel not in ('telegram','push') or p_enabled is null then
    raise exception 'Invalid channel preference';
  end if;
  if not exists (select from public.teachers where user_id = auth.uid()) then
    raise exception 'Linked teacher required' using errcode = '42501';
  end if;
  insert into public.teacher_notification_preferences as pref (user_id, telegram, push)
    values (auth.uid(), p_channel <> 'telegram' or p_enabled, p_channel <> 'push' or p_enabled)
  on conflict (user_id) do update set
    telegram = case when p_channel = 'telegram' then p_enabled else pref.telegram end,
    push = case when p_channel = 'push' then p_enabled else pref.push end;
end;
$$;

create function public.remove_teacher_device(p_device uuid)
returns void language sql security definer set search_path = ''
as $$
  delete from public.push_subscriptions where user_id = auth.uid() and id = p_device;
$$;

revoke execute on function public.teacher_notification_settings(text),
  public.set_teacher_notification_channel(text,boolean), public.remove_teacher_device(uuid) from public, anon;
grant execute on function public.teacher_notification_settings(text),
  public.set_teacher_notification_channel(text,boolean), public.remove_teacher_device(uuid) to authenticated;

create or replace function public.due_teacher_deliveries()
returns table (session_id text, teacher_id uuid, starts_at timestamptz, reminder_kind text, destination text)
language sql stable set search_path = ''
as $$
  select s.id, t.id, s.starts_at, alarm.kind, dest.key
  from public.sessions s
  join public.teachers t on t.id = s.teacher_id
  left join public.teacher_notification_preferences pref on pref.user_id = t.user_id
  cross join public.teacher_reminder_settings settings
  cross join lateral (
    select case when s.starts_at > now() then 'advance' else 'start' end as kind
  ) alarm
  cross join lateral (
    select 'telegram' as key where t.telegram_chat_id is not null and coalesce(pref.telegram, true)
    union all
    select p.id::text from public.push_subscriptions p
      where p.user_id = t.user_id and p.disabled_at is null and coalesce(pref.push, true)
  ) dest
  left join public.teacher_reminder_delivery d
    on d.session_id = s.id and d.teacher_id = t.id and d.starts_at = s.starts_at
    and d.reminder_kind = alarm.kind and d.destination = dest.key
  where not s.demo and t.alerts_enabled
    and s.starts_at <= now() + make_interval(mins => settings.lead_minutes)
    and s.starts_at > now() - interval '5 minutes' and s.ends_at > now()
    and (d.session_id is null or (d.status = 'retry' and d.retry_at <= now()));
$$;

notify pgrst, 'reload schema';
commit;
