begin;
do $$ begin
  assert not exists (select from public.teachers);
  assert not has_function_privilege('authenticated','public.claim_teacher_delivery(boolean)','execute');
  assert not has_function_privilege('anon','public.expire_teacher_push(uuid)','execute');
end $$;
insert into auth.users(id,email,email_confirmed_at)
values ('00000000-0000-4000-8000-000000000001','push@example.test',now());
insert into public.teachers(name,time_zone,user_id,telegram_chat_id,telegram_linked_at)
values ('Teacher','Africa/Cairo','00000000-0000-4000-8000-000000000001',12345,now());
insert into public.push_subscriptions(user_id,endpoint,p256dh,auth,device_name)
select t.user_id, 'https://fcm.googleapis.com/test/' || n, repeat('a',87),repeat('b',22),'Device'
from public.teachers t cross join generate_series(1,2) n;
insert into public.sessions(id,title,teacher,teacher_id,starts_at,ends_at,meeting_url)
select 's','Lesson',name,id,now()+interval '10 minutes',now()+interval '1 hour','' from public.teachers;
update public.teacher_reminder_settings set lead_minutes=15;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare prefs record;
begin
  select * into strict prefs from public.teacher_notification_settings('https://fcm.googleapis.com/test/1');
  assert prefs.telegram and prefs.telegram_linked and prefs.push and prefs.alerts_enabled;
  assert prefs.current_device is not null;
  perform public.set_teacher_notification_channel('telegram',false);
end $$;
reset role;
do $$ begin
  assert public.claim_teacher_reminder() is null;
  assert (select count(*)=2 from public.due_teacher_deliveries());
  perform public.set_teacher_notification_channel('push',false);
  assert public.claim_teacher_delivery(true) is null;
  perform public.set_teacher_notification_channel('telegram',true);
  assert (select count(*)=1 from public.due_teacher_deliveries() where destination='telegram');
  perform public.set_teacher_notification_channel('push',true);
end $$;
do $$
declare
  tg jsonb := public.claim_teacher_reminder();
  a jsonb := public.claim_teacher_delivery(true);
  b jsonb := public.claim_teacher_delivery(true);
  retry jsonb;
begin
  assert tg->>'reminder_kind'='advance' and not (tg ? 'endpoint');
  assert a->>'local_time'=tg->>'local_time' and a->>'endpoint' <> b->>'endpoint';
  assert not (a ? 'notes') and not (a ? 'chat_id');
  assert public.claim_teacher_delivery(true) is null;
  perform public.finish_teacher_reminder((tg->>'attempt_id')::uuid,'sent');
  perform public.finish_teacher_reminder((a->>'attempt_id')::uuid,'retry',60);
  perform public.expire_teacher_push((b->>'attempt_id')::uuid);
  assert (select count(*)=1 from public.push_subscriptions);
  assert public.claim_teacher_delivery(true) is null;
  update public.teacher_reminder_delivery set retry_at=now() where status='retry';
  retry := public.claim_teacher_delivery(true);
  assert retry->>'endpoint'=a->>'endpoint';
  assert retry->>'attempt_id' <> a->>'attempt_id';
  perform public.expire_teacher_push((a->>'attempt_id')::uuid);
  assert (select count(*)=1 from public.push_subscriptions);
  perform public.finish_teacher_reminder((retry->>'attempt_id')::uuid,'sent');
  assert public.claim_teacher_reminder() is null;
  assert not exists (select from public.due_teacher_deliveries());
end $$;
update public.teachers set telegram_chat_id=null, telegram_linked_at=null;
update public.sessions set starts_at=now();
do $$ begin
  assert public.claim_teacher_reminder() is null;
  assert public.claim_teacher_delivery(true)->>'reminder_kind'='start';
  assert public.claim_teacher_delivery(true) is null;
end $$;
update public.sessions set starts_at=now()+interval '2 minutes';
update public.teachers set alerts_enabled=false;
do $$ begin assert not exists (select from public.due_teacher_deliveries()); end $$;
rollback;
