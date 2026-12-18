import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { AppError, Result } from '@/core/errors';
import { AppText, Badge, Button, Card, Screen, SectionHeader, StackHeader, TextField } from '@/design/components/Primitives';
import { EmptyState, ErrorState, LoadingCard } from '@/design/components/States';
import { Icon } from '@/design/icons/Icon';
import { useTheme } from '@/design/theme';
import { goBack } from '@/features/settings/SettingsScreen';
import { useSettings } from '@/features/settings/settings.store';

import { activeSource, fetchCities, fetchCountries, fetchStates, type PlaceItem } from './api';
import { detectPlace, title } from './location';
import { findByName, normalizeName, type Place } from './model';

type Step =
  | { kind: 'countries' }
  | { kind: 'states'; country: PlaceItem }
  | { kind: 'cities'; country: PlaceItem; state: PlaceItem };

type Load = { status: 'loading' } | { status: 'error'; error: AppError } | { status: 'ok'; items: PlaceItem[] };

/** Şehir seçimi: konumdan öneri ya da ülke → il → ilçe listesi (Diyanet kimlikleriyle). */
export function CityPickerScreen() {
  const { space, colors } = useTheme();
  const { settings, update } = useSettings();
  const [step, setStep] = useState<Step | null>(null);
  const [list, setList] = useState<Load>({ status: 'loading' });
  const [query, setQuery] = useState('');
  const [nonce, setNonce] = useState(0);
  const [locating, setLocating] = useState(false);
  const [suggestion, setSuggestion] = useState<(Place & { exact: boolean }) | null>(null);
  const [locError, setLocError] = useState<string | null>(null);

  // İlk adım: Türkiye'yi bulup illeri göster (ülke listesi "Başka ülke" ile açılır).
  useEffect(() => {
    let alive = true;
    const run = async () => {
      setList({ status: 'loading' });
      setQuery('');
      let res: Result<PlaceItem[]>;
      let current = step;
      if (!current) {
        const cs = await fetchCountries();
        if (!alive) return;
        if (!cs.ok) return setList({ status: 'error', error: cs.error });
        const tr = findByName(cs.value, 'Türkiye', 'Turkiye', 'TÜRKİYE (örnek)');
        current = tr ? { kind: 'states', country: tr } : { kind: 'countries' };
        setStep(current);
        if (!tr) return setList({ status: 'ok', items: cs.value });
      }
      if (current.kind === 'countries') res = await fetchCountries();
      else if (current.kind === 'states') res = await fetchStates(current.country.id);
      else res = await fetchCities(current.state.id);
      if (!alive) return;
      setList(res.ok ? { status: 'ok', items: res.value } : { status: 'error', error: res.error });
    };
    run();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step?.kind, step && 'state' in step ? step.state.id : null, step && 'country' in step ? step.country.id : null, nonce]);

  const filtered = useMemo(() => {
    if (list.status !== 'ok') return [];
    const q = normalizeName(query);
    return q ? list.items.filter((i) => normalizeName(i.name).includes(q)) : list.items;
  }, [list, query]);

  const choose = (p: Place) => {
    update({ place: p });
    if (router.canGoBack()) router.back();
    else router.replace('/namaz');
  };

  const onPick = (item: PlaceItem) => {
    if (!step || step.kind === 'countries') return setStep({ kind: 'states', country: item });
    if (step.kind === 'states') return setStep({ kind: 'cities', country: step.country, state: item });
    choose({ cityId: item.id, cityName: title(item.name), stateName: title(step.state.name), countryName: title(step.country.name) });
  };

  const onLocate = async () => {
    setLocating(true);
    setLocError(null);
    setSuggestion(null);
    const r = await detectPlace();
    setLocating(false);
    if (r.ok) setSuggestion(r.value);
    else setLocError(r.error.message);
  };

  const heading =
    !step || step.kind === 'states' ? 'İl seçin' : step.kind === 'cities' ? `${title(step.state.name)} · ilçe seçin` : 'Ülke seçin';

  return (
    <Screen>
      <StackHeader overline="Namaz vakitleri" title="Şehir Seç" onBack={goBack} />

      {settings.place && (
        <AppText variant="caption" tone="secondary">
          Şu an: {settings.place.cityName}, {settings.place.stateName}
        </AppText>
      )}

      <Card variant="ornate">
        <View style={{ gap: space.sm }}>
          <View style={[styles.row, { gap: space.sm }]}>
            <Icon name="location" size={24} color={colors.accent} />
            <AppText variant="cardTitle" style={styles.flex}>
              Konumumu kullan
            </AppText>
          </View>
          <AppText variant="caption" tone="secondary">
            Konum yalnızca şehrinizi Diyanet listesinde bulmak için bir kez okunur; saklanmaz. Vakitler her zaman Diyanet'in ilçe
            vakitleridir, koordinattan hesaplanmaz.
          </AppText>
          {!suggestion && (
            <Button label={locating ? 'Konum alınıyor…' : 'Konumumu bul'} icon="location" onPress={onLocate} disabled={locating} testID="locate" />
          )}
          {locError && (
            <AppText variant="caption" tone="sacred" accessibilityLiveRegion="polite">
              {locError}
            </AppText>
          )}
          {suggestion && (
            <View style={{ gap: space.xs }}>
              <AppText variant="body">
                Önerilen: <AppText variant="bodyStrong">{suggestion.cityName}</AppText>, {suggestion.stateName}
              </AppText>
              {!suggestion.exact && (
                <AppText variant="caption" tone="secondary">
                  İlçeniz eşleşmedi; il merkezi öneriliyor. Doğru değilse listeden ilçenizi seçin.
                </AppText>
              )}
              <View style={[styles.row, { gap: space.sm, flexWrap: 'wrap' }]}>
                <Button label="Bu şehri kullan" icon="check" onPress={() => choose(suggestion)} testID="use-suggestion" />
                <Button label="Vazgeç" variant="secondary" onPress={() => setSuggestion(null)} />
              </View>
            </View>
          )}
        </View>
      </Card>

      <SectionHeader
        label={heading}
        action={step?.kind === 'cities' ? 'İllere dön' : step?.kind === 'states' ? 'Başka ülke' : undefined}
        onAction={() => {
          if (step?.kind === 'cities') setStep({ kind: 'states', country: step.country });
          else setStep({ kind: 'countries' });
        }}
      />
      {activeSource() === 'sample' && <Badge label="Örnek şehir listesi" tone="info" />}

      <TextField label="Ara" value={query} onChangeText={setQuery} placeholder="Örn. Kadıköy" testID="place-search" />

      {list.status === 'loading' && <LoadingCard height={200} label="Şehir listesi" />}
      {list.status === 'error' && <ErrorState title="Şehir listesi alınamadı" error={list.error} onRetry={() => setNonce((n) => n + 1)} />}
      {list.status === 'ok' && filtered.length === 0 && (
        <EmptyState icon="location" title="Sonuç yok" message={query ? `"${query}" ile eşleşen yer bulunamadı.` : 'Liste boş.'} />
      )}
      {list.status === 'ok' && filtered.length > 0 && (
        <Card>
          {filtered.map((item, i) => {
            const selected = step?.kind === 'cities' && String(settings.place?.cityId) === String(item.id);
            return (
              <Pressable
                key={String(item.id)}
                testID={`place-${item.id}`}
                onPress={() => onPick(item)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.item,
                  { borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: colors.divider, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <AppText variant={selected ? 'bodyStrong' : 'body'} style={styles.flex}>
                  {title(item.name)}
                </AppText>
                <Icon name={selected ? 'check' : 'chevronRight'} size={20} color={selected ? colors.accent : colors.textSecondary} />
              </Pressable>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
});
