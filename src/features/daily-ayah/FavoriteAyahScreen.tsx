import { useLocalSearchParams } from 'expo-router';

import { dayjs } from '@/core/date';
import { Screen, StackHeader } from '@/design/components/Primitives';
import { EmptyState } from '@/design/components/States';
import { goBack } from '@/features/settings/SettingsScreen';

import { useAyah } from './ayah.store';
import { AyahCard } from './components/AyahCard';

/** Kayıtlı (favori) ayet: tamamen cihazdaki kayıttan açılır, internet gerekmez. */
export function FavoriteAyahScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const { favorites, toggleFavorite, isFavorite, mode } = useAyah();
  const fav = favorites.find((f) => f.ref === ref);
  return (
    <Screen>
      <StackHeader overline="Favori ayet" title={ref ?? ''} onBack={goBack} />
      {fav ? (
        <AyahCard
          record={fav.record}
          overline={`Kaydedildi · ${dayjs(fav.savedAt).format('D MMMM YYYY')}`}
          saved={isFavorite(fav.ref)}
          onToggleSave={() => toggleFavorite(fav.record)}
          size="page"
          mode={mode}
        />
      ) : (
        <EmptyState icon="bookmark" title="Bu ayet favorilerde değil" message="Favorilerden çıkarılmış olabilir." action={{ label: 'Geri', onPress: goBack }} />
      )}
    </Screen>
  );
}
