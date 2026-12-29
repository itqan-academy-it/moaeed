[CmdletBinding()]
param(
  [Parameter(Mandatory)] [uri]$WebhookUrl,
  [switch]$UseClipboard,
  [switch]$Status,
  [switch]$GenerateWebhookSecret,
  [switch]$ReplaceExisting
)

$ErrorActionPreference = 'Stop'

if (!$WebhookUrl.IsAbsoluteUri -or $WebhookUrl.Scheme -ne 'https' -or
    $WebhookUrl.AbsolutePath -cne '/functions/v1/teacher-telegram' -or
    $WebhookUrl.UserInfo -or $WebhookUrl.Query -or $WebhookUrl.Fragment) {
  throw 'Use the HTTPS teacher-telegram function URL from the Supabase dashboard.'
}

if ($Status -and ($GenerateWebhookSecret -or $ReplaceExisting)) {
  throw 'Run -Status on its own to check the webhook.'
}

$projectRef = $null
if ($GenerateWebhookSecret) {
  if ($WebhookUrl.Host -notmatch '\A([a-z0-9]{20})\.supabase\.co\z' -or !$WebhookUrl.IsDefaultPort) {
    throw 'To generate the webhook secret, use the function URL on the Supabase project domain.'
  }
  $projectRef = $Matches[1]
}

if ($UseClipboard) {
  $null = Read-Host 'Copy the bot token from BotFather, then press Enter here'
  $tokens = @([regex]::Matches([string](Get-Clipboard -Raw), '[0-9]{5,}:[A-Za-z0-9_-]{20,}') |
    ForEach-Object { $_.Value } | Sort-Object -CaseSensitive -Unique)
  if ($tokens.Count -ne 1) { throw 'Copy one bot token from BotFather, then run the command again.' }
  $botToken = $tokens[0]
} else {
  $botToken = [Net.NetworkCredential]::new('', (Read-Host 'Telegram bot token' -AsSecureString)).Password.Trim()
}
if ($botToken -notmatch '\A[0-9]+:[A-Za-z0-9_-]+\z') {
  throw 'Enter the bot token from BotFather.'
}

$hookSecret = $null
if (!$Status -and !$GenerateWebhookSecret) {
  $hookSecret = [Net.NetworkCredential]::new('', (Read-Host 'TELEGRAM_TEACHER_WEBHOOK_SECRET' -AsSecureString)).Password
  if ($hookSecret -notmatch '\A[A-Za-z0-9_-]{1,256}\z') {
    throw 'The webhook secret must be 1 to 256 characters using only letters, digits, underscores or hyphens.'
  }
}

Add-Type -AssemblyName System.Net.Http
$handler = [Net.Http.HttpClientHandler]::new()
$handler.AllowAutoRedirect = $false
$client = [Net.Http.HttpClient]::new($handler)
$client.Timeout = [TimeSpan]::FromSeconds(20)

function Invoke-TelegramWebhookApi([string]$Method, [hashtable]$Payload) {
  $httpMethod = if ($Payload) { [Net.Http.HttpMethod]::Post } else { [Net.Http.HttpMethod]::Get }
  $request = [Net.Http.HttpRequestMessage]::new($httpMethod, "https://api.telegram.org/bot$botToken/$Method")
  $response = $null

  try {
    if ($Payload) {
      $json = ConvertTo-Json -InputObject $Payload -Compress
      $request.Content = [Net.Http.StringContent]::new($json, [Text.Encoding]::UTF8, 'application/json')
    }
    try {
      $response = $client.SendAsync($request).GetAwaiter().GetResult()
      $body = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    } catch {
      throw "Could not reach Telegram for $Method. Check your network connection and retry."
    }

    $status = [int]$response.StatusCode
    try {
      $result = ConvertFrom-Json -InputObject $body
    } catch {
      throw "Telegram $Method returned HTTP $status without a JSON response."
    }
    if (!$response.IsSuccessStatusCode -or !$result.ok) {
      $description = ([string]$result.description).Replace($botToken, '[redacted]')
      if ($hookSecret) { $description = $description.Replace($hookSecret, '[redacted]') }
      throw "Telegram $Method returned HTTP $status. $description"
    }
    return $result.result
  } finally {
    if ($null -ne $response) { $response.Dispose() }
    $request.Dispose()
  }
}

function Set-TeacherWebhookSecret([string]$ProjectRef, [string]$Secret) {
  $cli = Get-Command npx.cmd -ErrorAction SilentlyContinue
  if (!$cli) { $cli = Get-Command npx -ErrorAction SilentlyContinue }
  if (!$cli) { throw 'Install Node.js and sign in with npx supabase login before generating the secret.' }

  $help = & $cli --yes supabase secrets set --help | Out-String
  if ($LASTEXITCODE -ne 0) { throw 'Could not load the Supabase CLI. Run npx supabase login and retry.' }

  $target = if ($help -match '(?m)^\s*(?:-\w,\s+)?--remote\b') { "--remote=$ProjectRef" } else { "--project-ref=$ProjectRef" }
  $flags = @($target)
  if ($help -match '(?m)^\s*(?:-\w,\s+)?--yes\b') { $flags += '--yes' }

  $secretFile = New-TemporaryFile
  try {
    [IO.File]::WriteAllText($secretFile.FullName, "TELEGRAM_TEACHER_WEBHOOK_SECRET=$Secret`n", [Text.Encoding]::ASCII)
    & $cli --yes supabase secrets set --env-file $secretFile.FullName @flags | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "Could not save the webhook secret in project $ProjectRef. Check that your CLI login has access to it." }
  } finally {
    Remove-Item -LiteralPath $secretFile.FullName
  }
}

try {
  $current = Invoke-TelegramWebhookApi 'getWebhookInfo'
  if ($Status) {
    $bot = Invoke-TelegramWebhookApi 'getMe'
    Write-Output "Bot @$($bot.username)"
    if (!$current.url) {
      Write-Output 'Webhook is missing.'
    } elseif ($current.url -ceq $WebhookUrl.AbsoluteUri) {
      Write-Output 'Webhook matches the expected function URL.'
    } else {
      Write-Output 'Webhook points to a different URL.'
    }
    Write-Output "Pending updates $($current.pending_update_count)"
    if ($current.allowed_updates -and 'message' -notin $current.allowed_updates) {
      Write-Output 'The webhook subscription excludes message updates.'
    }
    if ($current.last_error_message) {
      $lastError = ([string]$current.last_error_message).Replace($botToken, '[redacted]')
      if ($current.url) { $lastError = $lastError.Replace($current.url, '[webhook URL]') }
      Write-Output "Last delivery error $lastError"
    }
    return
  }

  if ($current.url -and $current.url -cne $WebhookUrl.AbsoluteUri -and !$ReplaceExisting) {
    throw 'This bot already has a different webhook. Pass -ReplaceExisting if you intend to move it to this URL.'
  }

  if ($GenerateWebhookSecret) {
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
      $bytes = [byte[]]::new(32)
      $random.GetBytes($bytes)
      $hookSecret = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
    } finally {
      $random.Dispose()
    }
    Set-TeacherWebhookSecret $projectRef $hookSecret
  }

  $null = Invoke-TelegramWebhookApi 'setWebhook' @{
    url = $WebhookUrl.AbsoluteUri
    secret_token = $hookSecret
    allowed_updates = @('message')
  }
  Write-Output "Teacher webhook registered for $($WebhookUrl.AbsoluteUri)."
} finally {
  $client.Dispose()
}
