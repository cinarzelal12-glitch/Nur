import { dayjs } from '@/core/date';

import { EVENT_META, HIJRI_MONTHS, addDays, type CalEvent, type Countdown, type EventKind } from './calendar.model';

export const kindOf = (e: CalEvent): EventKind => EVENT_META[e.type].kind;
export const nameOf = (e: CalEvent) => EVENT_META[e.type].name;

export function formatEventDate(e: CalEvent): string {
  if (!e.endDate) return dayjs(e.date).format('D MMMM YYYY, dddd');
  const s = dayjs(e.date);
  const t = dayjs(e.endDate);
  return s.month() === t.month() ? `${s.format('D')}–${t.format('D MMMM YYYY')}` : `${s.format('D MMMM')} – ${t.format('D MMMM YYYY')}`;
}

/** Kandil gecesi: listedeki günün akşamı, ertesi güne bağlanan gece. */
export function nightLabel(e: CalEvent): string | null {
  if (!EVENT_META[e.type].night) return null;
  const d = dayjs(e.date);
  const next = dayjs(addDays(e.date, 1));
  return `${d.format('D MMMM dddd')} akşamı başlar, ${next.format('D MMMM dddd')} sabahına kadar sürer.`;
}

export function countdownLabel(c: Countdown, e: CalEvent): string {
  const night = EVENT_META[e.type].night;
  switch (c.state) {
    case 'past':
      return 'Geçti';
    case 'today':
      return night ? 'Bu akşam' : 'Bugün';
    case 'ongoing':
      return `${c.dayIndex}. gün`;
    case 'future':
      if (c.calendarDays === 1) return night ? 'Yarın akşam' : 'Yarın';
      return `${c.calendarDays} gün sonra`;
  }
}

/** Geri sayım: gün · saat · dakika (günün başlangıcına). */
export function countdownParts(c: Countdown): { value: number; unit: string }[] | null {
  if (c.state !== 'future') return null;
  return [
    { value: c.days, unit: 'gün' },
    { value: c.hours, unit: 'saat' },
    { value: c.minutes, unit: 'dakika' },
  ];
}

/** Olayın Diyanet listesindeki hicri tarihi. */
export const eventHijri = (e: CalEvent) => `${e.hijri[2]} ${HIJRI_MONTHS[e.hijri[1] - 1]} ${e.hijri[0]}`;
