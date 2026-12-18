import { router } from 'expo-router';

import { dayjs } from '@/core/date';
import { AppText, Button, Card } from '@/design/components/Primitives';
import { EmptyState, ErrorState, LoadingCard } from '@/design/components/States';
import { NextPrayerCard } from '@/features/home/components/NextPrayerCard';

import { usePrayer } from './prayer.store';

/**
 * Vakit verisinin bütün durumları tek yerde: şehir yok, kaynak yok, yükleniyor,
 * hata, bugün eksik (bayat veri), hazır. Ana sayfa ve namaz ekranı bunu kullanır.
 */
export function PrayerGate({ children, onOpenDaily }: { children?: (args: ReturnType<typeof usePrayer>) => React.ReactNode; onOpenDaily?: () => void }) {
  const p = usePrayer();

  if (!p.place) {
    return (
      <EmptyState
        icon="location"
        title="Şehir seçilmedi"
        message="Diyanet namaz vakitlerini görmek için konumunuzu kullanın ya da şehrinizi listeden seçin."
        action={{ label: 'Şehir seç', onPress: () => router.push('/sehir-sec') }}
      />
    );
  }
  if (p.source === 'none' && !p.cache) {
    return (
      <ErrorState
        title="Vakit kaynağı bağlı değil"
        error={{ kind: 'unknown', message: 'Bu sürüm Diyanet verisine bağlanacak sunucu adresi olmadan derlenmiş. Tahmini vakit gösterilmez.' }}
        onRetry={p.refresh}
      />
    );
  }
  if (!p.cache) {
    if (p.status === 'error' && p.error) return <ErrorState title="Namaz vakitleri alınamadı" error={p.error} onRetry={p.refresh} />;
    return <LoadingCard height={300} label="Namaz vakitleri" variant="hero" />;
  }
  if (p.today?.kind === 'missing') {
    return (
      <Card variant="sacred">
        <AppText variant="bodyStrong" tone="sacred">
          Bugünün vakitleri henüz alınamadı
        </AppText>
        <AppText variant="caption" tone="secondary" style={{ marginTop: 4 }}>
          Kayıtlı vakitler {p.today.lastDate ? dayjs(p.today.lastDate).format('D MMMM') : '—'} tarihine kadar. Eski günün vakitleri bugünmüş
          gibi gösterilmez. Son güncelleme: {dayjs(p.cache.savedAt).format('D MMMM HH:mm')}.
        </AppText>
        {p.error && (
          <AppText variant="caption" tone="sacred" style={{ marginTop: 4 }}>
            {p.error.message}
          </AppText>
        )}
        <Button label={p.refreshing ? 'Güncelleniyor…' : 'Şimdi güncelle'} variant="secondary" icon="reset" onPress={p.refresh} disabled={p.refreshing} />
      </Card>
    );
  }
  if (!p.today) return null;
  if (children) return <>{children(p)}</>;
  return (
    <NextPrayerCard
      today={p.today.today}
      tomorrow={p.today.tomorrow}
      cityName={p.place.cityName}
      isSample={p.cache.source === 'sample'}
      onOpenDaily={onOpenDaily}
    />
  );
}
