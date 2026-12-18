import y2026 from '@/data/religious-calendar/diyanet-2026.json';
import y2027 from '@/data/religious-calendar/diyanet-2027.json';
import {
  buildCalendar,
  countdownTo,
  eventsOn,
  formatHijri,
  hijriSpan,
  monthGrid,
  toHijri,
  upcomingEvents,
  yearFileSchema,
} from '@/features/religious-calendar/calendar.model';
import { countdownLabel, nightLabel } from '@/features/religious-calendar/format';
import { acceptRemote, BUNDLED } from '@/features/religious-calendar/calendar.data';
import { defaultReminderPrefs, isReminded, planReminders, reminderPrefsSchema, RESERVED, setGroup, toggleEvent } from '@/features/religious-calendar/reminders';

const f26 = yearFileSchema.parse(y2026);
const f27 = yearFileSchema.parse(y2027);
const cal = buildCalendar([f26, f27]);
const ev = (id: string) => cal.events.find((e) => e.id === id)!;

describe('hicri tarih (yalnızca resmî ay başlarından)', () => {
  it('bilinen günler', () => {
    expect(formatHijri(toHijri(cal, '2026-12-12')!)).toBe('3 Receb 1448');
    expect(formatHijri(toHijri(cal, '2026-02-19')!)).toBe('1 Ramazan 1447');
    expect(formatHijri(toHijri(cal, '2026-03-19')!)).toBe('29 Ramazan 1447'); // Ramazan 1447: 29 gün
    expect(formatHijri(toHijri(cal, '2026-03-20')!)).toBe('1 Şevval 1447');
    expect(formatHijri(toHijri(cal, '2027-06-06')!)).toBe('1 Muharrem 1449');
  });

  it('kapsam dışında tahmin yok', () => {
    expect(toHijri(cal, '2025-12-20')).toBeNull();
    expect(cal.coverage).toEqual({ from: '2025-12-21', to: '2027-12-27' });
    expect(toHijri(cal, '2027-12-27')?.d).toBe(29);
    expect(toHijri(cal, '2027-12-28')).toBeNull(); // Receb 1449 29 mu 30 mu bilinmiyor
    expect(hijriSpan(cal, 2028, 3)).toBeNull();
    expect(hijriSpan(cal, 2026, 12)).toBe('Cemaziyelahir – Receb 1448');
  });

  it('daha yüksek revizyon aynı yılın yerini alır', () => {
    const fixed = structuredClone(f27);
    fixed.revision = 2;
    fixed.events = fixed.events.filter((e) => e.type !== 'asure');
    const c2 = buildCalendar([f26, f27, fixed]);
    expect(c2.events.some((e) => e.id === '2027-asure')).toBe(false);
    expect(c2.years.find((y) => y.year === 2027)?.revision).toBe(2);
  });
});

