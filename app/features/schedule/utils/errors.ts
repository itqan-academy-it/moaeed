import { errorCode } from '../../../services/supabase.ts'

export function loadMessage(error: unknown) {
  const code = errorCode(error)
  if (code === 'UTC_MIGRATION') return 'طبّق تحديث مواعيد UTC والمناطق الزمنية في Supabase لعرض الجدول.'
  if (code === '42501') return 'تعذّر فتح الجدول العام. تحقّق من صلاحيات القراءة في Supabase.'
  if (code === 'PGRST202') return 'أكمل إعداد قاعدة بيانات جدول أكاديمية إتقان في Supabase.'
  return 'تعذّر تحميل الجدول المشترك. حاول التحديث مرة أخرى.'
}

export function writeMessage(error: unknown) {
  const code = errorCode(error)
  if (code === 'PROGRESS_CHANGED') return 'تغيّرت حالة الحلقة أو ملاحظاتها. انسخ أي نص تريد الاحتفاظ به، ثم أغلق النافذة وحدّث الجدول.'
  if (code === '40001') return 'تغيّر الجدول. راجع حلقات الأسبوع قبل تأكيد النسخ مرة أخرى.'
  if (code === 'P0001') return 'يجب أن يكون الجدول المشترك فارغًا لاستيراد البيانات المحلية.'
  if (code === '23505') return 'يوجد سجل بهذا الاسم بالفعل.'
  if (code === '23503' || code === 'PGRST116') return 'تغيّر هذا السجل. حدّث الجدول وحاول مرة أخرى.'
  if (code === '42501') return 'هذا الحساب لا يملك صلاحية حفظ التغييرات.'
  return 'تعذّر حفظ التغييرات في الجدول المشترك. حاول مرة أخرى.'
}
