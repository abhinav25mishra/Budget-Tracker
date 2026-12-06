// Budget Tracker - Reusable Text Component

import { Text, type TextProps } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import type { ThemeColors } from '@/theme';

type TextVariant =
  | 'display'
  | 'heading'
  | 'title'
  | 'subtitle'
  | 'body'
  | 'caption'
  | 'label';

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: keyof ThemeColors;
  align?: 'left' | 'center' | 'right';
}

export default function AppText({
  children,
  variant = 'body',
  color = 'text',
  align = 'left',
  style,
  ...props
}: AppTextProps) {
  const { colors, typography } = useAppTheme();

  const variants = {
    display: {
      fontSize: typography.fontSize.display,
      fontWeight: typography.fontWeight.bold,
    },

    heading: {
      fontSize: typography.fontSize.xxxl,
      fontWeight: typography.fontWeight.bold,
    },

    title: {
      fontSize: typography.fontSize.xxl,
      fontWeight: typography.fontWeight.semibold,
    },

    subtitle: {
      fontSize: typography.fontSize.lg,
      fontWeight: typography.fontWeight.semibold,
    },

    body: {
      fontSize: typography.fontSize.md,
      fontWeight: typography.fontWeight.regular,
    },

    caption: {
      fontSize: typography.fontSize.xs,
      fontWeight: typography.fontWeight.regular,
    },

    label: {
      fontSize: typography.fontSize.sm,
      fontWeight: typography.fontWeight.medium,
    },
  };

  const selectedVariant = variants[variant];

  return (
    <Text
      {...props}
      style={[
        selectedVariant,
        {
          color: colors[color],
          textAlign: align,
          lineHeight: Math.round(
            selectedVariant.fontSize *
              typography.lineHeight.normal
          ),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}