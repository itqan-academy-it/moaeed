# Daily Telegram schedule

1. In Telegram, create a bot using `/newbot` in the verified @BotFather chat. Open a private chat with the new bot and send `/start`.
2. On your own machine, use Telegram's `getUpdates` Bot API method with the bot token. Find your private message and copy its numeric `message.chat.id`.

`$secret = Read-Host "Paste your Telegram bot token" -AsSecureString
$token = [System.Net.NetworkCredential]::new('', $secret).Password
$updates = Invoke-RestMethod -Uri "https://api.telegram.org/bot$token/getUpdates"
$updates.result |
  Where-Object { $_.message.chat.type -eq 'private' } |
  ForEach-Object {
    [PSCustomObject]@{
      Name   = $_.message.chat.first_name
      ChatID = $_.message.chat.id
      Text   = $_.message.text
    }
  }`

3. In the Supabase project’s Edge Function secrets, set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, and `TELEGRAM_CRON_SECRET` (a generated random secret). Keep these values out of source control and frontend environment variables.
4. Link the Supabase CLI to the schedule project. From the repository root run `supabase functions deploy daily-telegram --no-verify-jwt`. The function checks its own cron secret.
5. Review pending migrations with `supabase migration list`, then apply them with `supabase db push`. In Supabase Vault create `telegram_function_url` with value `https://<project-ref>.supabase.co/functions/v1/daily-telegram` and `telegram_cron_secret` with the same random value used in step 3.

The job starts at the beginning of each Cairo calendar day. It sends the app’s Arabic WhatsApp text as plain text for copying, in multiple messages when needed. A day with no sessions with assigned teachers produces zero Telegram messages.

Check `public.telegram_daily_delivery` for the date. The status is `sent` after all parts are accepted or `empty` for a silent skip. Known failures retry during the first hour. If a delivery stays in `sending` after a timeout, inspect the chat and function logs before retrying. Telegram may already have accepted that part. The zero-based `next_part` records the first unconfirmed part.

## Teacher invitations

Schedule members manage teachers from **إدارة المعلّمين**. An invite expires after seven days. Creating a new invite replaces the previous one. Copy the link when it appears and share it privately with the intended teacher.

1. Apply the teachers migration with `supabase db push` before publishing the frontend. Set `TELEGRAM_BOT_USERNAME` to the existing bot’s public username in the frontend build environment.
2. In the project's Edge Function secrets, set `TELEGRAM_TEACHER_WEBHOOK_SECRET` to a new random secret made of letters, digits, underscores or hyphens. Run `supabase functions deploy teacher-telegram --no-verify-jwt`. The function authenticates requests using Telegram’s webhook secret header.
3. Register `https://<project-ref>.supabase.co/functions/v1/teacher-telegram` as the existing bot’s webhook. The commands below check the current webhook first. If the bot already has a different webhook, route its `/start` updates to the teacher webhook or use a dedicated bot for teacher invitations.

```powershell
$webhookUrl = Read-Host 'Supabase teacher-telegram function URL'
$botToken = Read-Host 'Telegram bot token' -AsSecureString
$hookSecret = Read-Host 'TELEGRAM_TEACHER_WEBHOOK_SECRET' -AsSecureString
$telegramApi = 'https://api.telegram.org/bot' + [Net.NetworkCredential]::new('', $botToken).Password

try {
  $current = Invoke-RestMethod -Uri "$telegramApi/getWebhookInfo" -ErrorAction Stop
} catch {
  throw 'Telegram could not read the current webhook. Check the bot token and retry.'
}
if ($current.result.url -and $current.result.url -ne $webhookUrl) {
  throw 'This bot already has a different webhook. Review that integration before registering a new one.'
}

$body = @{
  url = $webhookUrl
  secret_token = [Net.NetworkCredential]::new('', $hookSecret).Password
  allowed_updates = @('message')
} | ConvertTo-Json -Compress

try {
  $registered = Invoke-RestMethod -Uri "$telegramApi/setWebhook" -Method Post -ContentType 'application/json' -Body $body -ErrorAction Stop
} catch {
  throw 'Telegram rejected the webhook. Check the function URL and webhook secret and retry.'
}
if (-not $registered.ok) { throw 'Telegram did not register the webhook.' }
Write-Output 'Teacher webhook registered.'
```

4. Open **إدارة المعلّمين**, add a teacher, and copy his invite link. The teacher opens it and taps **Start** in the bot’s private chat. After the confirmation appears, use **تحديث القائمة** to see the connection status. Select that teacher when assigning a session.

The daily digest uses the `TELEGRAM_CHAT_ID` destination configured above. Use `getWebhookInfo` to check webhook registration after setup. [Telegram webhook reference](https://core.telegram.org/bots/api#setwebhook)
