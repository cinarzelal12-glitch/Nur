/**
 * Yıl dosyalarının bütünlüğü. Diyanet listesinden aktarılırken yapılan her yazım
 * hatası (yanlış gün, yanlış hicri tarih, yanlış haftanın günü) burada yakalanır.
 */
import y2026 from '@/data/religious-calendar/diyanet-2026.json';
import y2027 from '@/data/religious-calendar/diyanet-2027.json';
import { EVENT_META, EVENT_TYPES, validateYearFile, yearFileSchema } from '@/features/religious-calendar/calendar.model';

const files = [y2026, y2027].map((f) => yearFileSchema.parse(f));

describe('Diyanet yıl dosyaları', () => {
  it('şemaya uyar ve "verified" işaretlidir', () => {
    expect(files.map((f) => f.year)).toEqual([2026, 2027]);
  });

  it('her olay resmî ay başıyla tutarlı, hafta günleri doğru, ay uzunlukları 29/30', () => {
    expect(validateYearFile(files[0])).toEqual([]);
    expect(validateYearFile(files[1], files[0].monthStarts)).toEqual([]);
  });

  it('istenen bütün dini gün türleri her iki yılda da var', () => {
    const wanted = ['regaib', 'mirac', 'berat', 'mevlid', 'kadir', 'ramazan', 'ramazan-bayrami', 'kurban-bayrami', 'hicri-yilbasi', 'asure', 'uc-aylar'];
    const all = files.flatMap((f) => f.events.map((e) => e.type));
    for (const w of wanted) expect(all).toContain(w);
    for (const t of EVENT_TYPES) expect(EVENT_META[t].name).toBeTruthy();
  });

  it('resmî listedeki tarihler (örnek satırlar)', () => {
    const at = (id: string) => files.flatMap((f) => f.events).find((e) => e.id === id);
    expect(at('2026-regaib')).toMatchObject({ date: '2026-12-10', hijri: [1448, 7, 1] });
    expect(at('2027-mirac')).toMatchObject({ date: '2027-01-04', hijri: [1448, 7, 26] });
    expect(at('2027-ramazan')).toMatchObject({ date: '2027-02-08' });
    expect(at('2027-kurban-bayrami')).toMatchObject({ date: '2027-05-16', endDate: '2027-05-19' });
    expect(at('2027-mevlid')).toMatchObject({ date: '2027-08-13', hijri: [1449, 3, 11] });
  });

  it('doğrulayıcı hatalı satırı yakalar', () => {
    const broken = structuredClone(files[1]);
    broken.events[0].date = '2027-01-05';
    broken.events[0].weekday = 'Salı';
    expect(validateYearFile(broken, files[0].monthStarts).join()).toMatch(/2027-mirac.*2027-01-04 olmalı/);
    const badMonth = structuredClone(files[1]);
    badMonth.monthStarts[1].date = '2027-02-10';
    expect(validateYearFile(badMonth, files[0].monthStarts).join()).toMatch(/gün \(29 ya da 30 olmalı\)/);
  });
});
