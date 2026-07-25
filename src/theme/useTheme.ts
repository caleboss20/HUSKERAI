import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { darkTheme, lightTheme, type AppTheme, type ThemeMode } from './colors';

export function useTheme(): {
  theme: AppTheme;
  themeMode: ThemeMode;
  isDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;
} {
  const { themeMode, setThemeMode } = useApp();
  const theme = useMemo(
    () => (themeMode === 'dark' ? darkTheme : lightTheme),
    [themeMode],
  );
  return {
    theme,
    themeMode,
    isDark: themeMode === 'dark',
    setThemeMode,
  };
}
