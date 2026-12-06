// Budget Tracker - Application Theme Management

import { useColorScheme } from 'react-native';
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
  setMode: (mode: ThemeMode) => void;
}

// Global theme store

export const useThemeStore = create<ThemeState>((set) => ({
  mode: 'system',

  setMode: (mode) => {
    set({ mode });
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