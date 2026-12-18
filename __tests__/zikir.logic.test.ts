import {
  BUILT_IN_ZIKIRS,
  canUndo,
  historyList,
  initialZikirState,
  laps,
  migrateV1,
  targetOf,
  todayTotal,
  validateNewZikir,
  zikirReducer,
  zikirStateSchema,
  type ZikirAction,
  type ZikirState,
} from '@/features/zikir/zikir.logic';
import { beadCountFor, beadLayout, filledBeads, separatorIndices } from '@/features/zikir/tesbihGeometry';

const run = (s: ZikirState, ...actions: ZikirAction[]) => actions.reduce(zikirReducer, s);
const times = (n: number, a: ZikirAction) => Array.from({ length: n }, () => a);
const s0 = initialZikirState('2026-12-11');

describe('hazır zikirler', () => {
  it('istenen beş zikir var', () => {
    expect(BUILT_IN_ZIKIRS.map((z) => z.name)).toEqual(['Sübhânallah', 'Elhamdülillâh', 'Allâhu Ekber', 'Estağfirullah', 'Salavat']);
  });
});

describe('sayaç', () => {
  it('her dokunuş bir artırır; 1000 art arda dokunuşta sayı kaybolmaz', () => {
    const s = run(s0, ...times(1000, { type: 'increment' }));
    expect(s.counts.subhanallah).toBe(1000);
    expect(todayTotal(s)).toBe(1000);
  });

  it('geri al son dokunuşu geri alır, boşken bir şey yapmaz', () => {
    let s = run(s0, ...times(3, { type: 'increment' }), { type: 'undo' });
    expect(s.counts.subhanallah).toBe(2);
    s = run(s, { type: 'undo' }, { type: 'undo' });
    expect(s.counts.subhanallah).toBe(0);
    expect(canUndo(s)).toBe(false);
    expect(run(s, { type: 'undo' })).toBe(s);
  });

  it('sıfırlama geri alınabilir', () => {
    const s = run(s0, ...times(7, { type: 'increment' }), { type: 'reset' });
    expect(s.counts.subhanallah).toBe(0);
    expect(run(s, { type: 'undo' }).counts.subhanallah).toBe(7);
  });

  it('geri al yalnızca etkin zikri etkiler', () => {
    const s = run(s0, { type: 'increment' }, { type: 'select', id: 'salavat' }, { type: 'undo' });
    expect(s.counts.subhanallah).toBe(1);
    expect(canUndo(s)).toBe(false);
  });

  it('tur hesabı', () => {
    expect(laps(70, 33)).toEqual({ completed: 2, inLap: 4 });
    expect(laps(33, 33)).toEqual({ completed: 1, inLap: 0 });
  });
});

describe('hedefler', () => {
  it('33, 99, 100 ve özel hedef; geçersiz değer yok sayılır', () => {
    expect(targetOf(s0, 'subhanallah')).toBe(33);
    expect(targetOf(s0, 'estagfirullah')).toBe(100);
    let s = run(s0, { type: 'setTarget', id: 'subhanallah', target: 99 });
    expect(targetOf(s, 'subhanallah')).toBe(99);
    s = run(s, { type: 'setTarget', id: 'subhanallah', target: 500 });
    expect(targetOf(s, 'subhanallah')).toBe(500);
    for (const bad of [0, -1, 10000, 2.5, NaN]) {
      expect(run(s, { type: 'setTarget', id: 'subhanallah', target: bad })).toBe(s);
    }
  });
});

describe('özel zikir', () => {
  const add = (name: string, target = 33): ZikirAction => ({ type: 'addZikir', id: `ozel-${name}`, input: { name, target } });

  it('eklenir, seçilir, hedefi kaydedilir', () => {
    const s = run(s0, add('Lâ havle', 99));
    expect(s.customZikirs.map((z) => z.name)).toEqual(['Lâ havle']);
    expect(s.activeId).toBe('ozel-Lâ havle');
    expect(targetOf(s, 'ozel-Lâ havle')).toBe(99);
  });

  it('boş ad, aynı ad (büyük/küçük harf duyarsız) ve geçersiz hedef reddedilir', () => {
    const s = run(s0, add('Lâ havle'));
    expect(validateNewZikir(s, { name: '  ', target: 33 })).toMatch(/boş/);
    expect(validateNewZikir(s, { name: 'LÂ HAVLE', target: 33 })).toMatch(/zaten/);
    expect(validateNewZikir(s, { name: 'sübhânallah', target: 33 })).toMatch(/zaten/);
    expect(validateNewZikir(s, { name: 'Yeni', target: 0 })).toMatch(/Hedef/);
    expect(run(s, add(''))).toBe(s);
  });

  it('silinince bugünkü sayısı geçmişte adıyla korunur; hazır zikir silinemez', () => {
    let s = run(s0, add('Lâ havle'), ...times(5, { type: 'increment' }), { type: 'deleteZikir', id: 'ozel-Lâ havle' });
    expect(s.customZikirs).toEqual([]);
    expect(s.activeId).toBe('subhanallah');
    expect(historyList(s)[0]).toMatchObject({ isToday: true, total: 5, items: [{ name: 'Lâ havle', count: 5 }] });
    expect(run(s, { type: 'deleteZikir', id: 'subhanallah' })).toBe(s);
    // Gün dönünce bu satır kaybolmaz
    s = run(s, { type: 'increment' }, { type: 'rollover', today: '2026-12-12' });
    expect(s.history['2026-12-11'].total).toBe(6);
  });
});