describe('günler, geri sayım, ızgara', () => {
  it('çok günlü bayram her gününde görünür', () => {
    expect(eventsOn(cal, '2027-05-18').map((e) => e.type)).toEqual(['kurban-bayrami']);
    expect(eventsOn(cal, '2026-12-10').map((e) => e.type).sort()).toEqual(['regaib', 'uc-aylar']);
  });

  it('yaklaşan: bugünkü ve süren günler dahil, geçmiş hariç', () => {
    expect(upcomingEvents(cal, '2026-12-12', 2).map((e) => e.id)).toEqual(['2027-mirac', '2027-berat']);
    expect(upcomingEvents(cal, '2027-03-10', 1)[0].id).toBe('2027-ramazan-bayrami');
    expect(upcomingEvents(cal, '2028-01-01')).toEqual([]);
  });

  it('geri sayım ve etiketler', () => {
    const mirac = ev('2027-mirac');
    const c = countdownTo(mirac, new Date(2026, 11, 12, 10, 30));
    expect(c).toMatchObject({ state: 'future', days: 22, hours: 13, minutes: 30, calendarDays: 23 });
    expect(countdownLabel(c, mirac)).toBe('23 gün sonra');
    expect(countdownLabel(countdownTo(mirac, new Date(2027, 0, 3, 23)), mirac)).toBe('Yarın akşam');
    expect(countdownLabel(countdownTo(mirac, new Date(2027, 0, 4, 8)), mirac)).toBe('Bu akşam');
    const kb = ev('2027-kurban-bayrami');
    expect(countdownLabel(countdownTo(kb, new Date(2027, 4, 17, 8)), kb)).toBe('2. gün');
    expect(countdownTo(kb, new Date(2027, 4, 20)).state).toBe('past');
    expect(nightLabel(mirac)).toBe('4 Ocak 2027 Pazartesi akşamı başlar, 5 Ocak Salı sabahına kadar sürer.'.replace(' 2027', ''));
  });

  it('ay ızgarası Pazartesi başlar', () => {
    const g = monthGrid(2026, 12); // 1 Aralık 2026 Salı
    expect(g[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(g.flat().filter(Boolean)).toHaveLength(31);
    expect(monthGrid(2027, 2).flat().filter(Boolean)).toHaveLength(28);
  });
});

describe('uzaktan güncelleme denetimi', () => {
  it('geçerli dosyayı kabul eder, tutarsızı ve doğrulanmamışı reddeder', () => {
    expect(acceptRemote(y2027, BUNDLED).ok).toBe(true);
    const wrong = structuredClone(y2027) as typeof y2027;
    wrong.events[2].date = '2027-02-09';
    expect(acceptRemote(wrong, BUNDLED).ok).toBe(false);
    expect(acceptRemote({ ...y2027, verified: false }, BUNDLED).ok).toBe(false);
    expect(acceptRemote({ hello: 1 }, BUNDLED).ok).toBe(false);
  });
});

describe('hatırlatmalar', () => {
  const now = new Date(2026, 11, 12, 12).getTime();
  const off = { ...defaultReminderPrefs, timing: 'both' as const };
  it('kapalıyken hiç bildirim yok', () => {
    expect(planReminders(cal.events, off, now)).toEqual([]);
  });
  it('tek gün: bir gün önce 20:00 ve o gün 09:00, yerel saat', () => {
    const p = planReminders(cal.events, { ...off, include: ['2027-mirac'] }, now);
    expect(p.map((x) => x.id)).toEqual(['nur-cal-2027-mirac-before', 'nur-cal-2027-mirac-day']);
    expect(new Date(p[0].at)).toEqual(new Date(2027, 0, 3, 20));
    expect(new Date(p[1].at)).toEqual(new Date(2027, 0, 4, 9));
    expect(p[1].title).toBe('Bu akşam Miraç Kandili');
    expect(p.every((x) => x.channelId === 'religious-v1')).toBe(true);
  });
  it('kandil ve bayram ayrı açılır; arefe bayram grubundadır', () => {
    const kandil = planReminders(cal.events, { ...off, kandil: true, timing: 'sameDay' }, new Date(2027, 0, 1).getTime());
    expect(kandil.map((x) => x.title)).toEqual(['Bu akşam Miraç Kandili', 'Bu akşam Berat Kandili', 'Bu akşam Kadir Gecesi']);
    const bayram = planReminders(cal.events, { ...off, bayram: true, timing: 'sameDay' }, new Date(2027, 0, 1).getTime());
    expect(bayram.map((x) => x.title)).toEqual(['Bugün Ramazan Bayramı Arefesi', 'Bugün Ramazan Bayramı']);
  });
  it('grup açıkken tek gün kapatılabilir; grup değişince istisnalar temizlenir', () => {
    const mirac = cal.events.find((e) => e.id === '2027-mirac')!;
    let p = setGroup(off, 'kandil', true, cal.events);
    expect(isReminded(p, mirac)).toBe(true);
    p = toggleEvent(p, mirac);
    expect(isReminded(p, mirac)).toBe(false);
    expect(p.exclude).toEqual(['2027-mirac']);
    p = toggleEvent(p, mirac);
    expect(isReminded(p, mirac)).toBe(true);
    p = toggleEvent(setGroup(p, 'kandil', false, cal.events), mirac);
    expect(p.include).toEqual(['2027-mirac']);
    expect(setGroup(p, 'kandil', true, cal.events).include).toEqual([]);
  });
  it('aynı güne düşen günler tek bildirimde birleşir (çift bildirim yok)', () => {
    const p = planReminders(cal.events, { ...off, kandil: true, ozel: true, timing: 'sameDay' }, new Date(2027, 10, 20).getTime());
    // 2027: Üç Aylar 29 Kasım, Regaib 2 Aralık; 2026'da ikisi aynı gündü
    const p2026 = planReminders(cal.events, { ...off, kandil: true, ozel: true, timing: 'sameDay' }, new Date(2026, 11, 1).getTime());
    const dec10 = p2026.filter((x) => new Date(x.at).getDate() === 10 && new Date(x.at).getMonth() === 11);
    expect(dec10).toHaveLength(1);
    expect(dec10[0].title).toBe("Bu akşam Regaib Kandili ve Üç Ayların Başlangıcı");
    expect(new Set(p.map((x) => x.id)).size).toBe(p.length);
  });
  it('eski kayıt biçimi yeni biçime taşınır', () => {
    expect(reminderPrefsSchema.parse({ all: true, eventIds: ['2027-mirac'], timing: 'both' })).toEqual({
      kandil: true, bayram: true, ozel: true, include: ['2027-mirac'], exclude: [], timing: 'both',
    });
  });
  it('hepsi açıkken bütçe aşılmaz, geçmiş ve 120 günden uzak günler atlanır', () => {
    const p = planReminders(cal.events, { ...off, kandil: true, bayram: true, ozel: true }, now);
    expect(p.length).toBeLessThanOrEqual(RESERVED);
    expect(p.every((x) => x.at > now && x.at < now + 120 * 86400_000)).toBe(true);
    expect(p[0].id).toBe('nur-cal-2027-mirac-before');
  });
});
