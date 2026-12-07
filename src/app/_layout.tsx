// Budget Tracker - Root Application Layout

import { useEffect } from 'react';

import {
  ActivityIndicator,
  View,
} from 'react-native';

import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
} from 'expo-router';

import { StatusBar } from 'expo-status-bar';

import { Ionicons } from '@expo/vector-icons';

import { useFonts } from 'expo-font';

import { useAppTheme } from '@/hooks/useAppTheme';

export default function RootLayout() {
  const {
    colors,
    isDark,
  } = useAppTheme();

  // Load the Ionicons font before rendering
  // the application's navigation and screens.

  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
  });

  // Report font-loading results.

  useEffect(() => {
    if (fontError) {
      console.error(
        '[Budget Tracker] Icon font loading failed:',
        fontError
      );
    } else if (fontsLoaded) {
      console.log(
        '[Budget Tracker] Ionicons font loaded successfully.'
      );
    }
  }, [fontsLoaded, fontError]);

  // Display a loading indicator while
  // the icon font is being loaded.

  if (!fontsLoaded && !fontError) {
    return (
      <View
        style={{
          flex: 1,

          alignItems: 'center',

          justifyContent: 'center',

          backgroundColor: colors.background,
        }}
      >
        <StatusBar
          style={isDark ? 'light' : 'dark'}
        />

        <ActivityIndicator
          size="large"
          color={colors.primary}
          accessibilityLabel="Loading application"
        />
      </View>
    );
  }

  // Configure the navigation theme.

  const baseNavigationTheme = isDark
    ? DarkTheme
    : DefaultTheme;

  const navigationTheme = {
    ...baseNavigationTheme,

    dark: isDark,

    colors: {
      ...baseNavigationTheme.colors,

      primary: colors.primary,

      background: colors.background,

      card: colors.surface,

      text: colors.text,

      border: colors.border,

      notification: colors.error,
    },
  };

  // Render the application.

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar
        style={isDark ? 'light' : 'dark'}
      />

      <Stack
        screenOptions={{
          headerShown: false,

          contentStyle: {
            backgroundColor: colors.background,
          },

          headerStyle: {
            backgroundColor: colors.surface,
          },

          headerTintColor: colors.text,

          headerShadowVisible: false,

          animation: 'slide_from_right',
        }}
      />
    </ThemeProvider>
  );
}