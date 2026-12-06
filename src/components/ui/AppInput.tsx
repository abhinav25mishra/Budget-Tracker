// Budget Tracker - Reusable Input Component

import { useState, type ReactNode } from 'react';

import {
    TextInput,
    View,
    type StyleProp,
    type TextInputProps,
    type ViewStyle,
} from 'react-native';

import AppText from '@/components/ui/AppText';
import { useAppTheme } from '@/hooks/useAppTheme';

interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}

export default function AppInput({
  label,
  error,
  helperText,
  required = false,
  disabled = false,
  leftIcon,
  rightIcon,
  containerStyle,
  style,
  multiline = false,
  editable = true,
  onFocus,
  onBlur,
  accessibilityLabel,
  accessibilityHint,
  ...props
}: AppInputProps) {
  const {
    colors,
    spacing,
    borderRadius,
    typography,
    layout,
  } = useAppTheme();

  const [isFocused, setIsFocused] = useState(false);

  const isDisabled = disabled || !editable;

  const hasError = Boolean(error);

  const borderColor = hasError
    ? colors.error
    : isFocused && !isDisabled
      ? colors.primary
      : colors.border;

  return (
    <View
      style={[
        {
          gap: spacing.sm,
        },
        containerStyle,
      ]}
    >
      {label && (
        <AppText variant="label">
          {label}

          {required && (
            <AppText
              variant="label"
              color="error"
            >
              {' *'}
            </AppText>
          )}
        </AppText>
      )}

      <View
        style={{
          flexDirection: 'row',

          alignItems: multiline
            ? 'flex-start'
            : 'center',

          gap: spacing.sm,

          backgroundColor: isDisabled
            ? colors.surfaceVariant
            : colors.surface,

          borderWidth: isFocused && !isDisabled
            ? 2
            : 1,

          borderColor,

          borderRadius: borderRadius.md,

          paddingHorizontal: spacing.md,

          minHeight: multiline
            ? 120
            : layout.inputHeight,
        }}
      >
        {leftIcon && (
          <View
            style={{
              justifyContent: 'center',
              paddingTop: multiline
                ? spacing.md
                : 0,
            }}
          >
            {leftIcon}
          </View>
        )}

        <TextInput
          {...props}
          editable={!isDisabled}
          multiline={multiline}

          accessibilityLabel={
            accessibilityLabel ?? label
          }

          accessibilityHint={
            accessibilityHint ??
            [required ? 'Required field' : '', error ?? helperText]
              .filter(Boolean)
              .join('. ')
          }

          accessibilityState={{
            ...props.accessibilityState,
            disabled: isDisabled,
          }}

          placeholderTextColor={colors.textMuted}

          selectionColor={colors.primary}

          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}

          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}

          style={[
            {
              flex: 1,

              minWidth: 0,

              color: isDisabled
                ? colors.textMuted
                : colors.text,

              fontSize: typography.fontSize.md,

              fontWeight:
                typography.fontWeight.regular,

              paddingVertical: spacing.md,

              paddingHorizontal: 0,

              minHeight: multiline
                ? 118
                : layout.inputHeight - 2,

              textAlignVertical: multiline
                ? 'top'
                : 'center',
            },
            style,
          ]}
        />

        {rightIcon && (
          <View
            style={{
              justifyContent: 'center',
              paddingTop: multiline
                ? spacing.md
                : 0,
            }}
          >
            {rightIcon}
          </View>
        )}
      </View>

      {hasError ? (
        <AppText
          variant="caption"
          color="error"
          accessibilityLiveRegion="polite"
        >
          {error}
        </AppText>
      ) : helperText ? (
        <AppText
          variant="caption"
          color="textSecondary"
        >
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}