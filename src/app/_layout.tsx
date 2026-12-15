import { useEffect } from 'react';
import { syncRechargeNotifications } from '@/services/rechargeNotifications';

import {
  ActivityIndicator,
  Button,
  Text,
  View,
  StyleSheet,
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

import { useAppTheme, useThemeStore } from '@/hooks/useAppTheme';

import { useFinanceStore } from '@/store/useFinanceStore';

export default function RootLayout() {
  const { colors, isDark } = useAppTheme();

  const themeLoaded = useThemeStore(state => state.loaded);
  const loadMode = useThemeStore(state => state.loadMode);


  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
  });

  const status = useFinanceStore(
    state => state.status
  );

  const error = useFinanceStore(
    state => state.error
  );

  const initialize = useFinanceStore(
    state => state.initialize
  );

  useEffect(() => {
    void initialize();
  }, [initialize]);




  useEffect(() => {
    if (status === 'ready') void loadMode();
  }, [status, loadMode]);


  useEffect(() => {
    if (status !== 'ready') return;

    void syncRechargeNotifications().catch(error => {
      if (__DEV__) {
        console.warn('[Recharge reminders]', error);
      }
    });
  }, [status]);


  useEffect(() => {
    if (fontError && __DEV__) {
      console.error(
        '[Budget Tracker] Icon loading failed:',
        fontError
      );
    }
  }, [fontError]);

  const baseTheme = isDark
    ? DarkTheme
    : DefaultTheme;

  const navigationTheme = {
    ...baseTheme,

    dark: isDark,

    colors: {
      ...baseTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.error,
    },
  };

  if (status === 'error') {
    return (
      <View
        style={[
          styles.screen,
          { backgroundColor: colors.background },
        ]}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />

        <Text
          style={[
            styles.title,
            { color: colors.error },
          ]}
        >
          Unable to start Budget Tracker
        </Text>

        <Text
          style={[
            styles.message,
            { color: colors.textMuted },
          ]}
        >
          {__DEV__ && error
            ? error
            : 'Your data could not be loaded. Please try again.'}
        </Text>

        <Button
          title="Try Again"
          color={colors.primary}
          onPress={() => {
            void initialize();
          }}
        />
      </View>
    );
  }

  if (
    status !== 'ready' || !themeLoaded ||
    (!fontsLoaded && !fontError)
  ) {
    return (
      <View
        style={[
          styles.screen,
          { backgroundColor: colors.background },
        ]}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />

        <ActivityIndicator
          size="large"
          color={colors.primary}
        />

        <Text
          style={[
            styles.title,
            { color: colors.text },
          ]}
        >
          Budget Tracker
        </Text>

        <Text
          style={[
            styles.message,
            { color: colors.textMuted },
          ]}
        >
          Preparing your financial data...
        </Text>
      </View>
    );
  }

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

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 20,
  },

  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  message: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },
});
