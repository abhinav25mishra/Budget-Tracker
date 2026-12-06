// Budget Tracker - Reusable Screen Container

import type { ReactNode } from 'react';

import {
    KeyboardAvoidingView,
    Platform,
    RefreshControl,
    ScrollView,
    View,
    type StyleProp,
    type ViewStyle,
} from 'react-native';

import {
    SafeAreaView,
    type Edge,
} from 'react-native-safe-area-context';

import { useAppTheme } from '@/hooks/useAppTheme';

interface ScreenContainerProps {
  children: ReactNode;

  scrollable?: boolean;

  padded?: boolean;

  keyboardAvoiding?: boolean;

  keyboardVerticalOffset?: number;

  refreshing?: boolean;

  onRefresh?: () => void;

  edges?: Edge[];

  style?: StyleProp<ViewStyle>;

  contentContainerStyle?: StyleProp<ViewStyle>;
}

export default function ScreenContainer({
  children,

  scrollable = true,

  padded = true,

  keyboardAvoiding = false,

  keyboardVerticalOffset = 0,

  refreshing = false,

  onRefresh,

  edges = ['top', 'left', 'right'],

  style,

  contentContainerStyle,
}: ScreenContainerProps) {
  const {
    colors,
    spacing,
    layout,
  } = useAppTheme();

  const contentStyle: ViewStyle = {
    flexGrow: 1,

    width: '100%',

    maxWidth: layout.maxContentWidth,

    alignSelf: 'center',

    paddingHorizontal: padded
      ? layout.screenPadding
      : 0,

    paddingTop: padded
      ? spacing.lg
      : 0,

    paddingBottom: padded
      ? spacing.xl
      : 0,
  };

  const content = scrollable ? (
    <ScrollView
      style={{
        flex: 1,
      }}

      contentContainerStyle={[
        contentStyle,
        contentContainerStyle,
      ]}

      showsVerticalScrollIndicator={false}

      keyboardShouldPersistTaps="handled"

      keyboardDismissMode={
        Platform.OS === 'ios'
          ? 'interactive'
          : 'on-drag'
      }

      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
            progressBackgroundColor={
              colors.surface
            }
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        contentStyle,
        {
          flex: 1,
        },
        contentContainerStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <SafeAreaView
      edges={edges}

      style={[
        {
          flex: 1,
          backgroundColor: colors.background,
        },
        style,
      ]}
    >
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          style={{
            flex: 1,
          }}

          behavior={
            Platform.OS === 'ios'
              ? 'padding'
              : undefined
          }

          keyboardVerticalOffset={
            keyboardVerticalOffset
          }
        >
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}