begin;

-- Sessions are public. Keep the editor's records out of get_schedule and
-- away from weekly copies, which have their own session IDs.
create table public.session_progress (
  session_id text primary key references public.sessions(id) on delete cascade,
  completed boolean not null default false,
  notes text not null default '',
  revision integer not null default 1 check (revision > 0)
);

alter table public.session_progress enable row level security;
revoke all on public.session_progress from public, anon, authenticated;
grant select, insert, update (completed, notes, revision) on public.session_progress to authenticated;
create policy "Editors manage session progress" on public.session_progress
  for all to authenticated
  using ((select public.is_schedule_member()))
  with check ((select public.is_schedule_member()));

-- Keep local notes and completion when importing a schedule for the first time.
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

  insert into public.session_progress (session_id, completed, notes)
  select id, coalesce(completed, false), coalesce(notes, '')
  from jsonb_to_recordset(p_sessions) as s(id text, completed boolean, notes text)
  where completed or notes <> '';
end;
$$;

notify pgrst, 'reload schema';
commit;
