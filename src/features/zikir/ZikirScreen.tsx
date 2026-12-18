import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { reportError } from '@/core/errors';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { AppText, Button, Card, IconButton, Screen, ScreenHeader, SectionHeader, useLayout } from '@/design/components/Primitives';
import { ErrorState } from '@/design/components/States';
import { Icon } from '@/design/icons/Icon';
import { useTheme } from '@/design/theme';

import { AddZikirSheet, TargetPicker } from './components/ZikirForms';
import { TesbihCounter } from './components/TesbihCounter';
import { allZikirs, countOf, historyList, laps, targetOf } from './zikir.logic';
import { useZikir } from './zikir.store';

/** Titreşim: web'de yok; cihaz desteklemezse kayda geçer, sayım durmaz. */
function haptic(kind: 'tap' | 'goal') {
  if (Platform.OS === 'web') return;
  const p =
    kind === 'goal'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  p.catch((e: unknown) => reportError({ kind: 'unknown', message: 'Titreşim çalışmadı', cause: e }));
}

type Confirm = { kind: 'reset' } | { kind: 'delete' } | null;

export function ZikirScreen() {
  const { space, colors } = useTheme();
  const { state, dispatch, active, activeCount, activeTarget, todayTotal, canUndo, storageError } = useZikir();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [adding, setAdding] = useState(false);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const { width, isTablet } = useLayout();
  const size = Math.min(isTablet ? 440 : width - 72, 420);

  // Her dokunuş reducer'a ayrı bir eylem olarak gider; ekran yeniden çizilmeden gelen
  // art arda dokunuşlar da tek tek sayılır (kapanıştaki eski değere bakılmaz).
  const onTap = () => {
    dispatch({ type: 'increment' });
    if (state.haptics) haptic('tap');
  };

  // Hedef kontrolü sayının kendisinden yapılır: hızlı dokunuşlarda hedef atlanmaz.
  const prev = useRef({ id: active.id, count: activeCount });
  useEffect(() => {
    const p = prev.current;
    prev.current = { id: active.id, count: activeCount };
    if (p.id !== active.id || activeCount <= p.count) return;
    const crossed = Math.floor(activeCount / activeTarget) > Math.floor(p.count / activeTarget);
    if (crossed) {
      setCelebrateKey((k) => k + 1);
      if (state.haptics) haptic('goal');
    }
  }, [active.id, activeCount, activeTarget, state.haptics]);

  // Bugün silinen özel zikirlerin sayıları da günlük toplamda kalır.
  const today = historyList(state)[0];

  return (
    <Screen>
      <ScreenHeader
        overline={`Bugün toplam ${todayTotal}`}
        title="Zikirmatik"
        right={<IconButton icon="history" label="Zikir geçmişi" onPress={() => router.push('/zikir-gecmisi')} />}
      />

      {storageError && (
        <ErrorState
          title="Zikir kaydında sorun var"
          error={storageError}
          onRetry={() => dispatch({ type: 'setHaptics', enabled: state.haptics })}
        />
      )}

      {/* Zikir seçimi */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs }}>
        {allZikirs(state).map((z) => {
          const selected = z.id === state.activeId;
          return (
            <Pressable
              key={z.id}
              testID={`zikir-chip-${z.id}`}
              onPress={() => dispatch({ type: 'select', id: z.id })}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${z.name}, bugün ${countOf(state, z.id)}`}
              style={[
                styles.chip,
                { borderColor: selected ? colors.accent : colors.border, backgroundColor: selected ? colors.accent : colors.surface },
              ]}
            >
              <AppText variant="captionStrong" style={{ color: selected ? colors.onAccent : colors.textPrimary }}>
                {z.name} · {countOf(state, z.id)}
              </AppText>
            </Pressable>
          );
        })}
        <Pressable
          testID="zikir-add"
          onPress={() => setAdding(true)}
          accessibilityRole="button"
          accessibilityLabel="Yeni zikir ekle"
          style={[styles.chip, styles.row, { borderColor: colors.gold, borderStyle: 'dashed', gap: 4 }]}
        >
          <Icon name="plus" size={16} color={colors.accent} />
          <AppText variant="captionStrong" tone="accent">
            Yeni zikir
          </AppText>
        </Pressable>
      </ScrollView>

      {/* Tesbih */}
      <View style={isTablet ? [styles.columns, { gap: space.lg }] : { gap: space.lg }}>
        <View style={isTablet ? styles.flex : undefined}>
          <TesbihCard
            arabic={active.arabic}
            name={active.name}
            meaning={active.meaning}
            size={size}
            count={activeCount}
            target={activeTarget}
            celebrateKey={celebrateKey}
            canUndo={canUndo}
            onTap={onTap}
            onUndo={() => dispatch({ type: 'undo' })}
            onReset={() => setConfirm({ kind: 'reset' })}
          />
        </View>

        <View style={[isTablet && styles.flex, { gap: space.lg }]}>
          <SectionHeader label="Hedef" />
          <TargetPicker value={activeTarget} onChange={(n) => dispatch({ type: 'setTarget', id: active.id, target: n })} />

          <SectionHeader label="Ayarlar" />
          <Card>
            <View style={[styles.row, { gap: space.sm }]}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">Titreşim</AppText>
                <AppText variant="caption" tone="secondary">
                  Her dokunuşta hafif, hedefte belirgin titreşim
                </AppText>
              </View>
              <Switch
                testID="haptics-switch"
                accessibilityLabel="Titreşim"
                value={state.haptics}
                onValueChange={(v) => dispatch({ type: 'setHaptics', enabled: v })}
                trackColor={{ true: colors.accent, false: colors.border }}
                thumbColor={Platform.OS === 'android' ? colors.surface : undefined}
              />
            </View>
            {!active.builtIn && (
              <View style={[styles.row, styles.divider, { borderTopColor: colors.divider, marginTop: space.sm, paddingTop: space.sm }]}>
                <AppText variant="body" style={styles.flex}>
                  {active.name}
                </AppText>
                <Button label="Zikri sil" variant="danger" icon="trash" onPress={() => setConfirm({ kind: 'delete' })} testID="zikir-delete" />
              </View>
            )}
          </Card>

          <SectionHeader label="Bugün" action="Tüm geçmiş" onAction={() => router.push('/zikir-gecmisi')} />
          <Card>
            {today.total === 0 ? (
              <AppText variant="body" tone="secondary">
                Bugün henüz zikir yok. Saymak için tesbihe dokunun.
              </AppText>
            ) : (
              <View style={{ gap: space.sm }}>
                <View style={[styles.row, styles.between]}>
                  <AppText variant="bodyStrong">Günlük toplam</AppText>
                  <AppText variant="cardTitle" tone="accent" testID="today-total">
                    {today.total}
                  </AppText>
                </View>
                {today.items.map((it, i) => {
                  const t = targetOf(state, it.id);
                  const { completed } = laps(it.count, t);
                  return (
                    <View key={`${it.id}-${i}`} style={{ gap: 4 }}>
                      <View style={[styles.row, styles.between]}>
                        <AppText variant="body">{it.name}</AppText>
                        <AppText variant="time">
                          {it.count}
                          {completed > 0 ? `  ·  ${completed}×${t}` : ''}
                        </AppText>
                      </View>
                      <View style={[styles.bar, { backgroundColor: colors.surfaceSunk }]}>
                        <View
                          style={[styles.barFill, { backgroundColor: colors.gold, width: `${Math.min((it.count / t) * 100, 100)}%` }]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </Card>
        </View>
      </View>

      <ConfirmDialog
        visible={confirm?.kind === 'reset'}
        title="Sayaç sıfırlansın mı?"
        message={`${active.name} için bugünkü ${activeCount} sayım sıfırlanacak. Hemen ardından "Geri al" ile geri getirebilirsiniz.`}
        confirmLabel="Sıfırla"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          dispatch({ type: 'reset' });
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        visible={confirm?.kind === 'delete'}
        title="Zikir silinsin mi?"
        message={`"${active.name}" listeden kaldırılacak. Geçmişteki kayıtları korunur. Bu işlem geri alınamaz.`}
        confirmLabel="Sil"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          dispatch({ type: 'deleteZikir', id: active.id });
          setConfirm(null);
        }}
      />
      <AddZikirSheet
        visible={adding}
        state={state}
        onClose={() => setAdding(false)}
        onAdd={(input) => {
          dispatch({ type: 'addZikir', id: `ozel-${Date.now().toString(36)}`, input });
          setAdding(false);
        }}
      />
    </Screen>
  );
}

function TesbihCard(props: {
  arabic?: string;
  name: string;
  meaning?: string;
  size: number;
  count: number;
  target: number;
  celebrateKey: number;
  canUndo: boolean;
  onTap: () => void;
  onUndo: () => void;
  onReset: () => void;
}) {
  const { space } = useTheme();
  return (
    <Card variant="hero">
      <View style={{ alignItems: 'center', gap: 2 }}>
        {props.arabic && (
          <AppText variant="arabicLabel" tone="onHero" style={{ fontSize: 30, lineHeight: 56, textAlign: 'center' }} accessibilityLanguage="ar">
            {props.arabic}
          </AppText>
        )}
        <AppText variant="cardTitle" tone="onHero" style={styles.center}>
          {props.name}
        </AppText>
        {props.meaning && (
          <AppText variant="caption" tone="onHeroMuted" style={styles.center}>
            {props.meaning}
          </AppText>
        )}
      </View>

      <View style={{ marginTop: space.md }}>
        <TesbihCounter
          size={props.size}
          count={props.count}
          target={props.target}
          celebrateKey={props.celebrateKey}
          onPress={props.onTap}
        />
      </View>

      <View style={[styles.actionsRow, { gap: space.sm, marginTop: space.sm }]}>
        <Button label="Geri al" variant="onHero" icon="undo" onPress={props.onUndo} disabled={!props.canUndo} testID="zikir-undo" />
        <Button label="Sıfırla" variant="onHero" icon="reset" onPress={props.onReset} disabled={props.count === 0} testID="zikir-reset" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { justifyContent: 'space-between' },
  center: { textAlign: 'center' },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, justifyContent: 'center' },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
  actionsRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
});
