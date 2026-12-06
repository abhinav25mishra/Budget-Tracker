// Budget Tracker - Reusable Card Component

import { View, type ViewProps } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';

type CardVariant = 'elevated' | 'outlined' | 'filled';

type CardPadding = 'none' | 'small' | 'medium' | 'large';

interface AppCardProps extends ViewProps {
  variant?: CardVariant;
  padding?: CardPadding;
}

export default function AppCard({
  children,
  variant = 'elevated',
  padding = 'medium',
  style,
  ...props
}: AppCardProps) {
  const {
    colors,
    spacing,
    borderRadius,
    shadows,
  } = useAppTheme();

  const paddingValues = {
    none: 0,
    small: spacing.sm,
    medium: spacing.lg,
    large: spacing.xl,
  };

  const variants = {
    elevated: {
      backgroundColor: colors.surface,
      ...shadows.small,
    },

    outlined: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },

    filled: {
      backgroundColor: colors.surfaceVariant,
    },
  };

  return (
    <View
      {...props}
      style={[
        {
          borderRadius: borderRadius.lg,
          padding: paddingValues[padding],
        },
        variants[variant],
        style,
      ]}
    >
      {children}
    </View>
  );
}