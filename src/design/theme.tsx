import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { colors, radius, space, stroke, type ColorScheme, type SemanticColors } from './tokens';
import { type } from './typography';

export type SchemePreference = ColorScheme | 'system';

export type Theme = {
  scheme: ColorScheme;
  preference: SchemePreference;
  setPreference: (p: SchemePreference) => void;
  colors: SemanticColors;
  space: typeof space;
  radius: typeof radius;
  stroke: typeof stroke;
  type: typeof type;
};

const ThemeContext = createContext<Theme | null>(null);

type Props = {
  children: ReactNode;
  /** Başlangıç tercihi; `preference` verilirse tema dışarıdan (ayarlar deposu) yönetilir. */
  initialPreference?: SchemePreference;
  preference?: SchemePreference;
  onPreferenceChange?: (p: SchemePreference) => void;
};

export function ThemeProvider({ children, initialPreference = 'system', preference: controlled, onPreferenceChange }: Props) {
  const system = useColorScheme();
  const [internal, setInternal] = useState<SchemePreference>(initialPreference);
  const preference = controlled ?? internal;
  const setPreference = onPreferenceChange ?? setInternal;
  const scheme: ColorScheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  const value = useMemo<Theme>(
    () => ({ scheme, preference, setPreference, colors: colors[scheme], space, radius, stroke, type }),
    [scheme, preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    // Sessizce varsayılana düşmek yerine açık hata: sağlayıcı unutulmuşsa hemen görülsün.
    throw new Error('useTheme, ThemeProvider içinde kullanılmalıdır.');
  }
  return theme;
}
