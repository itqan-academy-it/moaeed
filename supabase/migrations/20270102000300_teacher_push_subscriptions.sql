begin;

-- Removing a teacher or unlinking the account removes all of its subscriptions.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.teachers(user_id) on delete cascade,
  endpoint text not null unique check (
    length(endpoint) <= 2048 and
    endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/[^[:space:]]+$'
  ),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  device_name text not null check (length(device_name) between 1 and 80),
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  disabled_at timestamptz
);
-- Auth deletion sets teachers.user_id to null. Remove the old devices before that update.
create function public.clear_unlinked_teacher_devices() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.push_subscriptions where user_id = old.user_id;
  return new;
end;
$$;
revoke execute on function public.clear_unlinked_teacher_devices() from public, anon, authenticated;
create trigger clear_unlinked_teacher_devices before update of user_id on public.teachers
  for each row when (old.user_id is distinct from new.user_id and old.user_id is not null)
  execute function public.clear_unlinked_teacher_devices();

create index push_subscriptions_user_idx on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select, update, delete on public.push_subscriptions to service_role;
grant select (id,device_name,created_at,last_used_at,disabled_at) on public.push_subscriptions to authenticated;
create policy "Teachers see their own devices" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));

create function public.register_teacher_push(p_endpoint text, p_p256dh text, p_auth text, p_device_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare device uuid;
begin
  if not exists (select from public.teachers where user_id = auth.uid()) then
    raise exception 'Linked teacher required' using errcode = '42501';
  end if;
  insert into public.push_subscriptions as current_device (user_id, endpoint, p256dh, auth, device_name)
    values (auth.uid(), p_endpoint, p_p256dh, p_auth, btrim(p_device_name))
    on conflict (endpoint) do update set
      p256dh = excluded.p256dh, auth = excluded.auth, device_name = excluded.device_name,
      last_used_at = now(), disabled_at = null
    where current_device.user_id = auth.uid()
    returning id into device;
  if device is null then raise exception 'Subscription unavailable'; end if;
  return device;
end;
$$;

create function public.teacher_push_enabled(p_endpoint text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select from public.push_subscriptions
    where user_id = auth.uid() and endpoint = p_endpoint and disabled_at is null);
$$;

create function public.remove_teacher_push(p_endpoint text)
returns void language sql security definer set search_path = ''
as $$
  delete from public.push_subscriptions where user_id = auth.uid() and endpoint = p_endpoint;
$$;

revoke execute on function public.register_teacher_push(text,text,text,text),
  public.teacher_push_enabled(text), public.remove_teacher_push(text) from public, anon;
grant execute on function public.register_teacher_push(text,text,text,text),
  public.teacher_push_enabled(text), public.remove_teacher_push(text) to authenticated;

commit;
