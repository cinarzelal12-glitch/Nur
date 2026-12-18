import { render } from '@testing-library/react-native';
import { AppState, Text } from 'react-native';

import { usePrayer, PrayerProvider } from '@/features/prayer-times/prayer.store';
import { SettingsProvider, useSettings } from '@/features/settings/settings.store';

/** Uygulamanın öne gelişini taklit etmek için AppState dinleyicileri toplanır. */
export function captureAppState() {
  const listeners: ((s: string) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_t: string, fn: (s: string) => void) => {
    listeners.push(fn);
    return { remove: () => listeners.splice(listeners.indexOf(fn), 1) };
  }) as never);
  return { foreground: () => listeners.slice().forEach((l) => l('active')) };
}

export const probe: { current: ReturnType<typeof usePrayer> | null; settings: ReturnType<typeof useSettings> | null } = {
  current: null,
  settings: null,
};

function Probe() {
  probe.current = usePrayer();
  probe.settings = useSettings();
  const p = probe.current;
  return (
    <Text testID="probe">
      {[p.status, p.refreshing ? 'refreshing' : 'idle', p.error ? `error:${p.error.kind}` : 'noerror', p.today?.kind ?? 'none', p.cache?.place.cityName ?? '-', p.settled ? 'settled' : 'unsettled'].join('|')}
    </Text>
  );
}

export function renderPrayer() {
  return render(
    <SettingsProvider>
      <PrayerProvider>
        <Probe />
      </PrayerProvider>
    </SettingsProvider>,
  );
}
