/**
 * Dini takvim yıl dosyaları. Tek kaynak: uygulamanın src/data/religious-calendar klasörü.
 * Yeni yıl eklemek için README'deki "Takvim güncelleme" adımlarına bakın.
 */
import y2026 from '../../src/data/religious-calendar/diyanet-2026.json';
import y2027 from '../../src/data/religious-calendar/diyanet-2027.json';

export type CalendarYearFile = { year: number; revision: number } & Record<string, unknown>;

export const CALENDAR_FILES: CalendarYearFile[] = [y2026, y2027];
