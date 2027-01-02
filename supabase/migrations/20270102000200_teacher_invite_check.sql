begin;

-- Check a bearer link before requesting an OTP. Never expose the teacher or bound email.
-- The acceptance RPC still checks and consumes the invitation under a row lock.
create function public.teacher_app_invite_available(p_code text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.teacher_invitations i
    join public.teachers t on t.id = i.teacher_id
    where i.token_hash = sha256(convert_to(p_code, 'UTF8'))
      and i.revoked_at is null and i.accepted_at is null
      and i.expires_at > now() and t.user_id is null
  );
$$;
revoke execute on function public.teacher_app_invite_available(text) from public;
grant execute on function public.teacher_app_invite_available(text) to anon, authenticated;

commit;
