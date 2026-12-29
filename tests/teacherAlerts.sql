-- Run with psql on an empty, migrated local database. No Telegram calls are made.
begin;
do $$ begin
  if exists (select from public.sessions) or exists (select from public.teachers) then
    raise exception 'Use an empty local test database';
  end if;
end $$;

insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.schedule_members (user_id) values ('11111111-1111-1111-1111-111111111111');
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local role authenticated;
insert into public.time_zones (label, utc_offset_minutes) values ('Test zone', 60);
update public.time_zones set utc_offset_minutes = -210 where label = 'Test zone';
insert into public.teachers (name, time_zone) select 'Test teacher', id from public.time_zones where label = 'Test zone';
do $$ begin
  assert (select alerts_enabled from public.teachers);
end $$;

reset role;
update public.teachers set telegram_chat_id = 12345, telegram_linked_at = now();
insert into public.sessions (id, title, teacher, teacher_id, starts_at, ends_at, meeting_url)
select 'lesson', 'Test', name, id, now() + interval '5 minutes', now() + interval '1 hour', ''
from public.teachers;

set local role authenticated;
do $$ begin
  begin
    delete from public.time_zones where label = 'Test zone';
    raise exception 'Deleted a time zone still used by a teacher and session';
  exception when foreign_key_violation then null;
  end;
end $$;
update public.teachers set alerts_enabled = false;
set local role service_role;
do $$ begin
  assert public.claim_teacher_reminder() is null;
end $$;

set local role authenticated;
update public.teachers set alerts_enabled = true;
set local role service_role;
do $$
declare
  reminder jsonb := public.claim_teacher_reminder();
begin
  assert reminder ->> 'chat_id' = '12345';
  assert (reminder ->> 'local_date')::date + (reminder ->> 'local_time')::time
    = (now() at time zone 'UTC') + interval '5 minutes' - interval '210 minutes';
  perform public.finish_teacher_reminder((reminder ->> 'attempt_id')::uuid, 'retry', 1);
end $$;

reset role;
update public.teacher_reminder_delivery set retry_at = now() - interval '1 second';
update public.teachers set alerts_enabled = false;
do $$ begin
  assert public.claim_teacher_reminder() is null;
  assert (select attempts from public.teacher_reminder_delivery) = 1;
end $$;

set local role authenticated;
update public.teachers set time_zone = 'Africa/Cairo';
delete from public.time_zones where label = 'Test zone';
do $$ begin
  assert not exists (select from public.time_zones where label = 'Test zone');
  assert (select starts_at from public.sessions) = now() + interval '5 minutes';
end $$;
rollback;
