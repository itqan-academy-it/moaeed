# Telegram reminders for teachers

Before deploying the current worker, apply the [unified reminder migration](teacher-accounts.md#sending-telegram-and-web-push-reminders). The same worker also sends Web Push when configured.

Use the existing Itqan bot and the Supabase project used by the website. The reminder migration removes the daily schedule Cron job and installs `teacher-telegram-reminders`, which checks for due reminders every minute. The old function returns HTTP 410 if you redeploy it.

1. Check the project ref against the website’s `SUPABASE_URL`. With Supabase CLI v3, deploy the worker with `supabase functions deploy teacher-telegram-reminders --remote=<project-ref> --no-verify-jwt`. The worker verifies its own bearer secret.
2. In that project's Edge Function secrets, set `TELEGRAM_BOT_TOKEN` to the same bot that teachers connected to. Use `TELEGRAM_REMINDER_CRON_SECRET` for scheduled calls. The worker falls back to `TELEGRAM_CRON_SECRET` on installations using the earlier setting.
3. In the same project’s Vault, set `telegram_reminder_function_url` to `https://<project-ref>.supabase.co/functions/v1/teacher-telegram-reminders`. Set `telegram_cron_secret` to the value of the worker's scheduled-call secret.
4. Apply pending migrations in order. For manually managed projects, verify the current schema first. A database with `public.sessions.starts_at`, `ends_at` and `public.time_zones` already has the UTC migration. Apply `20261229000400_time_zone_management_and_teacher_alerts.sql` once to add per-teacher alert preferences and editor permissions for time zones.
5. For two alerts per session, apply `20261230000100_session_progress.sql` before `20261230000200_teacher_start_alerts.sql`. Deploy the updated reminder worker before enabling the second alert. Existing deliveries retain their status as advance reminders.
6. Publish the new website build and refresh open schedule pages. Older pages can still read the Cairo projection from `get_schedule`. Use the updated editor for UTC writes. The teacher invite webhook stays in place.

### Check the sending bot without sending a message

An invitation can work even if the reminder worker has a wrong bot token. In the Edge Function secret named `TELEGRAM_BOT_TOKEN`, paste only the token from BotFather. The worker rejects a missing or malformed token before claiming any reminders.

To verify the token and webhook together, replace `PROJECT_REF` with the current project's reference and run this in that project's SQL editor. The scheduled-call secret stays in Vault and the authenticated worker only calls `getWebhookInfo` for this check.

```sql
select net.http_post(
  url := 'https://PROJECT_REF.supabase.co/functions/v1/teacher-telegram-reminders?check=telegram',
  headers := jsonb_build_object('Authorization', 'Bearer ' || decrypted_secret, 'Content-Type', 'application/json'),
  body := '{}'::jsonb,
  timeout_milliseconds := 18000
) as check_id
from vault.decrypted_secrets where name = 'telegram_cron_secret';
```

After the first query commits, replace `CHECK_ID` with the returned number and run the second query separately.

```sql
select status_code, timed_out, content from net._http_response where id = CHECK_ID;
```

HTTP 200 with `webhook_matches` set to `true` confirms the bot points to this project's invitation function. HTTP 409 indicates a missing or different webhook. HTTP 503 with `invalid_token_format` means the worker's token needs correction. HTTP 502 indicates a Telegram or connection error. No reminder is claimed by the check. Verify actual delivery in `public.teacher_reminder_delivery`, where `sent` means Telegram accepted the message.

### Time zones and delivery

The editor, week boundaries, repeats and day deletion use the browser's local time. PostgreSQL stores both endpoints as `timestamptz`. The UTC migration interprets old appointments in the saved session zone, with Cairo as the default, and preserves the duration. Changing a teacher's zone leaves the start, end and reminder deadline unchanged.

In **إدارة المعلّمين**, choose the zone for each teacher's private Telegram messages. For example, 17:00 UTC in December appears as 19:00 in Cairo and 20:00 in Makkah. With a 20-minute lead, the first alert is due at 16:40 UTC and the second at 17:00 UTC. Both show the teacher's local date, start time and zone label.

Each alert highlights the session title and local time. A valid room link appears as a **دخول الحلقة** button. The worker quotes the latest saved notes when it claims the alert. A missing note or one containing only whitespace or invisible formatting characters leaves out the entire notes section. Editing or clearing a note between alerts changes the second message. Very long notes are shortened to fit the [Telegram message limit](https://core.telegram.org/bots/api#sendmessage). The full note stays in the editor. WhatsApp sharing options do not affect private Telegram alerts.

Open **الإعدادات** and choose **المناطق الزمنية** to add, edit or delete zones. Changes appear in both teacher and WhatsApp selectors. Choose a fixed offset for a constant difference from UTC, or select a region under **حساب فرق التوقيت** for automatic seasonal changes. Editing a zone updates how its teachers see their reminders while preserving the UTC times of all sessions.

Sessions use their assigned teacher's current zone. To delete a zone, first move every teacher using it to another zone. The database enforces this relationship even when a teacher has no sessions. A WhatsApp preview does not create a permanent link to a zone.

The **تنبيهات الحلقات عبر تيليجرام** checkbox in **إدارة المعلّمين** controls both alerts. It defaults to enabled for new teachers. Turning it off keeps Telegram connected. The scheduler checks `teachers.alerts_enabled` before each new claim or retry. An already in-flight message can still arrive. Re-enabling allows eligible reminders inside the current window, and previously delivered reminders stay deduplicated.

**رسالة واتساب** asks which zone the audience should see before showing the preview. It keeps the selected browser-day sessions and room filter, groups by date in the chosen zone and labels that zone in the message. This selection only affects the shared text.

Open **الإعدادات** in the navigation bar and set **موعد التنبيه الأول قبل الحلقة (بالدقائق)** to a whole number from 1 to 1440. Select **حفظ الإعدادات** to apply the lead time to all teachers. Only the first alert uses this value. The default is 30 minutes. The [Supabase Cron](https://supabase.com/docs/guides/cron) job `teacher-telegram-reminders` checks every minute.

To test, assign an upcoming session to your own connected teacher account and put its start inside the reminder window using your browser’s time. The next check should send a private message with the session name, local start time, and room link if available. Sessions with a name entered as text can be updated by selecting the managed teacher in **تعديل الحلقة**.

`public.teacher_reminder_delivery` records attempts by session, teacher, start instant and `reminder_kind`. The `advance` window closes when the session starts. The `start` alert is due on the first tick at or after the start. It can catch up or retry for up to five minutes, ending sooner if the session ends. An `uncertain` result means the send may have reached Telegram, so check the teacher’s chat before sending a replacement.

## Teacher invitations

Schedule members manage teachers from **إدارة المعلّمين**. An invite expires after seven days. Creating a new invite replaces the previous one. Copy the link when it appears and share it privately with the intended teacher.

1. Verify the teachers migration is applied. Set `TELEGRAM_BOT_USERNAME` to the existing bot’s public username in the frontend build environment.
2. Run `supabase functions deploy teacher-telegram --remote=<project-ref> --no-verify-jwt` against the function’s project. The function authenticates requests using Telegram’s webhook secret header.
3. Register the function URL as the bot’s webhook. Replace `PROJECT_REF` below with the ref from the function’s Supabase dashboard, then run the command from the repository root. When prompted, copy the bot token in BotFather and press Enter in PowerShell. The script generates a webhook secret, saves it to the project named in the URL, and registers the same value with Telegram.

```powershell
.\supabase\register-teacher-webhook.ps1 -WebhookUrl 'https://PROJECT_REF.supabase.co/functions/v1/teacher-telegram' -UseClipboard -GenerateWebhookSecret
```

Sign in to the Supabase CLI with an account that can update the function project before generating a secret. To use an existing webhook secret, omit `-GenerateWebhookSecret` and enter its value when prompted. If you are moving the webhook from an old project, add `-ReplaceExisting` after verifying which integration currently receives the bot’s messages. [Telegram webhook reference](https://core.telegram.org/bots/api#setwebhook)

4. Open **إدارة المعلّمين**, add a teacher, and copy his invite link. The teacher opens it and taps **Start** in the bot’s private chat. After the confirmation appears, use **تحديث القائمة** to see the connection status. Select that teacher when assigning a session.

If the bot stays silent after **Start**, run the script with `-UseClipboard -Status` in place of `-UseClipboard -GenerateWebhookSecret`. It reports the bot username, whether the current webhook matches the function URL, and Telegram’s last delivery error. Compare the reported bot username with the invite. [Telegram webhook status](https://core.telegram.org/bots/api#getwebhookinfo)
