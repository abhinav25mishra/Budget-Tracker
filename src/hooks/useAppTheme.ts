import { loadThemePreference, saveThemePreference } from '@/services/themePreferenceService';
// Budget Tracker - Application Theme Management

import { Alert, useColorScheme } from 'react-native';
import { create } from 'zustand';

import {
    darkTheme,
    lightTheme,
    type AppTheme,
    type ThemeMode,
} from '@/theme';

// Theme state definition

interface ThemeState {
  mode: ThemeMode;
  loaded: boolean;
  loadMode: () => Promise<void>;
  setMode: (mode: ThemeMode) => void;
}

let writes = Promise.resolve();

export const useThemeStore = create<ThemeState>((set) => ({
  mode: 'system',
  loaded: false,

  loadMode: async () => {
    try {
      set({ mode: await loadThemePreference() });
    } catch (error) {
      if (__DEV__) console.warn('Theme loading failed:', error);
    } finally {
      set({ loaded: true });
    }
  },

  setMode: (mode) => {
    writes = writes.then(async () => {
      await saveThemePreference(mode);
      set({ mode });
    }).catch(() => {
      Alert.alert('Unable to save theme', 'Please try again.');
    });
  },
}));

// Application theme hook

export function useAppTheme() {
  const systemColorScheme = useColorScheme();

  const mode = useThemeStore((state) => state.mode);

  const setMode = useThemeStore((state) => state.setMode);

  const resolvedMode: 'light' | 'dark' =
    mode === 'system'
      ? systemColorScheme === 'dark'
        ? 'dark'
        : 'light'
      : mode;

  const isDark = resolvedMode === 'dark';

  const theme: AppTheme = isDark
    ? darkTheme
    : lightTheme;

  return {
    theme,
    colors: theme.colors,
    spacing: theme.spacing,
    borderRadius: theme.borderRadius,
    typography: theme.typography,
    shadows: theme.shadows,
    chartColors: theme.chartColors,
    layout: theme.layout,

    mode,
    resolvedMode,
    isDark,
    setMode,
  };
}