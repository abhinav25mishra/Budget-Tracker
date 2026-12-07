// Budget Tracker - Budgets Screen

import { View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import AppButton from '@/components/ui/AppButton';
import AppCard from '@/components/ui/AppCard';
import AppText from '@/components/ui/AppText';
import ScreenContainer from '@/components/ui/ScreenContainer';

import { useAppTheme } from '@/hooks/useAppTheme';

export default function BudgetsScreen() {
  const {
    colors,
    spacing,
    borderRadius,
  } = useAppTheme();

  // Temporary values until SQLite integration.

  const monthlyBudget: number | null = null;
  const totalSpent = 0;
  const activeBudgetCount = 0;

  const formatCurrency = (amount: number) =>
    amount.toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const currentMonth =
    new Date().toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });

  const hasBudget =
    monthlyBudget !== null &&
    monthlyBudget > 0;

  const remainingBudget = hasBudget
    ? monthlyBudget - totalSpent
    : null;

  const usagePercentage = hasBudget
    ? (totalSpent / monthlyBudget) * 100
    : 0;

  const progressPercentage = Math.min(
    100,
    Math.max(0, usagePercentage),
  );

  const progressColor =
    usagePercentage >= 100
      ? colors.expense
      : usagePercentage >= 80
        ? colors.warning
        : colors.onPrimary;

  return (
    <ScreenContainer
      contentContainerStyle={{
        gap: spacing.xl,
      }}
    >
      {/* Screen Header */}

      <View
        style={{
          gap: spacing.xs,
        }}
      >
        <AppText variant="heading">
          Budgets
        </AppText>

        <AppText color="textSecondary">
          Plan your spending. Stay in control.
        </AppText>
      </View>

      {/* Current Month */}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
        }}
      >
        <Ionicons
          name="calendar-outline"
          size={22}
          color={colors.primary}
        />

        <AppText
          variant="subtitle"
          color="primary"
        >
          {currentMonth}
        </AppText>
      </View>

      {/* Monthly Budget Overview */}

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
            justifyContent: 'space-between',
          }}
        >
          <AppText
            variant="subtitle"
            color="onPrimary"
          >
            Monthly budget
          </AppText>

          <Ionicons
            name="wallet-outline"
            size={28}
            color={colors.onPrimary}
          />
        </View>

        <AppText
          variant="display"
          color="onPrimary"
        >
          {hasBudget
            ? formatCurrency(monthlyBudget)
            : 'Not set'}
        </AppText>

        {/* Budget Progress Bar */}

        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Monthly budget usage"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.round(progressPercentage),
            text: hasBudget
              ? `${usagePercentage.toFixed(1)}% used`
              : 'No budget configured',
          }}
          style={{
            height: 10,
            borderRadius: borderRadius.full,
            backgroundColor: colors.overlay,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              height: '100%',
              width: `${progressPercentage}%`,
              backgroundColor: progressColor,
              borderRadius: borderRadius.full,
            }}
          />
        </View>

        <AppText
          variant="caption"
          color="onPrimary"
        >
          {hasBudget
            ? `${usagePercentage.toFixed(1)}% of budget used`
            : 'Set a monthly spending limit to begin.'}
        </AppText>
      </AppCard>

      {/* Spending Summary */}

      <View
        style={{
          flexDirection: 'row',
          gap: spacing.md,
        }}
      >
        {/* Spent This Month */}

        <AppCard
          variant="outlined"
          style={{
            flex: 1,
            minWidth: 0,
            gap: spacing.sm,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: borderRadius.md,
              backgroundColor:
                colors.expenseBackground,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="trending-up-outline"
              size={22}
              color={colors.expense}
            />
          </View>

          <AppText
            variant="caption"
            color="textSecondary"
          >
            Spent this month
          </AppText>

          <AppText
            variant="title"
            color="expense"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(totalSpent)}
          </AppText>
        </AppCard>

        {/* Remaining Budget */}

        <AppCard
          variant="outlined"
          style={{
            flex: 1,
            minWidth: 0,
            gap: spacing.sm,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: borderRadius.md,
              backgroundColor:
                colors.primaryLight,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="wallet-outline"
              size={22}
              color={colors.primary}
            />
          </View>

          <AppText
            variant="caption"
            color="textSecondary"
          >
            Remaining budget
          </AppText>

          <AppText
            variant="title"
            color={
              remainingBudget !== null &&
              remainingBudget < 0
                ? 'expense'
                : 'primary'
            }
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {remainingBudget !== null
              ? formatCurrency(remainingBudget)
              : 'Not set'}
          </AppText>
        </AppCard>
      </View>

      {/* Budget Alert Information */}

      <AppCard
        variant="outlined"
        style={{
          gap: spacing.lg,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
          }}
        >
          <Ionicons
            name="notifications-outline"
            size={24}
            color={colors.warning}
          />

          <AppText variant="subtitle">
            Budget alerts
          </AppText>
        </View>

        {/* 80 Percent Warning */}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: borderRadius.md,
              backgroundColor:
                colors.warningBackground,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="warning-outline"
              size={24}
              color={colors.warning}
            />
          </View>

          <View
            style={{
              flex: 1,
              gap: spacing.xs,
            }}
          >
            <AppText variant="label">
              80% - Approaching limit
            </AppText>

            <AppText
              variant="caption"
              color="textSecondary"
            >
              Early warning before reaching
              your spending limit.
            </AppText>
          </View>
        </View>

        {/* 100 Percent Warning */}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: borderRadius.md,
              backgroundColor:
                colors.expenseBackground,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="alert-circle-outline"
              size={24}
              color={colors.expense}
            />
          </View>

          <View
            style={{
              flex: 1,
              gap: spacing.xs,
            }}
          >
            <AppText variant="label">
              100% - Limit reached
            </AppText>

            <AppText
              variant="caption"
              color="textSecondary"
            >
              Warning when your spending
              reaches the budget limit.
            </AppText>
          </View>
        </View>

        <AppText
          variant="caption"
          color="textMuted"
        >
          Automatic budget notifications
          will be available soon.
        </AppText>
      </AppCard>

      {/* Category Budgets */}

      <View
        style={{
          gap: spacing.md,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.sm,
          }}
        >
          <AppText variant="title">
            Category budgets
          </AppText>

          <AppText
            variant="caption"
            color="textMuted"
          >
            {activeBudgetCount} active
          </AppText>
        </View>

        <AppCard
          variant="outlined"
          padding="large"
          style={{
            alignItems: 'center',
            gap: spacing.md,
          }}
        >
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: borderRadius.full,
              backgroundColor:
                colors.surfaceVariant,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="pie-chart-outline"
              size={36}
              color={colors.textMuted}
            />
          </View>

          <AppText
            variant="subtitle"
            align="center"
          >
            No category budgets yet
          </AppText>

          <AppText
            color="textSecondary"
            align="center"
          >
            Create individual spending limits
            for food, shopping, transport
            and other categories.
          </AppText>
        </AppCard>
      </View>

      {/* Create Budget Button */}

      <View
        style={{
          gap: spacing.sm,
        }}
      >
        <AppButton
          title="Create budget"
          variant="primary"
          fullWidth
          disabled
          leftIcon={
            <Ionicons
              name="add-circle-outline"
              size={22}
              color={colors.onPrimary}
            />
          }
        />

        <AppText
          variant="caption"
          color="textMuted"
          align="center"
        >
          Budget creation will be available soon.
        </AppText>
      </View>
    </ScreenContainer>
  );
}