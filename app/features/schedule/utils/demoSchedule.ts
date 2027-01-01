import { addDays, dateKey } from '#shared/utils/calendar.js'

type Example = [
  day: number, start: string, end: string, title: string, teacher: string, coordinator: string, room?: string,
]

export const exampleRoomUrl = 'https://example.com/'
export const predefinedRooms = {
  101: 'قاعة ١٠١',
  103: 'قاعة ١٠٣',
  201: 'قاعة ٢٠١',
  202: 'قاعة ٢٠٢',
}

export function demoSessions(first: Date) {
  const examples: Example[] = [
    [0, '09:00', '11:00', 'التلاوة والتصحيح', 'أ. أحمد يوسف', 'أ. عمر عادل', predefinedRooms[101]],
    [0, '13:00', '15:00', 'حفظ سورة الملك', 'أ. عبدالله سمير', 'أ. عمر عادل'],
    [1, '10:00', '12:00', 'مراجعة جزء عمّ', 'أ. معاذ خالد', 'أ. ياسر علي', predefinedRooms[202]],
    [2, '08:30', '10:30', 'أحكام التجويد', 'أ. بلال محمود', 'أ. زيد حسن'],
    [3, '11:00', '13:00', 'تثبيت الحفظ', 'أ. عبدالرحمن إبراهيم', 'أ. ياسر علي', predefinedRooms[103]],
    [4, '09:30', '11:30', 'حفظ سورة الكهف', 'أ. أنس حسن', 'أ. زيد حسن', predefinedRooms[201]],
    [4, '13:00', '15:00', 'المراجعة الجماعية', 'أ. أحمد يوسف', 'أ. عمر عادل'],
  ]

  return examples.map(([day, start, end, title, teacher, coordinator, room = ''], index) => ({
    id: `example-${index}`,
    date: dateKey(addDays(first, day)),
    title, start, end, teacher, coordinator, room, link: exampleRoomUrl, color: 'sage',
    demo: true,
  }))
}
