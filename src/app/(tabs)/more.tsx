// Budget Tracker - More Screen

import type { ComponentProps } from 'react';

import {
    Pressable,
    View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { Href } from 'expo-router';

import AppCard from '@/components/ui/AppCard';
import AppText from '@/components/ui/AppText';
import ScreenContainer from '@/components/ui/ScreenContainer';

import { useAppTheme } from '@/hooks/useAppTheme';

import type { ThemeMode } from '@/theme';

type IconName =
  ComponentProps<typeof Ionicons>['name'];

type MenuItem = {
  title: string;
  description: string;
  icon: IconName;
  route?: '/accounts' | '/categories' | '/goals' | '/recharges';
};

type MenuSection = {
  title: string;
  items: MenuItem[];
};

// Financial Tools

const financialTools: MenuSection = {
  title: 'Financial tools',

  items: [
    {
      title: 'Categories',
      description: 'Manage income and expense categories',
      icon: 'pricetag-outline',
      route: '/categories',
    },
    {
      title: 'Savings goals',
      description: 'Save towards your future goals',
      icon: 'flag-outline',
      route: '/goals',
    },
    {
      title: 'Envelope jars',
      description: 'Organize money into spending jars',
      icon: 'layers-outline',
    },
    {
      title: 'Recharge Tracker',
      description: 'Track recharge validity and expiry dates',
      icon: 'phone-portrait-outline',
      route: '/recharges',
    },
    {
      title: 'Subscription radar',
      description: 'Track subscriptions and renewals',
      icon: 'radio-outline',
    },
  ],
};

// Smart Features

const smartFeatures: MenuSection = {
  title: 'Smart features',

  items: [
    {
      title: 'No-spend challenges',
      description: 'Build better spending habits',
      icon: 'flame-outline',
    },
    {
      title: 'Time cost calculator',
      description: 'Convert spending into working hours',
      icon: 'time-outline',
    },
    {
      title: 'What-if simulator',
      description: 'Explore future spending scenarios',
      icon: 'calculator-outline',
    },
    {
      title: 'Split bills',
      description: 'Divide shared expenses',
      icon: 'people-outline',
    },
    {
      title: 'Reminders',
      description: 'Remember bills and payments',
      icon: 'notifications-outline',
    },
  ],
};

// Security and Privacy

const securitySettings: MenuSection = {
  title: 'Security and privacy',

  items: [
    {
      title: 'Privacy settings',
      description: 'Manage your financial privacy',
      icon: 'shield-checkmark-outline',
    },
  ],
};

// Data Management

const dataManagement: MenuSection = {
  title: 'Data management',

  items: [
    {
      title: 'Export CSV',
      description: 'Export transaction spreadsheet data',
      icon: 'document-text-outline',
    },
    {
      title: 'Export PDF',
      description: 'Generate financial reports',
      icon: 'document-outline',
    },
    {
      title: 'Backup data',
      description: 'Create a local backup',
      icon: 'download-outline',
    },
    {
      title: 'Restore backup',
      description: 'Recover previously saved data',
      icon: 'cloud-upload-outline',
    },
  ],
};

// Theme Options

const themeOptions: {
  label: string;
  value: ThemeMode;
  icon: IconName;
}[] = [
  {
    label: 'Light',
    value: 'light',
    icon: 'sunny-outline',
  },
  {
    label: 'Dark',
    value: 'dark',
    icon: 'moon-outline',
  },
  {
    label: 'System',
    value: 'system',
    icon: 'phone-portrait-outline',
  },
];

// Reusable Menu Section

function SettingsSection({
  section,
}: {
  section: MenuSection;
}) {
  const {
    colors,
    spacing,
    borderRadius,
    layout,
  } = useAppTheme();

  const activeItems = section.items.filter(item => item.route);

  if (activeItems.length === 0) {
    return null;
  }

  return (
    <View style={{ gap: spacing.md }}>
      <AppText variant="title">
        {section.title}
      </AppText>

      <AppCard
        variant="outlined"
        padding="none"
        style={{
          overflow: 'hidden',
        }}
      >
        {activeItems.map((item, index) => (
          <View key={item.title}>
            {index > 0 && (
              <View
                style={{
                  height: 1,
                  backgroundColor: colors.divider,
                  marginHorizontal: spacing.lg,
                }}
              />
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !item.route }}
              disabled={!item.route}
              onPress={() => {
                if (item.route) router.push(item.route as Href);
              }}
              accessibilityLabel={
                `${item.title}. ${item.description}${item.route ? '' : '. Coming soon.'}`
              }
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                minHeight: layout.minimumTouchSize,
                padding: spacing.lg,
                gap: spacing.md,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: borderRadius.md,
                  backgroundColor:
                    colors.primaryLight,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons
                  name={item.icon}
                  size={23}
                  color={colors.primary}
                />
              </View>

              <View
                style={{
                  flex: 1,
                  gap: spacing.xs,
                }}
              >
                <AppText variant="label">
                  {item.title}
                </AppText>

                <AppText
                  variant="caption"
                  color="textSecondary"
                >
                  {item.description}
                </AppText>

                {!item.route && (
                  <AppText variant="caption" color="textMuted">
                    Coming soon
                  </AppText>
                )}
              </View>

              <Ionicons
                name="chevron-forward-outline"
                size={18}
                color={colors.textMuted}
              />
            </Pressable>
          </View>
        ))}
      </AppCard>
    </View>
  );
}

// Main More Screen

export default function MoreScreen() {
  const {
    colors,
    spacing,
    borderRadius,
    layout,
    mode,
    resolvedMode,
    setMode,
  } = useAppTheme();

  return (
    <ScreenContainer
      contentContainerStyle={{
        gap: spacing.xl,
      }}
    >
      {/* Screen Header */}

      <View style={{ gap: spacing.xs }}>
        <AppText variant="heading">
          More
        </AppText>

        <AppText color="textSecondary">
          Manage your finances and preferences
        </AppText>
      </View>

      {/* Application Identity */}

      <AppCard
        style={{
          backgroundColor: colors.primary,
          borderRadius: borderRadius.xl,
          gap: spacing.md,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.lg,
          }}
        >
          <Ionicons
            name="wallet-outline"
            size={44}
            color={colors.onPrimary}
          />

          <View
            style={{
              flex: 1,
              gap: spacing.xs,
            }}
          >
            <AppText
              variant="heading"
              color="onPrimary"
            >
              Budget Tracker
            </AppText>

            <AppText
              variant="caption"
              color="onPrimary"
            >
              Your money. Your control.
            </AppText>

            <AppText
              variant="caption"
              color="onPrimary"
            >
              Offline-first personal finance
            </AppText>
          </View>
        </View>
      </AppCard>

      {/* Financial Tools */}

      <SettingsSection section={financialTools} />

      {/* Smart Features */}

      <SettingsSection section={smartFeatures} />

      {/* Appearance Settings */}

      <View style={{ gap: spacing.md }}>
        <AppText variant="title">
          Appearance
        </AppText>

        <AppCard
          variant="outlined"
          style={{
            gap: spacing.lg,
          }}
        >
          <View style={{ gap: spacing.xs }}>
            <AppText variant="subtitle">
              Application theme
            </AppText>

            <AppText
              variant="caption"
              color="textSecondary"
            >
              Choose how your application looks.
            </AppText>
          </View>

          <View
            style={{
              flexDirection: 'row',
              gap: spacing.sm,
            }}
          >
            {themeOptions.map((option) => {
              const isSelected =
                mode === option.value;

              return (
                <Pressable
                  key={option.value}
                  onPress={() =>
                    setMode(option.value)
                  }
                  accessibilityRole="button"
                  accessibilityLabel={
                    `${option.label} theme`
                  }
                  accessibilityState={{
                    selected: isSelected,
                  }}
                  style={({ pressed }) => ({
                    flex: 1,

                    minHeight:
                      layout.minimumTouchSize,

                    paddingVertical: spacing.lg,

                    paddingHorizontal: spacing.xs,

                    alignItems: 'center',

                    justifyContent: 'center',

                    gap: spacing.sm,

                    borderRadius: borderRadius.md,

                    borderWidth: 1,

                    borderColor: isSelected
                      ? colors.primary
                      : colors.border,

                    backgroundColor: isSelected
                      ? colors.primary
                      : colors.surfaceVariant,

                    opacity: pressed ? 0.75 : 1,
                  })}
                >
                  <Ionicons
                    name={option.icon}
                    size={26}
                    color={
                      isSelected
                        ? colors.onPrimary
                        : colors.textSecondary
                    }
                  />

                  <AppText
                    variant="label"
                    align="center"
                    color={
                      isSelected
                        ? 'onPrimary'
                        : 'textSecondary'
                    }
                  >
                    {option.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <AppText
            variant="caption"
            color="textSecondary"
          >
            Active appearance: {
              resolvedMode === 'dark'
                ? 'Dark'
                : 'Light'
            }
          </AppText>

          <AppText
            variant="caption"
            color="textMuted"
          >
            Theme preferences are saved on this device.
          </AppText>
        </AppCard>
      </View>

      {/* Security Settings */}

      <SettingsSection section={securitySettings} />

      {/* Data Management */}

      <SettingsSection section={dataManagement} />

      {/* About Application */}

      <View style={{ gap: spacing.md }}>
        <AppText variant="title">
          About
        </AppText>

        <AppCard
          variant="outlined"
          style={{
            gap: spacing.md,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
            }}
          >
            <Ionicons
              name="information-circle-outline"
              size={28}
              color={colors.primary}
            />

            <View
              style={{
                flex: 1,
                gap: spacing.xs,
              }}
            >
              <AppText variant="subtitle">
                Budget Tracker
              </AppText>

              <AppText
                variant="caption"
                color="textSecondary"
              >
                Personal finance management
              </AppText>
            </View>
          </View>

          <View
            style={{
              height: 1,
              backgroundColor: colors.divider,
            }}
          />

          <AppText color="textSecondary">
            Designed to help you manage your
            income, expenses, budgets and savings
            without relying on cloud services.
          </AppText>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
            }}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={22}
              color={colors.primary}
            />

            <AppText
              variant="caption"
              color="textSecondary"
              style={{ flex: 1 }}
            >
              Designed for offline use and
              local financial data storage.
            </AppText>
          </View>
        </AppCard>
      </View>

      {/* Application Footer */}

      <View
        style={{
          alignItems: 'center',
          gap: spacing.xs,
          paddingVertical: spacing.md,
        }}
      >
        <AppText
          variant="subtitle"
          color="primary"
        >
          Budget Tracker
        </AppText>

        <AppText
          variant="caption"
          color="textMuted"
          align="center"
        >
          Development version
        </AppText>

        <AppText
          variant="caption"
          color="textMuted"
          align="center"
        >
          Your money. Your control.
        </AppText>
      </View>
    </ScreenContainer>
  );
}