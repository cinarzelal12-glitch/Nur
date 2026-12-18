import dayjs from 'dayjs';
import 'dayjs/locale/tr';

dayjs.locale('tr');

export { dayjs };

/** Yerel takvim günü anahtarı (YYYY-MM-DD). toISOString kullanılmaz: UTC'ye kayar. */
export function dayKey(d: Date = new Date()): string {
  return dayjs(d).format('YYYY-MM-DD');
}

/** "11 Aralık 2026" */
export function formatLongDate(d: Date = new Date()): string {
  return dayjs(d).format('D MMMM YYYY');
}

/** "Cuma" */
export function formatWeekday(d: Date = new Date()): string {
  return dayjs(d).format('dddd');
}

/** İki gün anahtarı arasındaki tam gün farkı (b - a). */
export function daysBetween(a: string, b: string): number {
  return dayjs(b).startOf('day').diff(dayjs(a).startOf('day'), 'day');
}
