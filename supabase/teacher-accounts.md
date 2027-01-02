# Teacher accounts

Sessions reference a teacher profile even before the teacher signs in. Linking an account gives the owner read access to their own profile through the existing column grants. Only schedule members manage teachers. Removing an Auth user clears the link and keeps the teacher and assigned sessions.

## Invitation functions

- A schedule member calls `issue_teacher_app_invite(p_teacher_id, p_email)`. The email is optional. The response contains the invitation ID, one-time code and expiry. Share the code privately. The database stores only its hash. Issuing another invitation revokes the previous one.
- A member can call `revoke_teacher_app_invite(p_invitation_id)`. Members can read status and email from `teacher_invitations`.
- An authenticated teacher calls `accept_teacher_app_invite(p_code)` after email verification. The function returns the linked teacher ID. A bound invitation requires the matching verified email. Any verified account holding an unbound code can claim it. Invitations expire after seven days.

App invitations are independent of Telegram. Linked teachers can register browsers and manage notification preferences from `/my-sessions`.

## Local checks

Run `tests/teacherAccounts.sql` and `tests/teacherStartAlerts.sql` on an empty, migrated test database. Both roll back their fixtures. The initial PostgreSQL 16 check used a minimal Auth schema and roles, skipping cron registration and network extensions. Verify against Supabase before release and regenerate types from the migrated schema.

## Directory integration

The teacher menu issues, renews and revokes application invitations independently of Telegram. A refresh fetches account links and outstanding invitations for the directory only. If the account migration is missing, the directory still supports manual editing and Telegram.

The link format is `/invite#code=...`. The fragment stays out of HTTP requests. The directory keeps the raw link only while the invitation dialog is open.

## Email links

Enable email sign-in, signup and email confirmation in Supabase Auth. Keep the confirmation and magic link templates configured with `{{ .ConfirmationURL }}`. Set the Site URL to the published app and allow its `/login` and `/invite?resume=…` redirects. Serve both paths on direct navigation. Create invitation links from the public app origin.

1. Open the original teacher invitation and request a sign-in email. Keep the invitation tab open.
2. Open the newest email link in the same browser. The redirect carries a random ID, never the invitation code. For up to one hour the original tab can restore the code from session storage or answer a same-origin BroadcastChannel request from a new tab.
3. If the original tab closed or the email opened elsewhere, reopen the original invitation in the signed-in browser.
4. Check the displayed address and confirm linking. Supabase rechecks the verified address and single-use invitation. After success the page removes the fragment. Test wrong addresses, revoked invitations and reuse separately.

Returning teachers can use the email link on `/login` for existing accounts or sign in with a password. Signing in alone grants no teacher or administration permissions.

## Teacher portal

The read-only `/my-sessions` page matches the current Auth user to a teacher using the Phase 1 row policies. It filters the existing public schedule by teacher ID and displays UTC instants in the teacher's chosen time zone. The public schedule still includes the existing meeting links. No teacher-specific private notes are fetched for this page.

A linked teacher lands on the portal after login. A linked schedule editor retains both navigation options and can return directly to a requested management page. Linking never adds a row to `schedule_members`.

## Registering browsers for push notifications

1. Apply `20270102000300_teacher_push_subscriptions.sql` after the account migrations. Only linked teachers can register. Each endpoint belongs to one account. Removing a teacher or account link clears its subscriptions.
2. For a new environment without keys, run `node scripts/create-vapid-keys.mjs` once. It writes the key pair to the ignored file `.data/vapid.env` and refuses to overwrite it. Keep a secure backup of the pair. Use the same keys for every release of that environment.
3. Set only `VAPID_PUBLIC_KEY` in the frontend build environment. Keep the private key in server secrets for the notification sender. Rebuild with `npm run build` and serve the output over HTTPS or localhost. The development server skips service worker registration.
4. Open `/my-sessions` as a linked teacher. On iOS install to the Home Screen and open the app from there first. Enable notifications on each browser and confirm the browser permission prompt. Turning off notifications or explicitly signing out unregisters that browser. If offline, server cleanup may be delayed.
5. The service worker accepts a JSON payload with `title`, `body` and optional `tag`. Clicks focus or open `/my-sessions`.

Local checks use `tests/teacherPush.sql` on a disposable migrated database and `node tests/pwa.test.js` for the service worker.

## Sending Telegram and Web Push reminders

1. Apply `20270102000400_unified_teacher_reminders.sql` after the subscription migration. The previous Telegram worker can continue running during rollout.
2. Set Supabase Edge Function secrets `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` from the same key pair used for browser registration. Set `VAPID_SUBJECT` to a monitored `mailto:` address or HTTPS contact URL. Missing VAPID settings disable push while Telegram continues.
3. Redeploy `teacher-telegram-reminders` using [the existing deployment instructions](telegram-setup.md). Keep the same cron URL and bearer secret. One job checks both channels every minute.
4. With a test teacher who has alerts enabled, link Telegram and register a browser. Schedule a session beyond the configured lead time. Check both the advance and start alerts on each channel. Push includes the session title and local time and omits notes and meeting links.

Both channels use the same due times. Provider and device delays can affect arrival. Each browser and Telegram have independent delivery records and retries. Push also works for teachers without a Telegram link. A push provider response of 404 or 410 retires that subscription.

Run `tests/teacherDeliveries.sql` on a disposable migrated database and `node tests/teacherReminders.test.js` for simulated provider responses.

## Teacher notification preferences

Apply `20270102000500_teacher_notification_preferences.sql` after the unified reminder migration and before publishing the updated portal. The existing worker uses the updated database queue automatically.

Open **إعدادات الإشعارات** on `/my-sessions`. Telegram and Web Push start enabled for existing links and subscriptions. A switch pauses future claims for its channel across the account. Messages already in flight may still arrive. The administrator's alerts setting takes precedence.

Pausing push keeps registered devices. Unregistering the current browser also unsubscribes it locally. Removing another device stops server delivery to that subscription without changing browser permissions or signing that device out. Register it again from that device to resume. Unlinking the teacher account clears both preferences and subscriptions.
