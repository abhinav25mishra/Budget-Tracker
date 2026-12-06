// Budget Tracker - Reusable Button Component

import type { ReactNode } from 'react';

import {
    ActivityIndicator,
    Pressable,
    View,
    type PressableProps,
} from 'react-native';

import AppText from '@/components/ui/AppText';
import { useAppTheme } from '@/hooks/useAppTheme';

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outlined'
  | 'destructive'
  | 'ghost';

type ButtonSize = 'small' | 'medium' | 'large';

interface AppButtonProps extends Omit<PressableProps, 'children'> {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingText?: string;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export default function AppButton({
  title,
  variant = 'primary',
  size = 'medium',
  loading = false,
  loadingText,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  style,
  accessibilityLabel,
  accessibilityState,
  ...props
}: AppButtonProps) {
  const {
    colors,
    spacing,
    borderRadius,
    typography,
    layout,
    isDark,
  } = useAppTheme();

  const isDisabled = disabled || loading;

  const variants = {
    primary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
      textColor: colors.onPrimary,
    },

    secondary: {
      backgroundColor: colors.secondaryLight,
      borderColor: colors.secondaryLight,
      textColor: colors.secondary,
    },

    outlined: {
      backgroundColor: 'transparent',
      borderColor: colors.primary,
      textColor: colors.primary,
    },

    destructive: {
      backgroundColor: colors.expense,
      borderColor: colors.expense,
      textColor: isDark ? '#101714' : '#FFFFFF',
    },

    ghost: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      textColor: colors.primary,
    },
  };

  const sizes = {
    small: {
      minHeight: layout.minimumTouchSize,
      paddingHorizontal: spacing.md,
      fontSize: typography.fontSize.sm,
    },

    medium: {
      minHeight: layout.buttonHeight,
      paddingHorizontal: spacing.lg,
      fontSize: typography.fontSize.md,
    },

    large: {
      minHeight: 60,
      paddingHorizontal: spacing.xl,
      fontSize: typography.fontSize.lg,
    },
  };

  const selectedVariant = variants[variant];
  const selectedSize = sizes[size];

  const backgroundColor =
    disabled && !loading
      ? colors.disabled
      : selectedVariant.backgroundColor;

  const textColor =
    disabled && !loading
      ? colors.textSecondary
      : selectedVariant.textColor;

  return (
    <Pressable
      {...props}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{
        ...accessibilityState,
        disabled: isDisabled,
        busy: loading,
      }}
      style={(state) => [
        {
          backgroundColor,
          borderColor:
            disabled && !loading
              ? colors.disabled
              : selectedVariant.borderColor,

          borderWidth: 1,
          borderRadius: borderRadius.md,

          minHeight: selectedSize.minHeight,
          minWidth: layout.minimumTouchSize,

          paddingHorizontal:
            selectedSize.paddingHorizontal,

          paddingVertical: spacing.sm,

          alignItems: 'center',
          justifyContent: 'center',

          alignSelf: fullWidth
            ? 'stretch'
            : 'flex-start',

          opacity:
            state.pressed && !isDisabled
              ? 0.8
              : 1,
        },

        typeof style === 'function'
          ? style(state)
          : style,
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
        }}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={textColor}
          />
        ) : (
          leftIcon
        )}

        <AppText
          variant="label"
          align="center"
          style={{
            color: textColor,
            fontSize: selectedSize.fontSize,
            fontWeight:
              typography.fontWeight.semibold,
            flexShrink: 1,
          }}
        >
          {loading
            ? loadingText ?? title
            : title}
        </AppText>

        {!loading && rightIcon}
      </View>
    </Pressable>
  );
}