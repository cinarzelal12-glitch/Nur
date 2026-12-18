import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, View } from 'react-native';

import { dayjs } from '@/core/date';
import { AppText, Badge, Button, Card, IconButton, Screen, ScreenHeader, SectionHeader, useLayout } from '@/design/components/Primitives';
import { Sheet } from '@/design/components/Sheet';
import { Icon } from '@/design/icons/Icon';
import { useTheme } from '@/design/theme';

import {
  countdownTo,
  eventsOn,
  formatHijri,
  hijriSpan,
  localKey,
  monthGrid,
  toHijri,
  upcomingEvents,
  type CalEvent,
  type Calendar,
} from './calendar.model';
import { useCalendar } from './calendar.store';
import { useNotifications } from '@/features/notifications/notifications.store';
import { PermissionBanner } from '@/features/notifications/PermissionBanner';
import { DayMarker, KindMotif, Legend } from './components/Markers';
import { countdownLabel, countdownParts, eventHijri, formatEventDate, kindOf, nameOf } from './format';
import { GROUP_LABEL, TIMING_LABEL, anyReminders, isReminded, type ReminderGroup, type ReminderPrefs } from './reminders';

const WEEK = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export const openEvent = (e: CalEvent) => router.push({ pathname: '/dini-gun/[id]', params: { id: e.id } });

export function CalendarScreen() {
  const { space } = useTheme();
  const { calendar, reminders } = useCalendar();
  const now = useNow();
  const today = localKey(now);
  const [month, setMonth] = useState(() => ({ y: now.getFullYear(), m: now.getMonth() + 1 }));
  const [selected, setSelected] = useState(today);
  const [sheet, setSheet] = useState(false);

  const bounds = useMemo(() => {
    const ys = calendar.years.map((y) => y.year);
    return { min: Math.min(...ys), max: Math.max(...ys) };
  }, [calendar.years]);
  const atMin = month.y < bounds.min || (month.y === bounds.min && month.m === 1);
  const atMax = month.y > bounds.max || (month.y === bounds.max && month.m === 12);
  const shift = (d: number) =>
    setMonth(({ y, m }) => {
      const t = m + d;
      return t < 1 ? { y: y - 1, m: 12 } : t > 12 ? { y: y + 1, m: 1 } : { y, m: t };
    });
  const isCurrentMonth = month.y === now.getFullYear() && month.m === now.getMonth() + 1;
  const goToday = () => {
    setMonth({ y: now.getFullYear(), m: now.getMonth() + 1 });
    setSelected(today);
  };
  const remindOn = anyReminders(reminders);

  return (
    <Screen>
      <ScreenHeader
        overline="Diyanet resmî takvimi"
        title="Dini Takvim"
        right={<IconButton icon="bell" label="Hatırlatma ayarları" onPress={() => setSheet(true)} active={remindOn} />}
      />

      <NextEventCard calendar={calendar} now={now} />

      <Card>
        <View style={{ gap: space.sm }}>
          <View style={[styles.row, { gap: space.sm }]}>
            <IconButton icon="chevronLeft" label="Önceki ay" onPress={atMin ? undefined : () => shift(-1)} />
            <View style={[styles.flex, styles.center]} testID="month-title">
              <AppText variant="cardTitle">{dayjs(`${month.y}-${String(month.m).padStart(2, '0')}-01`).format('MMMM YYYY')}</AppText>
              <AppText variant="caption" tone="sacred">
                {hijriSpan(calendar, month.y, month.m) ?? 'Resmî hicri tarih yok'}
              </AppText>
            </View>
            <IconButton icon="chevronRight" label="Sonraki ay" onPress={atMax ? undefined : () => shift(1)} />
          </View>
          {!isCurrentMonth && (
            <View style={styles.center}>
              <Pressable onPress={goToday} accessibilityRole="button" testID="go-today" hitSlop={8}>
                <AppText variant="captionStrong" tone="accent">
                  Bugüne dön
                </AppText>
              </Pressable>
            </View>
          )}
          <MonthGrid calendar={calendar} year={month.y} month={month.m} today={today} selected={selected} onSelect={setSelected} />
          <Legend />
        </View>
      </Card>

      <SelectedDay calendar={calendar} day={selected} today={today} />

      <SectionHeader label="Yaklaşan günler" />
      <UpcomingList calendar={calendar} now={now} reminders={reminders} />

      <HijriNote calendar={calendar} />
      <SourceCard />

      <ReminderSheet visible={sheet} onClose={() => setSheet(false)} />
    </Screen>
  );
}

