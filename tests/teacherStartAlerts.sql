-- Isolated, migrated test database only. No cron dispatch or Telegram calls.
begin;
do $$ begin
  if exists (select from public.sessions) or exists (select from public.teachers) then
    raise exception 'Use an empty local test database';
  end if;
  assert not has_function_privilege('anon','public.claim_teacher_reminder()','execute');
  assert not has_function_privilege('authenticated','public.claim_teacher_reminder()','execute');
  assert not has_function_privilege('authenticated','public.due_teacher_reminders()','execute');
end $$;

insert into public.teachers (name, time_zone, telegram_chat_id, telegram_linked_at)
values ('Teacher', 'Africa/Cairo', 12345, now());
insert into public.sessions (id, title, teacher, teacher_id, starts_at, ends_at, meeting_url)
select 'test', 'Lesson', name, id, now() + interval '20 minutes', now() + interval '1 hour', ''
from public.teachers;
insert into public.session_progress (session_id, notes) values ('test', 'first note');

update public.teacher_reminder_settings set lead_minutes=19;
do $$ begin
  assert public.claim_teacher_reminder() is null, 'Too early';
end $$;
update public.teacher_reminder_settings set lead_minutes=20;
set local role service_role;
do $$
declare
  alert jsonb := public.claim_teacher_reminder();
begin
  assert alert->>'reminder_kind' = 'advance';
  assert alert->>'notes' = 'first note';
  assert alert->>'chat_id' = '12345';
  assert public.claim_teacher_reminder() is null, 'Duplicate in-flight reminder';
  perform public.finish_teacher_reminder((alert->>'attempt_id')::uuid, 'sent');
  assert public.claim_teacher_reminder() is null, 'Duplicate advance reminder';
end $$;

-- now() is fixed inside this transaction. Move the occurrence and its delivery
-- together to simulate time advancing to the scheduled start.
reset role;
update public.sessions set starts_at=now();
update public.teacher_reminder_delivery set starts_at=now();
update public.session_progress set notes='latest note';
update public.teachers set alerts_enabled=false;
do $$ begin
  assert public.claim_teacher_reminder() is null, 'Start alert ignored opt-out';
end $$;
update public.teachers set alerts_enabled=true;
set local role service_role;
do $$
declare
  alert jsonb := public.claim_teacher_reminder();
begin
  assert alert->>'reminder_kind' = 'start';
  assert alert->>'notes' = 'latest note';
  assert (alert->>'local_date')::date + (alert->>'local_time')::time = now() at time zone 'Africa/Cairo';
  perform public.finish_teacher_reminder((alert->>'attempt_id')::uuid, 'retry', 60);
  assert public.claim_teacher_reminder() is null, 'Retry before the deadline';
end $$;

reset role;
update public.teacher_reminder_delivery set retry_at=now() where reminder_kind='start';
update public.session_progress set notes='';
do $$
declare
  alert jsonb := public.claim_teacher_reminder();
begin
  assert alert->>'reminder_kind' = 'start' and alert->>'notes' = '';
  perform public.finish_teacher_reminder((alert->>'attempt_id')::uuid, 'sent');
  assert public.claim_teacher_reminder() is null, 'Duplicate start alert';
  assert (select count(*)=2 from public.teacher_reminder_delivery where status='sent');
  assert (select attempts=1 from public.teacher_reminder_delivery where reminder_kind='advance');
  assert (select attempts=2 from public.teacher_reminder_delivery where reminder_kind='start');
end $$;

-- An overdue advance retry must not produce a third message.
update public.teacher_reminder_delivery set status='retry', retry_at=now() where reminder_kind='advance';
do $$ begin
  assert public.claim_teacher_reminder() is null;
  update public.sessions set starts_at=now()-interval '5 minutes';
  assert public.claim_teacher_reminder() is null, 'Stale start alert';
  update public.sessions set starts_at=now()-interval '2 minutes', ends_at=now();
  assert public.claim_teacher_reminder() is null, 'Session already ended';
  update public.sessions set ends_at=now()+interval '1 minute', demo=true;
  assert public.claim_teacher_reminder() is null, 'Demo session';
  update public.sessions set demo=false;
  delete from public.session_progress;
  assert public.claim_teacher_reminder()->>'reminder_kind' = 'start', 'Missed cron tick with no notes';
end $$;
rollback;
