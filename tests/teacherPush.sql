begin;
do $$ begin
  assert not exists (select from public.teachers);
  assert not has_function_privilege('anon','public.register_teacher_push(text,text,text,text)','execute');
  assert not has_column_privilege('authenticated','public.push_subscriptions','auth','select');
end $$;

insert into auth.users (id,email,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000001','one@example.test',now()),
 ('00000000-0000-4000-8000-000000000002','two@example.test',now()),
 ('00000000-0000-4000-8000-000000000003','three@example.test',now());
insert into public.teachers (name, time_zone, user_id)
  select email, 'Africa/Cairo', id from auth.users where email in ('one@example.test','two@example.test');

set local role authenticated;
do $$
declare
  addr text := 'https://fcm.googleapis.com/fcm/send/device';
  key_data text := repeat('a',87);
  secret text := repeat('b',22);
  first_id uuid;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
  first_id := public.register_teacher_push(addr,key_data,secret,'Desktop');
  assert public.register_teacher_push(addr,key_data,secret,'Desktop') = first_id;
  perform public.register_teacher_push(addr || '2',key_data,secret,'Phone');
  assert (select count(id) from public.push_subscriptions) = 2;
  perform public.remove_teacher_device((select id from public.push_subscriptions where id <> first_id));
  perform public.set_teacher_notification_channel('push',false);
  assert public.teacher_push_enabled(addr);
  assert not public.teacher_push_enabled(addr || '2');
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
  assert not exists (select id from public.push_subscriptions);
  assert not public.teacher_push_enabled(addr);
  perform public.remove_teacher_device(first_id);
  assert (select push and current_device is null from public.teacher_notification_settings(addr));
  perform public.remove_teacher_push(addr);
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
  assert public.teacher_push_enabled(addr);
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
  begin
    perform public.register_teacher_push(addr,key_data,secret,'Other');
    assert false, 'Cannot take over another subscription';
  exception when raise_exception then null; end;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
  begin
    perform public.register_teacher_push(addr || '3',key_data,secret,'Viewer');
    assert false, 'Unlinked account should not register';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
delete from auth.users where email='one@example.test';
do $$ begin
  assert not exists (select from public.push_subscriptions);
  assert not exists (select from public.teacher_notification_preferences);
end $$;
rollback;
