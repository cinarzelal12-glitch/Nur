import { useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, StyleSheet, Switch, View } from 'react-native';

import { shareText } from '@/core/share';
import { reportError } from '@/core/errors';
import { AppText, Badge, Button, Card, Screen, StackHeader } from '@/design/components/Primitives';
import { EmptyState } from '@/design/components/States';
import { OrnamentDivider } from '@/design/ornaments/Ornaments';
import { useTheme } from '@/design/theme';
import { goBack } from '@/features/settings/SettingsScreen';

import { EVENT_META, countdownTo } from './calendar.model';
import { useCalendar } from './calendar.store';
import { useNotifications } from '@/features/notifications/notifications.store';
import { useNow } from './CalendarScreen';
import { KIND_LABEL, KindMotif } from './components/Markers';
import { countdownLabel, countdownParts, eventHijri, formatEventDate, kindOf, nameOf, nightLabel } from './format';
import { GROUP_LABEL, TIMING_LABEL, groupOf, isReminded } from './reminders';

export function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, space } = useTheme();
  const { calendar, reminders, toggleEventReminder } = useCalendar();
  const { requestIfNeeded } = useNotifications();
  const now = useNow(15_000);
  const e = calendar.events.find((x) => x.id === id);

  if (!e) {
    return (
      <Screen>
        <StackHeader title="Dini gün" onBack={goBack} />
        <EmptyState icon="takvim" title="Gün bulunamadı" message="Bu gün takvimde yok ya da takvim güncellendi." action={{ label: 'Geri', onPress: goBack }} />
      </Screen>
    );
  }

  const meta = EVENT_META[e.type];
  const kind = kindOf(e);
  const c = countdownTo(e, now);
  const parts = countdownParts(c);
  const night = nightLabel(e);
  const on = isReminded(reminders, e);
  const group = groupOf(kind);
  const accent = kind === 'bayram' ? colors.sacred : kind === 'ozel' ? colors.info : colors.gold;

  return (
    <Screen>
      <StackHeader overline="Dini takvim" title={nameOf(e)} onBack={goBack} />

      <Card variant="ornate">
        <View style={[styles.center, { gap: space.sm }]} testID="event-detail">
          <KindMotif kind={kind} size={64} />
          <View style={styles.badgeWrap}>
            <Badge label={KIND_LABEL[kind]} tone={kind === 'bayram' ? 'sacred' : kind === 'ozel' ? 'info' : 'gold'} />
          </View>
          <AppText variant="screenTitle" style={styles.text}>
            {nameOf(e)}
          </AppText>
          <AppText variant="bodyStrong" style={styles.text}>
            {formatEventDate(e)}
          </AppText>
          <AppText variant="body" tone="sacred" style={styles.text}>
            {eventHijri(e)}
          </AppText>
          <OrnamentDivider />
          <AppText variant="overline" tone="secondary" testID="detail-countdown-label">
            {countdownLabel(c, e)}
          </AppText>
          {parts && (
            <View style={[styles.row, { gap: space.sm }]} testID="detail-countdown">
              {parts.map((p) => (
                <View key={p.unit} style={[styles.box, { borderColor: accent }]}>
                  <AppText variant="cardTitle">{p.value}</AppText>
                  <AppText variant="caption" tone="secondary">
                    {p.unit}
                  </AppText>
                </View>
              ))}
            </View>
          )}
        </View>
      </Card>

      <Card>
        <View style={{ gap: space.sm }}>
          <AppText variant="bodyStrong">Hakkında</AppText>
          <AppText variant="body">{meta.about}</AppText>
          {night && (
            <AppText variant="body" tone="secondary">
              Gece: {night}
            </AppText>
          )}
          {e.note && (
            <AppText variant="caption" tone="secondary">
              Not: {e.note}
            </AppText>
          )}
        </View>
      </Card>

      <Card variant="sacred">
        <View style={[styles.row, { gap: space.sm }]}>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">Hatırlat</AppText>
            <AppText variant="caption" tone="secondary">
              {TIMING_LABEL[reminders.timing]} · {GROUP_LABEL[group]} {reminders[group] ? 'açık' : 'kapalı'}
            </AppText>
          </View>
          <Switch
            testID="detail-remind"
            value={on}
            disabled={c.state === 'past'}
            onValueChange={(v) => {
              toggleEventReminder(e);
              if (v) void requestIfNeeded();
            }}
            trackColor={{ true: colors.accent, false: colors.surfaceSunk }}
            accessibilityLabel={`${nameOf(e)} hatırlatması`}
          />
        </View>
      </Card>

      <Button
        label="Paylaş"
        variant="secondary"
        icon="share"
        onPress={async () => {
          const r = await shareText(`${nameOf(e)} — ${formatEventDate(e)} (${eventHijri(e)}). Kaynak: Diyanet İşleri Başkanlığı.`);
          if (!r.ok) reportError(r.error);
        }}
      />

      <Card>
        <View style={{ gap: space.xs }}>
          <AppText variant="overline" tone="secondary">
            Kaynak
          </AppText>
          <AppText variant="caption">
            {e.check === 'official'
              ? `Diyanet İşleri Başkanlığı ${e.year} Dini Günler Listesi.`
              : `Diyanet'in ${e.year} listesindeki resmî ay başından gün sayılarak bulundu (listede ayrı satır yok).`}
          </AppText>
          <Pressable onPress={() => Linking.openURL(e.sourceUrl)} accessibilityRole="link" hitSlop={6}>
            <AppText variant="captionStrong" tone="accent">
              Resmî listeyi aç
            </AppText>
          </Pressable>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center' },
  text: { textAlign: 'center' },
  badgeWrap: { flexDirection: 'row', justifyContent: 'center', alignSelf: 'stretch' },
  box: { minWidth: 72, alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingVertical: 6 },
});
