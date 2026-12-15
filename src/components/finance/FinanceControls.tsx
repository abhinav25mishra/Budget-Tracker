import {
  Pressable,
  TextInput,
  View,
} from 'react-native';

import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import AppText from '@/components/ui/AppText';
import { useAppTheme } from '@/hooks/useAppTheme';

export function FinanceBack() {
  const { colors } = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/more');
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 44,
      }}
    >
      <Ionicons
        name="arrow-back-outline"
        color={colors.primary}
        size={22}
      />

      <AppText color="primary">Back</AppText>
    </Pressable>
  );
}

export function FinanceButton({
  label,
  onPress,
  primary = false,
  danger = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={{
        padding: 12,
        minHeight: 44,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: primary ? colors.primary : colors.border,
        backgroundColor: primary ? colors.primary : colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <AppText
        color={
          primary ? 'onPrimary'
          : danger ? 'expense'
          : 'primary'
        }
      >
        {label}
      </AppText>
    </Pressable>
  );
}

export function FinanceField({
  label,
  value,
  onChange,
  decimal = false,
  placeholder,
  disabled = false,
  maxLength = 100,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  decimal?: boolean;
  placeholder?: string;
  disabled?: boolean;
  maxLength?: number;
}) {
  const { colors } = useAppTheme();

  return (
    <View style={{ gap: 8 }}>
      <AppText variant="subtitle">{label}</AppText>

      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        editable={!disabled}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        maxLength={maxLength}
        keyboardType={decimal ? 'decimal-pad' : 'default'}
        style={{
          minHeight: 48,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          color: colors.text,
          paddingHorizontal: 12,
          fontSize: 16,
        }}
      />
    </View>
  );
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
