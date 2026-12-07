// Budget Tracker - Bottom Tab Navigation

import { Tabs } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { useAppTheme } from '@/hooks/useAppTheme';

export default function TabLayout() {
  const {
    colors,
    typography,
  } = useAppTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,

        tabBarActiveTintColor: colors.primary,

        tabBarInactiveTintColor: colors.textMuted,

        tabBarShowLabel: true,

        tabBarHideOnKeyboard: true,

        tabBarLabelPosition: 'below-icon',

        tabBarStyle: {
          backgroundColor: colors.surface,

          borderTopColor: colors.border,

          borderTopWidth: 1,

          elevation: 0,
        },

        tabBarLabelStyle: {
          fontSize: 10,

          fontWeight:
            typography.fontWeight.semibold,
        },

        tabBarItemStyle: {
          paddingVertical: 4,
        },
      }}
    >
      {/* Home Tab */}

      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',

          tabBarAccessibilityLabel: 'Home dashboard',

          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name={
                focused
                  ? 'home'
                  : 'home-outline'
              }
              size={size}
              color={
                focused
                  ? colors.primary
                  : colors.textMuted
              }
            />
          ),
        }}
      />

      {/* Transactions Tab */}

      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Transactions',

          tabBarAccessibilityLabel: 'Transactions',

          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name={
                focused
                  ? 'receipt'
                  : 'receipt-outline'
              }
              size={size}
              color={
                focused
                  ? colors.primary
                  : colors.textMuted
              }
            />
          ),
        }}
      />

      {/* Budgets Tab */}

      <Tabs.Screen
        name="budgets"
        options={{
          title: 'Budgets',

          tabBarAccessibilityLabel: 'Budgets',

          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name={
                focused
                  ? 'wallet'
                  : 'wallet-outline'
              }
              size={size}
              color={
                focused
                  ? colors.primary
                  : colors.textMuted
              }
            />
          ),
        }}
      />

      {/* Statistics Tab */}

      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',

          tabBarAccessibilityLabel: 'Financial statistics',

          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name={
                focused
                  ? 'bar-chart'
                  : 'bar-chart-outline'
              }
              size={size}
              color={
                focused
                  ? colors.primary
                  : colors.textMuted
              }
            />
          ),
        }}
      />

      {/* More Tab */}

      <Tabs.Screen
        name="more"
        options={{
          title: 'More',

          tabBarAccessibilityLabel: 'More features and settings',

          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name={
                focused
                  ? 'grid'
                  : 'grid-outline'
              }
              size={size}
              color={
                focused
                  ? colors.primary
                  : colors.textMuted
              }
            />
          ),
        }}
      />
    </Tabs>
  );
}