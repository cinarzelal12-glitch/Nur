import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { dayjs } from '@/core/date';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { AppText, Button, Card, IconButton, Screen, SectionHeader, StackHeader } from '@/design/components/Primitives';
import { EmptyState } from '@/design/components/States';
import { useTheme } from '@/design/theme';
import { goBack } from '@/features/settings/SettingsScreen';

import { historyList } from './zikir.logic';
import { useZikir } from './zikir.store';

type Confirm = { kind: 'day'; day: string } | { kind: 'all' } | null;

/** Tarih bazlı zikir geçmişi: son 7 günün grafiği ve gün gün döküm. */
export function ZikirHistoryScreen() {
  const { colors, space } = useTheme();
  const { state, dispatch } = useZikir();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const days = historyList(state);
  const past = days.filter((d) => !d.isToday);

  // Son 7 gün (boş günler dahil), soldan sağa eskiden yeniye.
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = dayjs(state.day).subtract(6 - i, 'day').format('YYYY-MM-DD');
    const found = days.find((x) => x.day === d);
    return { day: d, total: found?.total ?? 0 };
  });
  const max = Math.max(1, ...week.map((w) => w.total));
  const weekTotal = week.reduce((a, b) => a + b.total, 0);

  return (
    <Screen>
      <StackHeader overline="Zikirmatik" title="Zikir Geçmişi" onBack={goBack} />

      <Card variant="hero">
        <AppText variant="overline" tone="onHeroMuted">
          Son 7 gün
        </AppText>
        <AppText variant="screenTitle" tone="onHero">
          {weekTotal}
        </AppText>
        <View style={[styles.chart, { gap: space.xs, marginTop: space.md }]} accessibilityLabel={`Son 7 günde toplam ${weekTotal} zikir`}>
          {week.map((w) => (
            <View key={w.day} style={styles.chartCol}>
              <AppText variant="caption" tone="onHeroMuted" style={styles.center} numberOfLines={1}>
                {w.total > 0 ? w.total : ''}
              </AppText>
              <View style={styles.barArea}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: `${Math.max((w.total / max) * 100, w.total > 0 ? 4 : 0)}%`,
                      backgroundColor: w.day === state.day ? colors.goldLight : colors.gold,
                    },
                  ]}
                />
              </View>
              <AppText variant="caption" tone={w.day === state.day ? 'onHero' : 'onHeroMuted'} style={styles.center}>
                {dayjs(w.day).format('dd')}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      <SectionHeader label="Günler" />
      {days.map((d) =>
        d.isToday && d.total === 0 && past.length > 0 ? null : (
          <Card key={d.day}>
            <View style={[styles.row, { gap: space.sm }]}>
              <View style={styles.flex}>
                <AppText variant="overline" tone="secondary">
                  {d.isToday ? 'Bugün' : dayjs(d.day).format('dddd')}
                </AppText>
                <AppText variant="cardTitle">{dayjs(d.day).format('D MMMM YYYY')}</AppText>
              </View>
              <AppText variant="cardTitle" tone="accent">
                {d.total}
              </AppText>
              {!d.isToday && (
                <IconButton icon="trash" label={`${dayjs(d.day).format('D MMMM')} kaydını sil`} onPress={() => setConfirm({ kind: 'day', day: d.day })} />
              )}
            </View>
            {d.items.length === 0 ? (
              <AppText variant="caption" tone="secondary" style={{ marginTop: space.xs }}>
                Henüz zikir yok.
              </AppText>
            ) : (
              <View style={{ marginTop: space.sm, gap: 6 }}>
                {d.items.map((it, i) => (
                  <View key={`${it.id}-${i}`} style={[styles.row, styles.between]}>
                    <AppText variant="body" tone="secondary">
                      {it.name}
                    </AppText>
                    <AppText variant="time">{it.count}</AppText>
                  </View>
                ))}
              </View>
            )}
          </Card>
        ),
      )}

      {past.length === 0 && (
        <EmptyState icon="history" title="Önceki günlere ait kayıt yok" message="Her gece yarısı günün zikirleri tarihiyle birlikte buraya eklenir." />
      )}

      {past.length > 0 && (
        <View style={{ alignItems: 'center' }}>
          <Button label="Tüm geçmişi temizle" variant="danger" icon="trash" onPress={() => setConfirm({ kind: 'all' })} testID="history-clear" />
        </View>
      )}

      <ConfirmDialog
        visible={confirm?.kind === 'day'}
        title="Bu günün kaydı silinsin mi?"
        message={confirm?.kind === 'day' ? `${dayjs(confirm.day).format('D MMMM YYYY')} tarihli zikir kaydı silinecek. Bu işlem geri alınamaz.` : ''}
        confirmLabel="Sil"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm?.kind === 'day') dispatch({ type: 'deleteHistoryDay', day: confirm.day });
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        visible={confirm?.kind === 'all'}
        title="Tüm geçmiş silinsin mi?"
        message={`${past.length} günlük kayıt silinecek. Bugünkü sayaçlar etkilenmez. Bu işlem geri alınamaz.`}
        confirmLabel="Hepsini sil"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          dispatch({ type: 'clearHistory' });
          setConfirm(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { justifyContent: 'space-between' },
  center: { textAlign: 'center' },
  chart: { flexDirection: 'row', height: 150 },
  chartCol: { flex: 1, gap: 4 },
  barArea: { flex: 1, justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
});
