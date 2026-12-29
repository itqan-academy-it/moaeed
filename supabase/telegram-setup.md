# Telegram reminders for teachers

Use the existing Itqan bot and the Supabase project used by the website. The reminder migration removes the daily schedule Cron job and installs `teacher-telegram-reminders`, which checks for due reminders every minute. The old function returns HTTP 410 if you redeploy it.

1. Check the project ref against the website’s `SUPABASE_URL`. With Supabase CLI v3, deploy the worker with `supabase functions deploy teacher-telegram-reminders --remote=<project-ref> --no-verify-jwt`. The worker verifies its own bearer secret.
2. In that project's Edge Function secrets, set `TELEGRAM_BOT_TOKEN` to the same bot that teachers connected to. Use `TELEGRAM_REMINDER_CRON_SECRET` for scheduled calls. The worker falls back to `TELEGRAM_CRON_SECRET` on installations using the earlier setting.
3. In the same project’s Vault, set `telegram_reminder_function_url` to `https://<project-ref>.supabase.co/functions/v1/teacher-telegram-reminders`. Set `telegram_cron_secret` to the value of the worker's scheduled-call secret.
4. For a new database, apply the migrations in order. For a database already set up manually through `20261229000100_teachers.sql`, apply only `20261229000200_teacher_reminders.sql` and `20261229000300_utc_schedule.sql` in that order. Check the schema before applying any files to projects without CLI migration history. The UTC migration is complete when `public.sessions` has `starts_at` and `ends_at` and `public.time_zones` exists. Do not replay the earlier migrations on that database.
5. Publish the new website build and refresh open schedule pages. Older pages can still read the Cairo projection from `get_schedule`. Use the updated editor for UTC writes. The teacher invite webhook stays in place.

### Time zones and delivery

The editor, week boundaries, repeats and day deletion use the browser's local time. PostgreSQL stores both endpoints as `timestamptz`. The UTC migration interprets old appointments in the saved session zone, with Cairo as the default, and preserves the duration. Changing a teacher's zone leaves the start, end and reminder deadline unchanged.

In **إدارة المعلّمين**, choose the zone for each teacher's private Telegram messages. For example, 17:00 UTC in December appears as 19:00 in Cairo and 20:00 in Makkah. With the default lead, the job can send the reminder from 16:30 UTC. Each message includes the teacher's local date, start time and zone label.

Open **الإعدادات** and choose **المناطق الزمنية** to review the available zones and add a fixed offset. New zones appear in both teacher and WhatsApp selectors. The field `public.time_zones.utc_offset_minutes` is signed, so UTC−03:30 is `-210`. It is used directly when `iana_name` is empty (SQL `NULL`). Regions with `iana_name` use the rules for the session date, including Cairo's seasonal changes. A database administrator can also add a named region using its IANA identifier.

```sql
insert into public.time_zones (label, utc_offset_minutes, iana_name)
values ('لندن', 0, 'Europe/London');
```

**رسالة واتساب** asks which zone the audience should see before showing the preview. It keeps the selected browser-day sessions and room filter, groups by date in the chosen zone and labels that zone in the message. This selection only affects the shared text.

Open **الإعدادات** in the navigation bar and set **التذكير قبل الحلقة (بالدقائق)** to a whole number from 1 to 1440. Select **حفظ الإعدادات** to apply the lead time to all teachers. The default is 30 minutes. To change how often the system checks for due reminders, edit `teacher-telegram-reminders` in the Supabase Cron dashboard. [Supabase Cron](https://supabase.com/docs/guides/cron)

To test, assign an upcoming session to your own connected teacher account and put its start inside the reminder window using your browser’s time. The next check should send a private message with the session name, local start time, and room link if available. Sessions with a name entered as text can be updated by selecting the managed teacher in **تعديل الحلقة**.

`public.teacher_reminder_delivery` records delivery attempts by session, teacher, and start instant. A temporarily rejected message can retry while the session is still upcoming. An `uncertain` result means the send may have reached Telegram, so check the teacher’s chat before sending a replacement.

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
