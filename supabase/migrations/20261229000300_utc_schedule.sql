begin;
set local time zone 'UTC';

-- Existing IANA identifiers remain valid teacher preferences. New fixed offsets
-- need only a label and a signed number of minutes east of UTC.
create table public.time_zones (
  id text primary key default gen_random_uuid()::text,
  label text not null unique check (label = btrim(label) and char_length(label) between 1 and 80 and label !~ '[[:cntrl:]]'),
  utc_offset_minutes smallint not null check (utc_offset_minutes between -720 and 840),
  iana_name text unique
);
comment on column public.time_zones.utc_offset_minutes is
  'Signed minutes east of UTC. For named regions the IANA rules determine the offset on the session date.';

insert into public.time_zones(id, label, utc_offset_minutes, iana_name) values
  ('Africa/Cairo', 'القاهرة', 120, 'Africa/Cairo'),
  ('Asia/Riyadh', 'مكة المكرمة', 180, 'Asia/Riyadh');
insert into public.time_zones(id, label, utc_offset_minutes, iana_name)
select distinct t.time_zone, t.time_zone, extract(epoch from z.utc_offset)::integer / 60, t.time_zone
from public.teachers t join pg_catalog.pg_timezone_names z on z.name = t.time_zone
on conflict (id) do nothing;

alter table public.time_zones enable row level security;
revoke all on public.time_zones from public, anon, authenticated;
grant select on public.time_zones to anon, authenticated;
grant insert (label, utc_offset_minutes) on public.time_zones to authenticated;
create policy "Anyone can read time zones" on public.time_zones for select to anon, authenticated using (true);
create policy "Members can add fixed time zones" on public.time_zones for insert to authenticated
  with check ((select public.is_schedule_member()));

drop trigger validate_teacher_time_zone on public.teachers;
drop function public.validate_teacher_time_zone();
alter table public.teachers add constraint teachers_time_zone_fk foreign key (time_zone) references public.time_zones(id);

create function public.validate_iana_name() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.iana_name is not null and not exists (
    select 1 from pg_catalog.pg_timezone_names where name = new.iana_name
  ) then
    raise exception 'Unknown IANA time zone' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke execute on function public.validate_iana_name() from public, anon, authenticated;
create trigger validate_iana_name before insert or update of iana_name on public.time_zones
  for each row execute function public.validate_iana_name();

-- The old start was a wall clock in the saved teacher zone (Cairo for
-- unassigned rows). Preserve the elapsed duration entered in the old form.
alter table public.sessions add column starts_at timestamptz, add column ends_at timestamptz;
update public.sessions
set starts_at = (session_date + start_time) at time zone teacher_time_zone,
    ends_at = ((session_date + start_time) at time zone teacher_time_zone)
      + (end_time - start_time) + case when ends_next_day then interval '24 hours' else interval '0' end;

drop trigger set_session_teacher_name on public.sessions;
drop trigger sync_teacher_session_names on public.teachers;
alter table public.sessions
  alter column starts_at set not null, alter column ends_at set not null,
  add constraint sessions_time_range_check check (isfinite(starts_at) and isfinite(ends_at) and ends_at > starts_at),
  drop column session_date, drop column start_time, drop column end_time, drop column ends_next_day,
  drop column teacher_time_zone;
create index sessions_starts_at_idx on public.sessions(starts_at);

create or replace function public.set_session_teacher_name() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.teacher_id is not null then
    select name into new.teacher from public.teachers where id = new.teacher_id for share;
  end if;
  return new;
end;
$$;
create trigger set_session_teacher_name before insert or update of teacher_id, teacher on public.sessions
  for each row execute function public.set_session_teacher_name();

create or replace function public.sync_teacher_session_names() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.sessions set teacher = new.name where teacher_id = new.id;
  return new;
end;
$$;
create trigger sync_teacher_session_names after update of name on public.teachers
  for each row when (old.name is distinct from new.name) execute function public.sync_teacher_session_names();

create or replace function public.get_schedule() returns jsonb
language sql stable security invoker set search_path = '' set timezone = 'UTC'
as $$
  select jsonb_build_object(
    'rooms', coalesce((select jsonb_agg(r order by r.name) from public.rooms r), '[]'::jsonb),
    -- Keep older, already open schedule pages readable during the frontend
    -- rollout. These four Cairo fields are derived, never stored or scheduled.
    'sessions', coalesce((select jsonb_agg(to_jsonb(s) || jsonb_build_object(
      'session_date', legacy.local_start::date, 'start_time', legacy.local_start::time,
      'end_time', legacy.local_end::time, 'ends_next_day', legacy.local_end::date > legacy.local_start::date
    )) from public.sessions s cross join lateral (
      select s.starts_at at time zone 'Africa/Cairo' as local_start, s.ends_at at time zone 'Africa/Cairo' as local_end
    ) legacy), '[]'::jsonb),
    'time_zones', coalesce((select jsonb_agg(z order by z.label) from public.time_zones z), '[]'::jsonb)
  );
$$;

