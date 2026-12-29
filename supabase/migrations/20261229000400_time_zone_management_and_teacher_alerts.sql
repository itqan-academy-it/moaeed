begin;

alter table public.teachers add column alerts_enabled boolean not null default true;
grant select (alerts_enabled), insert (alerts_enabled), update (alerts_enabled)
  on public.teachers to authenticated;

-- Sessions use their assigned teacher's zone. The existing teachers_time_zone_fk
-- prevents deletion even when a teacher is assigned after the settings page loads.
create index teachers_time_zone_idx on public.teachers (time_zone);
grant insert (iana_name), update (label, utc_offset_minutes, iana_name), delete
  on public.time_zones to authenticated;
alter policy "Members can add fixed time zones" on public.time_zones rename to "Members can add time zones";
create policy "Members can edit time zones" on public.time_zones for update to authenticated
  using ((select public.is_schedule_member())) with check ((select public.is_schedule_member()));
create policy "Members can delete unused time zones" on public.time_zones for delete to authenticated
  using ((select public.is_schedule_member()));

-- An unused Cairo row can be removed or recreated with a different id.
create function public.default_teacher_time_zone() returns text
language sql stable security invoker set search_path = ''
as $$
  select id from public.time_zones
  order by (iana_name is distinct from 'Africa/Cairo'), label
  limit 1;
$$;
revoke execute on function public.default_teacher_time_zone() from public, anon;
grant execute on function public.default_teacher_time_zone() to authenticated, service_role;
alter table public.teachers alter column time_zone set default public.default_teacher_time_zone();

-- Both the cron dispatcher and each individual claim (including retries)
-- consult this query. Opting out leaves Telegram linkage and delivery history intact.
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
  where not s.demo and t.alerts_enabled and t.telegram_chat_id is not null
    and s.starts_at > now() and s.starts_at <= now() + make_interval(mins => settings.lead_minutes)
    and (d.session_id is null or (d.status = 'retry' and d.retry_at <= now()));
$$;

notify pgrst, 'reload schema';
commit;
