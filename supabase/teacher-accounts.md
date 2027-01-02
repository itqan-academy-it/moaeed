# Teacher accounts

Sessions reference a teacher profile even before the teacher signs in. Linking an account gives the owner read access to their own profile through the existing column grants. Only schedule members manage teachers. Removing an Auth user clears the link and keeps the teacher and assigned sessions.

## Invitation functions

- A schedule member calls `issue_teacher_app_invite(p_teacher_id, p_email)`. The email is optional. The response contains the invitation ID, one-time code and expiry. Share the code privately. The database stores only its hash. Issuing another invitation revokes the previous one.
- A member can call `revoke_teacher_app_invite(p_invitation_id)`. Members can read status and email from `teacher_invitations`.
- An authenticated teacher calls `accept_teacher_app_invite(p_code)` after email verification. The function returns the linked teacher ID. A bound invitation requires the matching verified email. Any verified account holding an unbound code can claim it. Invitations expire after seven days.

App invitations are independent of Telegram. Push subscriptions, notification preferences and delivery changes belong to later phases.

## Local checks

Run `tests/teacherAccounts.sql` and `tests/teacherStartAlerts.sql` on an empty, migrated test database. Both roll back their fixtures. The initial PostgreSQL 16 check used a minimal Auth schema and roles, skipping cron registration and network extensions. Verify against Supabase before release and regenerate types from the migrated schema.
