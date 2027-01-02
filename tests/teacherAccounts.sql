-- Run in a disposable migrated database with Supabase Auth roles.
begin;
do $$ begin
  assert not exists (select from public.teachers);
  assert not has_function_privilege('anon', 'public.accept_teacher_app_invite(text)', 'execute');
  assert not has_column_privilege('authenticated', 'public.teacher_invitations', 'token_hash', 'select');
  assert not has_column_privilege('authenticated', 'public.teachers', 'user_id', 'update');
end $$;

insert into auth.users (id, email, email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000001','admin@example.test',now()),
 ('00000000-0000-4000-8000-000000000002','teacher@example.test',now());
insert into public.schedule_members (user_id) values ('00000000-0000-4000-8000-000000000001');
insert into public.teachers (name, time_zone) values ('First','Africa/Cairo'), ('Second','Africa/Cairo');
insert into public.sessions (id,title,teacher,teacher_id,starts_at,ends_at,meeting_url)
  select 'lesson','Lesson',name,id,now(),now()+interval '1 hour','' from public.teachers where name='First';

set local role authenticated;
do $$
declare
  target uuid;
  second_id uuid;
  old_code text;
  invite jsonb;
  other jsonb;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
  select id into strict target from public.teachers where name='First';
  select id into strict second_id from public.teachers where name='Second';
  old_code := public.issue_teacher_app_invite(target)->>'code';
  invite := public.issue_teacher_app_invite(target,' Teacher@Example.test ');
  other := public.issue_teacher_app_invite(second_id);
  assert has_function_privilege('anon', 'public.teacher_app_invite_available(text)', 'execute');
  assert public.teacher_app_invite_available(invite->>'code');
  assert not public.teacher_app_invite_available(old_code);
  assert not public.teacher_app_invite_available('invalid');
  assert exists (select from public.teacher_invitations where teacher_id=target and revoked_at is not null);
  begin
    perform public.accept_teacher_app_invite(invite->>'code');
    assert false, 'Wrong email accepted';
  exception when raise_exception then null; end;

  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
  assert not exists (select id from public.teachers);
  begin
    perform public.issue_teacher_app_invite(target);
    assert false, 'Non-member issued an invite';
  exception when insufficient_privilege then null; end;
  begin
    perform public.accept_teacher_app_invite(old_code);
    assert false, 'Replaced code accepted';
  exception when raise_exception then null; end;
  assert public.accept_teacher_app_invite(invite->>'code') = target;
  assert not public.teacher_app_invite_available(invite->>'code');
  assert not public.is_schedule_member();
  assert (select count(id) from public.teachers) = 1;
  assert (select account_linked_at is not null from public.teachers where id=target);
  assert not exists (select id from public.teacher_invitations);
  update public.teachers set name='Unauthorized' where id=target;
  assert not found;
  begin
    perform public.accept_teacher_app_invite(invite->>'code');
    assert false, 'Reused code accepted';
  exception when raise_exception then null; end;
  begin
    perform public.accept_teacher_app_invite(other->>'code');
    assert false, 'Two profiles linked to one account';
  exception when unique_violation then null; end;
end $$;
reset role;

do $$
declare
  invite jsonb;
  target uuid;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
  select id into target from public.teachers where name='Second';
  invite := public.issue_teacher_app_invite(target);
  perform public.revoke_teacher_app_invite((invite->>'id')::uuid);
  begin
    perform public.accept_teacher_app_invite(invite->>'code');
    assert false, 'Revoked code accepted';
  exception when raise_exception then null; end;
  invite := public.issue_teacher_app_invite(target);
  update public.teacher_invitations set created_at=now()-interval '8 days', expires_at=now()-interval '1 day'
    where id=(invite->>'id')::uuid;
  assert not public.teacher_app_invite_available(invite->>'code');
  begin
    perform public.accept_teacher_app_invite(invite->>'code');
    assert false, 'Expired code accepted';
  exception when raise_exception then null; end;
  delete from auth.users where email='teacher@example.test';
  assert exists (select from public.sessions s join public.teachers t on t.id=s.teacher_id
    where s.id='lesson' and t.user_id is null and t.account_linked_at is null);
end $$;
rollback;
