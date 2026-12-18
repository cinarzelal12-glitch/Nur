import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { z } from 'zod';

import { fail, ok, reportError, type AppError, type Result } from '@/core/errors';
import { fetchJson } from '@/core/http';
import { readJson, writeJson } from '@/core/storage';
import { API_URL } from '@/features/prayer-times/api';

import { buildCalendar, yearFileSchema, type Calendar, type YearFile } from './calendar.model';
import { BUNDLED, acceptRemote } from './calendar.data';
import { defaultReminderPrefs, reminderPrefsSchema, setGroup, toggleEvent, type ReminderGroup, type ReminderPrefs } from './reminders';
import type { CalEvent } from './calendar.model';

const KEY = 'nur:v1:calendar-years';
const cachedSchema = z.object({ files: z.array(yearFileSchema), checkedAt: z.string().nullable() });

export type UpdateStatus = { state: 'idle' | 'checking' | 'done' | 'error'; checkedAt: string | null; added: number[]; error: AppError | null };

const indexSchema = z.object({ years: z.array(z.object({ year: z.number(), revision: z.number() })) });

async function getCalendarJson(path: string): Promise<Result<unknown>> {
  const r = await fetchJson(`${API_URL}${path}`);
  if (!r.ok) return fail('network', `Takvim güncellemesi denetlenemedi: ${r.error.message}`, r.error);
  if (!r.value.ok) return fail('network', `Takvim sunucusu hata döndürdü (${r.value.status}).`);
  return ok(r.value.body);
}

const REMINDER_KEY = 'nur:v1:calendar-reminders';

type Ctx = {
  reminders: ReminderPrefs;
  setReminders: (p: ReminderPrefs) => void;
  toggleEventReminder: (e: CalEvent) => void;
  setReminderGroup: (g: ReminderGroup, on: boolean) => void;
  calendar: Calendar;
  update: UpdateStatus;
  canUpdate: boolean;
  checkForUpdates: () => void;
};

const CalendarContext = createContext<Ctx | null>(null);

export function CalendarProvider({ children }: { children: ReactNode }) {
  const [remote, setRemote] = useState<YearFile[]>([]);
  const [update, setUpdate] = useState<UpdateStatus>({ state: 'idle', checkedAt: null, added: [], error: null });
  const [reminders, setRemindersState] = useState<ReminderPrefs>(defaultReminderPrefs);

  useEffect(() => {
    readJson(REMINDER_KEY, reminderPrefsSchema).then((r) => {
      if (!r.ok) reportError(r.error);
      else if (r.value) setRemindersState(r.value);
    });
  }, []);

  const setReminders = useCallback((p: ReminderPrefs) => {
    setRemindersState(p);
    writeJson(REMINDER_KEY, p).then((w) => {
      if (!w.ok) reportError(w.error);
    });
  }, []);

  const toggleEventReminder = useCallback((e: CalEvent) => setReminders(toggleEvent(reminders, e)), [reminders, setReminders]);

  useEffect(() => {
    readJson(KEY, cachedSchema).then((r) => {
      if (!r.ok) return reportError(r.error);
      if (!r.value) return;
      // Önbellekteki dosyalar da yeniden denetlenir (uygulama sürümü değişmiş olabilir).
      const good = r.value.files.filter((f) => acceptRemote(f, BUNDLED).ok);
      setRemote(good);
      setUpdate((u) => ({ ...u, checkedAt: r.value!.checkedAt }));
    });
  }, []);

  const checkForUpdates = useCallback(async () => {
    if (!API_URL) return;
    setUpdate((u) => ({ ...u, state: 'checking', error: null }));
    const idx = await getCalendarJson('/v1/religious-calendar');
    const parsedIdx = idx.ok ? indexSchema.safeParse(idx.value) : null;
    if (!idx.ok || !parsedIdx?.success) {
      const error = idx.ok ? { kind: 'validation' as const, message: 'Takvim listesi okunamadı.' } : idx.error;
      reportError(error);
      return setUpdate((u) => ({ ...u, state: 'error', error }));
    }
    const known = [...BUNDLED, ...remote];
    const best = (year: number) => Math.max(0, ...known.filter((f) => f.year === year).map((f) => f.revision));
    const added: YearFile[] = [];
    for (const { year, revision } of parsedIdx.data.years) {
      if (revision <= best(year)) continue;
      const r = await getCalendarJson(`/v1/religious-calendar/${year}`);
      const acc = r.ok ? acceptRemote(r.value, [...known, ...added]) : r;
      if (acc.ok) added.push(acc.value);
      else reportError(acc.error);
    }
    const files = [...remote.filter((f) => !added.some((a) => a.year === f.year)), ...added];
    const checkedAt = new Date().toISOString();
    setRemote(files);
    setUpdate({ state: 'done', checkedAt, added: added.map((a) => a.year), error: null });
    const w = await writeJson(KEY, { files, checkedAt });
    if (!w.ok) reportError(w.error);
  }, [remote]);

  // Açılışta günde bir kez kontrol.
  useEffect(() => {
    if (!API_URL) return;
    const last = update.checkedAt ? Date.parse(update.checkedAt) : 0;
    if (Date.now() - last > 24 * 3600_000 && update.state === 'idle') checkForUpdates();
  }, [update.checkedAt, update.state, checkForUpdates]);

  const calendar = useMemo(() => buildCalendar([...BUNDLED, ...remote]), [remote]);
  const setReminderGroup = useCallback(
    (g: ReminderGroup, on: boolean) => setReminders(setGroup(reminders, g, on, calendar.events)),
    [reminders, setReminders, calendar.events],
  );
  const value = useMemo(
    () => ({ calendar, update, canUpdate: Boolean(API_URL), checkForUpdates, reminders, setReminders, toggleEventReminder, setReminderGroup }),
    [calendar, update, checkForUpdates, reminders, setReminders, toggleEventReminder, setReminderGroup],
  );
  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>;
}

export function useCalendar(): Ctx {
  const ctx = useContext(CalendarContext);
  if (!ctx) throw new Error('useCalendar, CalendarProvider içinde kullanılmalıdır.');
  return ctx;
}
