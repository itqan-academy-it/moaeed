function reply(chatId, text) {
  return Response.json({ method: 'sendMessage', chat_id: chatId, text })
}

export async function handleTeacherTelegram(request, secret, redeem) {
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  if (!secret || request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== secret) {
    return new Response(null, { status: 403 })
  }

  const update = await request.json().catch(() => null)
  const message = update?.message
  const chatId = message?.chat?.id
  if (message?.chat?.type !== 'private' || !Number.isSafeInteger(chatId) || chatId <= 0 || typeof message.text !== 'string') {
    return new Response(null, { status: 204 })
  }

  const start = /^\/start(?:@\w+)?(?:\s+(\S+))?$/.exec(message.text.trim())
  if (!start) return new Response(null, { status: 204 })
  if (!start[1]) return reply(chatId, 'لتفعيل تنبيهات أكاديمية إتقان، افتح رابط الدعوة الشخصي الذي يرسله لك المشرف.')
  if (!/^[a-f0-9]{32}$/.test(start[1])) return reply(chatId, 'رابط الدعوة غير صالح. اطلب رابطًا جديدًا من المشرف.')

  try {
    const status = await redeem(start[1], chatId)
    if (status === 'connected') return reply(chatId, 'تم ربط حسابك على تيليجرام بجدول أكاديمية إتقان.')
    if (status === 'chat_in_use') return reply(chatId, 'هذا الحساب مرتبط بمعلّم آخر. تواصل مع المشرف للمساعدة.')
    return reply(chatId, 'رابط الدعوة غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا من المشرف.')
  } catch {
    console.error('Teacher Telegram enrollment could not be saved')
    return new Response(null, { status: 503 })
  }
}
