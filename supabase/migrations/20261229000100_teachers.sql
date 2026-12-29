begin;

create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 100),
  telegram_chat_id bigint unique check (telegram_chat_id > 0),
  telegram_linked_at timestamptz,
  telegram_invite_hash bytea unique,
  telegram_invite_expires_at timestamptz,
  check ((telegram_chat_id is null) = (telegram_linked_at is null)),
  check ((telegram_invite_hash is null) = (telegram_invite_expires_at is null))
);

create unique index teachers_name_idx on public.teachers (lower(name));

alter table public.teachers enable row level security;
revoke all on public.teachers from public, anon, authenticated;
grant select (id, name, telegram_linked_at, telegram_invite_expires_at),
      insert (name), update (name), delete on public.teachers to authenticated;

create policy "Members can manage teachers" on public.teachers
  for all to authenticated
  using ((select public.is_schedule_member()))
  with check ((select public.is_schedule_member()));

alter table public.sessions
  add column teacher_id uuid references public.teachers (id) on delete set null;
create index sessions_teacher_id_idx on public.sessions (teacher_id);

create function public.set_session_teacher_name() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.teacher_id is not null then
    select name into new.teacher from public.teachers where id = new.teacher_id for share;
  end if;
  return new;
end;
$$;

create trigger set_session_teacher_name
  before insert or update of teacher_id, teacher on public.sessions
  for each row execute function public.set_session_teacher_name();

create function public.sync_teacher_session_names() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.sessions set teacher = new.name where teacher_id = new.id;
  return new;
end;
$$;

create trigger sync_teacher_session_names
  after update of name on public.teachers
  for each row when (old.name is distinct from new.name)
  execute function public.sync_teacher_session_names();

revoke execute on function public.set_session_teacher_name(), public.sync_teacher_session_names()
  from public, anon, authenticated;

create function public.issue_teacher_telegram_invite(p_teacher_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  invite_code text := replace(gen_random_uuid()::text, '-', '');
  expires_at timestamptz := now() + interval '7 days';
begin
  if not public.is_schedule_member() then
    raise exception 'Schedule access required' using errcode = '42501';
  end if;

  update public.teachers
  set telegram_invite_hash = sha256(convert_to(invite_code, 'UTF8')), telegram_invite_expires_at = expires_at
  where id = p_teacher_id and telegram_chat_id is null;

  if not found then
    raise exception 'Teacher is unavailable for an invite' using errcode = 'P0001';
  end if;

  return jsonb_build_object('code', invite_code, 'expires_at', expires_at);
end;
$$;

create function public.clear_teacher_telegram(p_teacher_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_schedule_member() then
    raise exception 'Schedule access required' using errcode = '42501';
  end if;

  update public.teachers
  set telegram_chat_id = null, telegram_linked_at = null,
      telegram_invite_hash = null, telegram_invite_expires_at = null
  where id = p_teacher_id;

  if not found then
    raise exception 'Teacher no longer exists' using errcode = 'P0001';
  end if;
end;
$$;

create function public.redeem_teacher_telegram_invite(p_code text, p_chat_id bigint) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  teacher public.teachers%rowtype;
begin
  if p_code is null or p_code !~ '^[a-f0-9]{32}$' or p_chat_id is null or p_chat_id <= 0 then
    return 'invalid';
  end if;

  select * into teacher from public.teachers
  where telegram_invite_hash = sha256(convert_to(p_code, 'UTF8'))
  for update;

  if not found or teacher.telegram_invite_expires_at <= now() then return 'invalid'; end if;
  if teacher.telegram_chat_id = p_chat_id then return 'connected'; end if;
  if teacher.telegram_chat_id is not null then return 'invalid'; end if;

  update public.teachers set telegram_chat_id = p_chat_id, telegram_linked_at = now() where id = teacher.id;
  return 'connected';
exception when unique_violation then
  return 'chat_in_use';
end;
$$;

revoke execute on function public.issue_teacher_telegram_invite(uuid), public.clear_teacher_telegram(uuid)
  from public, anon, authenticated;
grant execute on function public.issue_teacher_telegram_invite(uuid), public.clear_teacher_telegram(uuid)
  to authenticated;
revoke execute on function public.redeem_teacher_telegram_invite(text, bigint) from public, anon, authenticated;
grant execute on function public.redeem_teacher_telegram_invite(text, bigint) to service_role;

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
    (id, title, session_date, start_time, end_time, ends_next_day, teacher, teacher_id, coordinator, room_id, meeting_url, demo, color)
  select gen_random_uuid()::text, title, p_target + (session_date - p_source), start_time, end_time,
    ends_next_day, teacher, teacher_id, coordinator, room_id, meeting_url, false, color
  from public.sessions where session_date between p_source and p_source + 6;
end;
$$;

commit;
