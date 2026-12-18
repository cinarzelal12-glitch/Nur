import { useEffect } from 'react';
import { View } from 'react-native';

import { dayjs } from '@/core/date';
import { AppText, Button, Card } from '@/design/components/Primitives';
import { EmptyState, LoadingCard } from '@/design/components/States';
import { useTheme } from '@/design/theme';

import { useAyah } from './ayah.store';
import { AyahCard } from './components/AyahCard';

/** Bir günün ayeti: kart + açık durum bildirimleri (yükleniyor, çevrimdışı, eksik veri). */
export function DailyAyahSection({ date, today, size = 'card', onOpen }: { date: string; today: string; size?: 'card' | 'page'; onOpen?: () => void }) {
  const { space } = useTheme();
  const { hydrated, forDate, isFavorite, toggleFavorite, loading, error, refresh, ensure, mode } = useAyah();
  const day = hydrated ? forDate(date) : null;
  const needs = day && day.status !== 'complete' ? day.ref : null;
  // Geçmiş bir gün önbellekte yoksa o günün ayetini iste (çevrimdışıysa kayıtlı metin kalır).
  useEffect(() => {
    if (needs) ensure(needs);
  }, [needs, ensure]);
  if (!day) return <LoadingCard height={480} label="Günün ayeti" />;
  const overline = date === today ? `Günün Ayeti · ${dayjs(date).format('D MMMM')}` : dayjs(date).format('D MMMM YYYY, dddd');

  if (!day.record) {
    if (loading) return <LoadingCard height={480} label="Günün ayeti" />;
    return (
      <EmptyState
        icon="ayet"
        title="Bu günün ayeti bu cihazda yok"
        message={`${day.ref} için doğrulanmış metin kayıtlı değil. ${error ? error.message : 'İnternete bağlanınca yüklenir.'} Ayet metni uygulamada üretilmez.`}
        action={mode === 'server' ? { label: 'Yeniden dene', onPress: refresh } : undefined}
      />
    );
  }

  return (
    <View style={{ gap: space.sm }}>
      {error && day.status !== 'complete' && (
        <Card variant="sacred">
          <AppText variant="caption" testID="ayah-error">
            {error.message}
          </AppText>
          <View style={{ marginTop: space.xs, alignSelf: 'flex-start' }}>
            <Button label="Yeniden dene" variant="secondary" onPress={refresh} />
          </View>
        </Card>
      )}
      <AyahCard
        record={day.record}
        overline={overline}
        saved={isFavorite(day.record.ref)}
        onToggleSave={() => toggleFavorite(day.record!)}
        onOpen={onOpen}
        size={size}
        mode={mode}
      />
    </View>
  );
}
