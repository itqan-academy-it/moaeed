-- Run on an empty migrated local database.
begin;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.schedule_members (user_id) values ('11111111-1111-1111-1111-111111111111');
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local role authenticated;
select public.import_schedule(array[]::text[], '[{
  "id":"lesson","title":"Lesson","teacher":"Teacher","coordinator":"","room":"",
  "starts_at":"2026-12-30T10:00:00Z","ends_at":"2026-12-30T11:00:00Z",
  "meeting_url":"","demo":false,"completed":true,"notes":"editor note"
}]');
do $$ begin
  assert (select completed and notes = 'editor note' from public.session_progress);
  update public.session_progress set notes='changed',revision=2 where session_id='lesson' and revision=1;
  assert found;
  update public.session_progress set completed=false,notes='' where session_id='lesson' and revision=1;
  assert not found, 'Stale reset overwrote a newer note';
  assert (select completed and notes = 'changed' from public.session_progress);
end $$;
select public.replace_schedule_week('2026-12-26','2027-01-02',array[]::text[],'Africa/Cairo');
do $$ begin
  assert (select count(*)=2 from public.sessions);
  assert (select count(*)=1 from public.session_progress);
end $$;

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert not exists(select from public.session_progress);
  update public.session_progress set notes='not allowed';
  assert not found;
  begin
    insert into public.session_progress (session_id) select id from public.sessions where id <> 'lesson';
    raise exception 'Non-editor inserted progress';
  exception when insufficient_privilege then null;
  end;
end $$;
set local role anon;
do $$ begin
  assert not has_table_privilege('public.session_progress','select');
  assert not (public.get_schedule()->'sessions'->0 ?| array['notes','completed','revision']);
  assert position('changed' in public.get_schedule()::text) = 0;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update public.session_progress set completed=false,notes='',revision=3 where session_id='lesson' and revision=2;
do $$ begin
  assert (select not completed and notes='' and revision=3 from public.session_progress);
  delete from public.sessions where id='lesson';
  assert not exists(select from public.session_progress);
end $$;
rollback;