// ─── Sıradaki gün (geri sayım) ──────────────────────────────────────────────

function NextEventCard({ calendar, now }: { calendar: Calendar; now: Date }) {
  const { colors, space } = useTheme();
  const next = upcomingEvents(calendar, localKey(now), 1)[0];
  if (!next) {
    return (
      <Card variant="sacred">
        <AppText variant="bodyStrong">Yaklaşan gün yok</AppText>
        <AppText variant="caption" tone="secondary">
          Uygulamadaki takvim {calendar.years.at(-1)?.year} yılı sonunda bitiyor. Diyanet yeni yılın listesini yayımlayınca güncellenecek.
        </AppText>
      </Card>
    );
  }
  const c = countdownTo(next, now);
  const parts = countdownParts(c);
  const kind = kindOf(next);
  return (
    <Card variant="hero" onPress={() => openEvent(next)} accessibilityLabel={`Sıradaki: ${nameOf(next)}, ${countdownLabel(c, next)}. Ayrıntılar`}>
      <View style={[styles.row, { gap: space.md }]} testID="next-event">
        <KindMotif kind={kind} size={52} />
        <View style={[styles.flex, { gap: 2 }]}>
          <AppText variant="overline" tone="onHeroMuted">
            Sıradaki · {countdownLabel(c, next)}
          </AppText>
          <AppText variant="cardTitle" tone="onHero">
            {nameOf(next)}
          </AppText>
          <AppText variant="caption" tone="onHeroMuted">
            {formatEventDate(next)}
          </AppText>
        </View>
      </View>
      {parts && (
        <View style={[styles.row, { gap: space.sm, marginTop: space.md }]} testID="calendar-countdown">
          {parts.map((p) => (
            <View key={p.unit} style={[styles.countBox, { borderColor: kind === 'bayram' ? colors.sacred : colors.gold }]}>
              <AppText variant="cardTitle" tone="onHero">
                {p.value}
              </AppText>
              <AppText variant="caption" tone="onHeroMuted">
                {p.unit}
              </AppText>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

// ─── Ay ızgarası ────────────────────────────────────────────────────────────

function MonthGrid({
  calendar,
  year,
  month,
  today,
  selected,
  onSelect,
}: {
  calendar: Calendar;
  year: number;
  month: number;
  today: string;
  selected: string;
  onSelect: (k: string) => void;
}) {
  const { colors, radius } = useTheme();
  const { isTablet } = useLayout();
  const weeks = monthGrid(year, month);
  const cellH = isTablet ? 68 : 54;
  return (
    <View accessibilityRole="grid">
      <View style={styles.week}>
        {WEEK.map((w, i) => (
          <AppText key={w} variant="captionStrong" tone={i >= 5 ? 'sacred' : 'secondary'} style={styles.weekLabel}>
            {w}
          </AppText>
        ))}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={styles.week}>
          {week.map((k, di) => {
            if (!k) return <View key={di} style={[styles.cell, { height: cellH }]} />;
            const evs = eventsOn(calendar, k);
            const h = toHijri(calendar, k);
            const isToday = k === today;
            const isSel = k === selected;
            const first = evs[0];
            const kind = first ? kindOf(first) : null;
            const tint =
              kind === 'bayram' ? colors.sacred : kind === 'kandil' || kind === 'arefe' ? colors.gold : kind === 'ozel' ? colors.info : null;
            const label = [
              dayjs(k).format('D MMMM dddd'),
              h ? formatHijri(h) : null,
              ...evs.map(nameOf),
              isToday ? 'bugün' : null,
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <Pressable
                key={k}
                testID={`day-${k}`}
                onPress={() => onSelect(k)}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: isSel }}
                style={({ pressed }) => [
                  styles.cell,
                  {
                    height: cellH,
                    borderRadius: radius.sm,
                    backgroundColor: isSel ? colors.accent : tint ? `${tint}1F` : 'transparent',
                    borderWidth: isToday ? 1.5 : 0,
                    borderColor: colors.gold,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <AppText variant="bodyStrong" style={[{ fontVariant: ['lining-nums'] }, isSel && { color: colors.onAccent }]}>
                  {Number(k.slice(8))}
                </AppText>
                <AppText
                  variant="caption"
                  style={{ fontSize: 10, lineHeight: 12, color: isSel ? colors.onAccent : h?.d === 1 ? colors.sacred : colors.textSecondary }}
                >
                  {h ? (h.d === 1 ? h.monthName.slice(0, 3) : h.d) : ' '}
                </AppText>
                <View style={styles.markerSlot}>{kind && <DayMarker kind={kind} size={isTablet ? 12 : 10} />}</View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// ─── Seçili gün ─────────────────────────────────────────────────────────────

function SelectedDay({ calendar, day, today }: { calendar: Calendar; day: string; today: string }) {
  const { colors, space } = useTheme();
  const h = toHijri(calendar, day);
  const evs = eventsOn(calendar, day);
  return (
    <Card variant={evs.length ? 'ornate' : 'plain'}>
      <View style={{ gap: space.sm }} testID="selected-day">
        <AppText variant="overline" tone="secondary">
          {day === today ? 'Bugün' : 'Seçili gün'}
        </AppText>
        <AppText variant="cardTitle">{dayjs(day).format('D MMMM YYYY, dddd')}</AppText>
        <AppText variant="body" tone="sacred">
          {h ? `${formatHijri(h)} (hicri)` : 'Bu gün için resmî hicri tarih yok. Aşağıdaki nota bakın.'}
        </AppText>
        {evs.length === 0 && (
          <AppText variant="caption" tone="secondary">
            Bu gün takvimde dini gün yok.
          </AppText>
        )}
        {evs.map((e) => (
          <Pressable
            key={e.id}
            onPress={() => openEvent(e)}
            accessibilityRole="button"
            accessibilityLabel={`${nameOf(e)}. Ayrıntılar`}
            style={({ pressed }) => [styles.row, styles.eventRow, { gap: space.sm, borderColor: colors.divider, opacity: pressed ? 0.7 : 1 }]}
          >
            <DayMarker kind={kindOf(e)} size={18} />
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{nameOf(e)}</AppText>
              {e.endDate && (
                <AppText variant="caption" tone="secondary">
                  {formatEventDate(e)}
                </AppText>
              )}
            </View>
            <Icon name="chevronRight" size={18} color={colors.textSecondary} />
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

// ─── Yaklaşan günler ────────────────────────────────────────────────────────

function UpcomingList({ calendar, now, reminders }: { calendar: Calendar; now: Date; reminders: ReminderPrefs }) {
  const { colors, space } = useTheme();
  const { toggleEventReminder } = useCalendar();
  const { requestIfNeeded } = useNotifications();
  const [showAll, setShowAll] = useState(false);
  const all = upcomingEvents(calendar, localKey(now), 100);
  const list = showAll ? all : all.slice(0, 6);
  if (!all.length) {
    return (
      <AppText variant="caption" tone="secondary">
        Takvimdeki bütün günler geçti.
      </AppText>
    );
  }
  return (
    <View style={{ gap: space.sm }} testID="upcoming-list">
      {list.map((e) => {
        const c = countdownTo(e, now);
        const on = isReminded(reminders, e);
        const kind = kindOf(e);
        return (
          <Card key={e.id} variant={kind === 'kandil' ? 'sacred' : 'plain'} onPress={() => openEvent(e)} accessibilityLabel={`${nameOf(e)}, ${countdownLabel(c, e)}. Ayrıntılar`}>
            <View style={[styles.row, { gap: space.md }]}>
              <KindMotif kind={kind} size={34} />
              <View style={[styles.flex, { gap: 2 }]}>
                <Badge label={countdownLabel(c, e)} tone={kind === 'bayram' ? 'sacred' : kind === 'ozel' ? 'info' : 'gold'} />
                <AppText variant="bodyStrong">{nameOf(e)}</AppText>
                <AppText variant="caption" tone="secondary">
                  {formatEventDate(e)} · {eventHijri(e)}
                </AppText>
              </View>
              <Pressable
                onPress={() => {
                  toggleEventReminder(e);
                  if (!on) void requestIfNeeded();
                }}
                testID={`remind-${e.id}`}
                accessibilityRole="switch"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${nameOf(e)} hatırlatması`}
                hitSlop={8}
                style={[styles.bell, { borderColor: on ? colors.gold : colors.border, backgroundColor: on ? `${colors.gold}26` : 'transparent' }]}
              >
                <Icon name="bell" size={18} color={on ? colors.goldDeep : colors.textSecondary} />
              </Pressable>
            </View>
          </Card>
        );
      })}
      {all.length > 6 && (
        <Button
          label={showAll ? 'Daha az göster' : `Tümünü göster (${all.length})`}
          variant="secondary"
          onPress={() => setShowAll((v) => !v)}
          testID="toggle-all"
        />
      )}
    </View>
  );
}


// ─── Hicri tarih notu ve kaynak ─────────────────────────────────────────────

function HijriNote({ calendar }: { calendar: Calendar }) {
  const { space } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} testID="hijri-note">
        <View style={[styles.row, { gap: space.sm }]}>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">Hicri tarihler neden farklı olabilir?</AppText>
            <AppText variant="caption" tone="secondary">
              {open ? 'Kapat' : 'Açıklamayı göster'}
            </AppText>
          </View>
          <Icon name={open ? 'chevronLeft' : 'chevronRight'} size={18} />
        </View>
      </Pressable>
      {open && (
        <View style={{ gap: space.sm, marginTop: space.sm }}>
          <AppText variant="caption">
            Hicri ay, yeni hilalin görülmesiyle ya da onun hesabıyla başlar. Türkiye'de Diyanet ay başlarını astronomik hesapla
            önceden belirler; bu uygulamadaki hicri tarihler yalnızca Diyanet'in yayımladığı ay başlarından sayılır.
          </AppText>
          <AppText variant="caption">
            Suudi Arabistan'ın Ümmü'l-Kura takvimi, hilali gözle görmeyi esas alan ülkeler ve sabit aritmetik (tablolu) hicri
            takvimler aynı güne 1, bazen 2 gün farklı tarih verebilir. Bu nedenle başka bir uygulamada ya da ülkede bayram ve
            kandil tarihi farklı görünebilir.
          </AppText>
          <AppText variant="caption">
            Uygulama hicri tarihi kendisi hesaplamaz ve tahmin etmez. Resmî listenin kapsamadığı günlerde (şu an{' '}
            {calendar.coverage ? `${dayjs(calendar.coverage.from).format('D MMMM YYYY')} – ${dayjs(calendar.coverage.to).format('D MMMM YYYY')}` : '—'}{' '}
            dışı) hicri tarih gösterilmez.
          </AppText>
        </View>
      )}
    </Card>
  );
}

function SourceCard() {
  const { space } = useTheme();
  const { calendar, update, canUpdate, checkForUpdates } = useCalendar();
  return (
    <Card variant="sacred">
      <View style={{ gap: space.xs }} testID="calendar-source">
        <AppText variant="overline" tone="secondary">
          Kaynak
        </AppText>
        <AppText variant="caption">
          Diyanet İşleri Başkanlığı, Vakit Hesaplama — Dini Günler Listesi (
          {calendar.years.map((y) => `${y.year}${y.revision > 1 ? ` rev. ${y.revision}` : ''}`).join(', ')}). Son kontrol:{' '}
          {dayjs(calendar.years.at(-1)?.source.checkedAt).format('D MMMM YYYY')}.
        </AppText>
        <View style={[styles.row, { gap: space.sm, flexWrap: 'wrap' }]}>
          {calendar.years.map((y) => (
            <Pressable key={y.year} onPress={() => Linking.openURL(y.source.url)} accessibilityRole="link" hitSlop={6}>
              <AppText variant="captionStrong" tone="accent">
                {y.year} listesini aç
              </AppText>
            </Pressable>
          ))}
        </View>
        {canUpdate ? (
          <View style={{ gap: space.xs }}>
            <Button
              label={update.state === 'checking' ? 'Denetleniyor…' : 'Takvim güncellemesini denetle'}
              variant="secondary"
              icon="history"
              disabled={update.state === 'checking'}
              onPress={checkForUpdates}
              testID="check-updates"
            />
            {update.state === 'done' && (
              <AppText variant="caption" tone="secondary">
                {update.added.length ? `Yeni takvim yüklendi: ${update.added.join(', ')}.` : 'Takvim güncel.'}
              </AppText>
            )}
            {update.state === 'error' && update.error && (
              <AppText variant="caption" tone="sacred">
                {update.error.message} Uygulamadaki doğrulanmış takvim kullanılmaya devam ediyor.
              </AppText>
            )}
          </View>
        ) : (
          <AppText variant="caption" tone="secondary">
            Bu sürüm sunucuya bağlı değil; uygulamayla gelen doğrulanmış takvim kullanılıyor.
          </AppText>
        )}
      </View>
    </Card>
  );
}

// ─── Hatırlatma ayarları ────────────────────────────────────────────────────

function ReminderSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} title="Dini gün hatırlatmaları" onClose={onClose} testID="reminder-sheet">
      <PermissionBanner />
      <ReminderGroupSwitches />
      <AppText variant="caption" tone="secondary">
        Listede zil ile tek tek günleri ayrıca açıp kapatabilirsiniz.
      </AppText>
      <ReminderTimingPicker />
      <AppText variant="caption" tone="secondary">
        Saatler telefonunuzun yerel saatidir. Hatırlatmalar namaz bildirimleriyle aynı izni kullanır; izin yoksa Ayarlar › Bildirimler
        ekranından verebilirsiniz. Telefonun pil tasarrufu ayarları bildirimleri geciktirebilir. Bildirimler gerçek cihazda henüz
        sınanmadı.
      </AppText>
      <Button label="Bildirim izinleri" variant="secondary" icon="bell" onPress={() => { onClose(); router.push('/bildirimler'); }} />
      <Button label="Tamam" onPress={onClose} testID="reminder-done" />
    </Sheet>
  );
}


/** Hatırlatma zamanı seçimi (takvim penceresi ve Ayarlar ortak). */
export function ReminderTimingPicker() {
  const { colors, space, radius } = useTheme();
  const { reminders, setReminders } = useCalendar();
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="captionStrong">Ne zaman?</AppText>
        {(Object.keys(TIMING_LABEL) as ReminderPrefs['timing'][]).map((t) => {
          const on = reminders.timing === t;
          return (
            <Pressable
              key={t}
              testID={`timing-${t}`}
              onPress={() => setReminders({ ...reminders, timing: t })}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[
                styles.row,
                { gap: space.sm, padding: space.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: on ? colors.gold : colors.border },
              ]}
            >
              <Icon name={on ? 'check' : 'bell'} size={18} color={on ? colors.goldDeep : colors.textSecondary} />
              <AppText variant="body">{TIMING_LABEL[t]}</AppText>
            </Pressable>
          );
        })}
      </View>
  );
}

/** Kandil / bayram / diğer gün anahtarları (takvim penceresi ve Ayarlar ekranı ortak kullanır). */
export function ReminderGroupSwitches() {
  const { colors, space } = useTheme();
  const { reminders, setReminderGroup } = useCalendar();
  const { requestIfNeeded } = useNotifications();
  return (
    <View style={{ gap: space.sm }}>
      {(['kandil', 'bayram', 'ozel'] as ReminderGroup[]).map((g) => (
        <View key={g} style={[styles.row, { gap: space.sm }]}>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{GROUP_LABEL[g]}</AppText>
            <AppText variant="caption" tone="secondary">
              {g === 'kandil' ? 'Regaib, Miraç, Berat, Mevlid, Kadir' : g === 'bayram' ? 'Ramazan ve Kurban bayramları, arefeler' : 'Ramazan başı, hicri yılbaşı, Aşure, üç aylar'}
            </AppText>
          </View>
          <Switch
            testID={`remind-group-${g}`}
            value={reminders[g]}
            onValueChange={(v) => {
              setReminderGroup(g, v);
              if (v) void requestIfNeeded();
            }}
            trackColor={{ true: colors.accent, false: colors.surfaceSunk }}
            accessibilityLabel={`${GROUP_LABEL[g]} hatırlatması`}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center' },
  week: { flexDirection: 'row' },
  weekLabel: { flex: 1, textAlign: 'center', paddingVertical: 4 },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 4, margin: 1.5 },
  markerSlot: { height: 13, justifyContent: 'center', alignItems: 'center' },
  countBox: { flex: 1, alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingVertical: 6 },
  eventRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  bell: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