describe('günlük geçmiş', () => {
  it('gün dönünce sayaçlar zikir adlarıyla tarih bazlı geçmişe taşınır', () => {
    let s = run(s0, ...times(3, { type: 'increment' }), { type: 'select', id: 'salavat' }, ...times(2, { type: 'increment' }));
    s = run(s, { type: 'rollover', today: '2026-12-12' });
    expect(s.day).toBe('2026-12-12');
    expect(s.counts).toEqual({});
    expect(s.undo).toEqual([]);
    expect(s.history['2026-12-11']).toEqual({
      total: 5,
      items: [
        { id: 'subhanallah', name: 'Sübhânallah', count: 3 },
        { id: 'salavat', name: 'Salavat', count: 2 },
      ],
    });
    expect(run(s, { type: 'rollover', today: '2026-12-12' })).toBe(s);
    // Saat geri alınırsa: sayılar silinmez/taşınmaz, yalnızca gün etiketi düzelir
    const back = run(s, { type: 'rollover', today: '2026-12-01' });
    expect(back.counts).toEqual(s.counts);
    expect(back.history).toEqual(s.history);
    expect(back.day).toBe('2026-12-01');
  });

  it('gün silinebilir; temizleme geçmişi siler, bugünkü sayaçlara dokunmaz', () => {
    let s = run(s0, { type: 'increment' }, { type: 'rollover', today: '2026-12-12' }, { type: 'increment' });
    s = run(s, { type: 'rollover', today: '2026-12-13' }, { type: 'increment' });
    expect(Object.keys(s.history)).toEqual(['2026-12-11', '2026-12-12']);
    s = run(s, { type: 'deleteHistoryDay', day: '2026-12-11' });
    expect(Object.keys(s.history)).toEqual(['2026-12-12']);
    s = run(s, { type: 'clearHistory' });
    expect(s.history).toEqual({});
    expect(todayTotal(s)).toBe(1);
  });
});

describe('göç (v1 → v2)', () => {
  it('eski sayılar ve geçmiş kaybolmaz; şemadan geçer', () => {
    const v2 = migrateV1({
      day: '2026-12-11',
      activeId: 'lailaheillallah',
      counts: { subhanallah: 10, lailaheillallah: 4 },
      history: { '2026-12-10': 50 },
    });
    expect(v2.counts).toEqual({ subhanallah: 10, lailaheillallah: 4 });
    expect(v2.customZikirs[0].name).toBe('Lâ ilâhe illallah');
    expect(v2.activeId).toBe('lailaheillallah');
    expect(v2.history['2026-12-10'].total).toBe(50);
    expect(zikirStateSchema.safeParse(v2).success).toBe(true);
  });
});

describe('tesbih geometrisi', () => {
  it('hedef 100\'e kadar birebir tane, üstünde oranlı', () => {
    expect(beadCountFor(33)).toBe(33);
    expect(beadCountFor(500)).toBe(100);
    expect(filledBeads(10, 33)).toBe(10);
    expect(filledBeads(250, 500)).toBe(50);
    expect(separatorIndices(99)).toEqual([32, 65]);
    expect(separatorIndices(33)).toEqual([]);
  });

  it('taneler halka üzerinde, altta imame boşluğu var', () => {
    const beads = beadLayout(33, 100, 100, 80);
    expect(beads).toHaveLength(33);
    for (const b of beads) expect(Math.hypot(b.x - 100, b.y - 100)).toBeCloseTo(80, 5);
    // En alttaki nokta (100, 180) ile ilk tane arasında boşluk
    expect(Math.hypot(beads[0].x - 100, beads[0].y - 180)).toBeGreaterThan(15);
  });
});
