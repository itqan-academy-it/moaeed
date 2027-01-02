begin;

-- A schedule assignment belongs to the teacher even if the login is removed.
alter table public.teachers
  add column user_id uuid unique references auth.users(id) on delete set null,
  add column account_linked_at timestamptz,
  add constraint teachers_link_consistent check ((user_id is null) = (account_linked_at is null));

create function public.track_teacher_account_link() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.account_linked_at := case when new.user_id is not null then now() end;
  return new;
end;
$$;
revoke execute on function public.track_teacher_account_link() from public, anon, authenticated;
create trigger teacher_account_link before insert or update of user_id on public.teachers
  for each row execute function public.track_teacher_account_link();

-- The existing member policy still controls all writes. Linking never grants membership.
grant select (user_id, account_linked_at) on public.teachers to authenticated;
create policy "Teachers can read their own profile" on public.teachers
  for select to authenticated using (user_id = (select auth.uid()));

-- Keep invitation addresses separate from the directory and from Telegram invitations.
create table public.teacher_invitations (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  email text check (email = lower(btrim(email)) and char_length(email) between 3 and 254),
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  revoked_at timestamptz,
  check (expires_at > created_at),
  check (accepted_at is null or revoked_at is null)
);
create unique index teacher_invitations_pending on public.teacher_invitations(teacher_id)
  where accepted_at is null and revoked_at is null;
create index teacher_invitations_history on public.teacher_invitations(teacher_id, created_at desc);
alter table public.teacher_invitations enable row level security;
revoke all on public.teacher_invitations from public, anon, authenticated;
grant select (id, teacher_id, created_by, email, created_at, expires_at, accepted_at, revoked_at)
  on public.teacher_invitations to authenticated;
create policy "Members can inspect invitation status" on public.teacher_invitations
  for select to authenticated using ((select public.is_schedule_member()));

create function public.issue_teacher_app_invite(p_teacher_id uuid, p_email text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  code text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  invitation public.teacher_invitations;
begin
  if not public.is_schedule_member() then
    raise exception 'Schedule access required' using errcode = '42501';
  end if;
  perform 1 from public.teachers where id = p_teacher_id and user_id is null for update;
  if not found then raise exception 'Teacher unavailable for invitation'; end if;

  update public.teacher_invitations set revoked_at = now()
    where teacher_id = p_teacher_id and accepted_at is null and revoked_at is null;
  insert into public.teacher_invitations (teacher_id, created_by, email, token_hash)
    values (p_teacher_id, auth.uid(), nullif(lower(btrim(p_email)), ''), sha256(convert_to(code, 'UTF8')))
    returning * into invitation;
  return jsonb_build_object('id', invitation.id, 'code', code, 'expires_at', invitation.expires_at);
end;
$$;

create function public.revoke_teacher_app_invite(p_invitation_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_schedule_member() then
    raise exception 'Schedule access required' using errcode = '42501';
  end if;
  update public.teacher_invitations set revoked_at = now()
    where id = p_invitation_id and accepted_at is null and revoked_at is null;
end;
$$;

create function public.accept_teacher_app_invite(p_code text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  account uuid := auth.uid();
  verified_email text;
  target uuid;
  digest bytea := sha256(convert_to(p_code, 'UTF8'));
begin
  select lower(email) into verified_email from auth.users
    where id = account and email_confirmed_at is not null;
  if verified_email is null then
    raise exception 'Verified email required' using errcode = '42501';
  end if;

  -- Lock in the same order as issuance, then recheck the invitation before consuming it.
  select t.id into target from public.teachers t
    join public.teacher_invitations i on i.teacher_id = t.id
    where i.token_hash = digest and t.user_id is null for update of t;
  update public.teacher_invitations set accepted_at = now()
    where teacher_id = target and token_hash = digest and expires_at > clock_timestamp()
      and revoked_at is null and accepted_at is null and (email is null or email = verified_email);
  if not found then raise exception 'Invitation unavailable'; end if;
  update public.teachers set user_id = account where id = target;
  return target;
end;
$$;

revoke execute on function public.issue_teacher_app_invite(uuid,text),
  public.revoke_teacher_app_invite(uuid), public.accept_teacher_app_invite(text)
  from public, anon, authenticated;
grant execute on function public.issue_teacher_app_invite(uuid,text),
  public.revoke_teacher_app_invite(uuid), public.accept_teacher_app_invite(text)
  to authenticated;

commit;