create or replace function public.import_schedule(p_rooms text[], p_sessions jsonb) returns void
language plpgsql security invoker set search_path = '' set timezone = 'UTC'
as $$
begin
  if not public.is_schedule_member() then
    raise exception 'Schedule access required' using errcode = '42501';
  end if;
  lock table public.rooms, public.sessions in share row exclusive mode;
  if exists (select 1 from public.rooms) or exists (select 1 from public.sessions) then
    raise exception 'Import requires an empty schedule' using errcode = 'P0001';
  end if;
  insert into public.rooms (name) select distinct name from unnest(p_rooms) as room(name);
  insert into public.sessions (id, title, starts_at, ends_at, teacher, coordinator, room_id, meeting_url, demo, color)
  select s.id, s.title, s.starts_at, s.ends_at, s.teacher, s.coordinator,
    r.id, s.meeting_url, s.demo, coalesce(s.color, 'rose')
  from jsonb_to_recordset(p_sessions) as s(
    id text, title text, starts_at timestamptz, ends_at timestamptz,
    teacher text, coordinator text, room text, meeting_url text, demo boolean, color text
  )
  left join public.rooms r on r.name = s.room;
end;
$$;

-- Match the browser's preview even when UTC crosses a week boundary.
-- Copy the local start and elapsed duration across DST changes.
drop function public.replace_schedule_week(date, date, text[]);
create function public.replace_schedule_week(p_source date, p_target date, p_expected_ids text[], p_time_zone text default 'Africa/Cairo')
returns void language plpgsql security invoker set search_path = '' set timezone = 'UTC'
as $$
declare
  source_start timestamptz;
  source_end timestamptz;
  target_start timestamptz;
  target_end timestamptz;
begin
  if not public.is_schedule_member() then
    raise exception 'Schedule access required' using errcode = '42501';
  end if;
  if p_source is null or p_target is null or p_target <= p_source
     or extract(dow from p_source) <> 6 or extract(dow from p_target) <> 6
     or not exists (select from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'Select a later schedule week and valid time zone' using errcode = '22023';
  end if;
  source_start := p_source::timestamp at time zone p_time_zone;
  source_end := (p_source + 7)::timestamp at time zone p_time_zone;
  target_start := p_target::timestamp at time zone p_time_zone;
  target_end := (p_target + 7)::timestamp at time zone p_time_zone;

  lock table public.sessions in share row exclusive mode;
  if not exists (select 1 from public.sessions where starts_at >= source_start and starts_at < source_end)
     or array(select id from public.sessions where starts_at >= target_start and starts_at < target_end order by id)
        <> array(select id from unnest(p_expected_ids) as expected(id) order by id) then
    raise exception 'Week changed since preview' using errcode = '40001';
  end if;
  delete from public.sessions where starts_at >= target_start and starts_at < target_end;
  insert into public.sessions
    (id, title, starts_at, ends_at, teacher, teacher_id, coordinator, room_id, meeting_url, demo, color)
  select gen_random_uuid()::text, title, copied.start_at, copied.start_at + (ends_at - starts_at),
    teacher, teacher_id, coordinator, room_id, meeting_url, false, color
  from public.sessions
  cross join lateral (
    select ((starts_at at time zone p_time_zone) + (p_target - p_source) * interval '1 day')
      at time zone p_time_zone as start_at
  ) copied
  where starts_at >= source_start and starts_at < source_end;
end;
$$;
revoke execute on function public.replace_schedule_week(date, date, text[], text) from public, anon;
grant execute on function public.replace_schedule_week(date, date, text[], text) to authenticated;

create or replace function public.due_teacher_reminders()
returns table (session_id text, teacher_id uuid, starts_at timestamptz)
language sql stable set search_path = ''
as $$
  select s.id, t.id, s.starts_at
  from public.sessions s
  join public.teachers t on t.id = s.teacher_id
  cross join public.teacher_reminder_settings settings
  left join public.teacher_reminder_delivery d
    on d.session_id = s.id and d.teacher_id = t.id and d.starts_at = s.starts_at
  where not s.demo and t.telegram_chat_id is not null
    and s.starts_at > now() and s.starts_at <= now() + make_interval(mins => settings.lead_minutes)
    and (d.session_id is null or (d.status = 'retry' and d.retry_at <= now()));
$$;

create or replace function public.claim_teacher_reminder() returns jsonb
language sql security definer set search_path = ''
as $$
  with next_reminder as (
    select due.session_id, due.teacher_id, due.starts_at
    from public.due_teacher_reminders() due
    join public.sessions s on s.id = due.session_id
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
    'title', s.title, 'meeting_url', s.meeting_url, 'time_zone', t.time_zone, 'time_zone_label', z.label,
    'local_date', local_start.value::date, 'local_time', local_start.value::time
  )
  from claimed c
  join public.sessions s on s.id = c.session_id
  join public.teachers t on t.id = c.teacher_id
  join public.time_zones z on z.id = t.time_zone
  cross join lateral (
    select case when z.iana_name is not null then c.starts_at at time zone z.iana_name
      else (c.starts_at at time zone 'UTC') + make_interval(mins => z.utc_offset_minutes)
    end as value
  ) local_start;
$$;

commit;
