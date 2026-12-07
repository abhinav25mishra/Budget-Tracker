// Budget Tracker - Home Dashboard

import { View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import AppButton from '@/components/ui/AppButton';
import AppCard from '@/components/ui/AppCard';
import AppText from '@/components/ui/AppText';
import ScreenContainer from '@/components/ui/ScreenContainer';

import { useAppTheme } from '@/hooks/useAppTheme';

export default function HomeScreen() {
  const {
    colors,
    spacing,
    borderRadius,
  } = useAppTheme();

  // Temporary values until SQLite integration.

  const totalBalance = 0;
  const totalIncome = 0;
  const totalExpenses = 0;

  const formatCurrency = (amount: number) =>
    amount.toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  return (
    <ScreenContainer
      contentContainerStyle={{
        gap: spacing.xl,
      }}
    >
      {/* Dashboard Header */}

      <View
        style={{
          gap: spacing.xs,
        }}
      >
        <AppText variant="heading">
          Budget Tracker
        </AppText>

        <AppText color="textSecondary">
          Your personal financial overview
        </AppText>
      </View>

      {/* Total Balance Card */}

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
            Total balance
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
          {formatCurrency(totalBalance)}
        </AppText>

        <AppText
          variant="caption"
          color="onPrimary"
        >
          Across all your accounts
        </AppText>
      </AppCard>

      {/* Income and Expense Summary */}

      <View
        style={{
          flexDirection: 'row',
          gap: spacing.md,
        }}
      >
        {/* Income Card */}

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
                colors.incomeBackground,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="arrow-down-outline"
              size={22}
              color={colors.income}
            />
          </View>

          <AppText
            variant="caption"
            color="textSecondary"
          >
            Income
          </AppText>

          <AppText
            variant="title"
            color="income"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(totalIncome)}
          </AppText>
        </AppCard>

        {/* Expense Card */}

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
              name="arrow-up-outline"
              size={22}
              color={colors.expense}
            />
          </View>

          <AppText
            variant="caption"
            color="textSecondary"
          >
            Expenses
          </AppText>

          <AppText
            variant="title"
            color="expense"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(totalExpenses)}
          </AppText>
        </AppCard>
      </View>

      {/* Safe to Spend Card */}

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
            gap: spacing.sm,
          }}
        >
          <Ionicons
            name="shield-checkmark-outline"
            size={26}
            color={colors.primary}
          />

          <AppText variant="subtitle">
            Safe to spend today
          </AppText>
        </View>

        <AppText
          variant="heading"
          color="primary"
        >
          Not calculated
        </AppText>

        <AppText
          variant="caption"
          color="textSecondary"
        >
          Set up your budget to get started.
        </AppText>
      </AppCard>

      {/* Quick Actions */}

      <View
        style={{
          gap: spacing.md,
        }}
      >
        <AppText variant="title">
          Quick actions
        </AppText>

        <View
          style={{
            flexDirection: 'row',
            gap: spacing.md,
          }}
        >
          <View style={{ flex: 1 }}>
            <AppButton
              title="Add income"
              variant="primary"
              fullWidth
              disabled
              leftIcon={
                <Ionicons
                  name="add"
                  size={18}
                  color={colors.onPrimary}
                />
              }
            />
          </View>

          <View style={{ flex: 1 }}>
            <AppButton
              title="Add expense"
              variant="outlined"
              fullWidth
              disabled
              leftIcon={
                <Ionicons
                  name="add"
                  size={18}
                  color={colors.primary}
                />
              }
            />
          </View>
        </View>

        <AppText
          variant="caption"
          color="textMuted"
        >
          Transaction entry will be available soon.
        </AppText>
      </View>

      {/* Recent Transactions */}

      <View
        style={{
          gap: spacing.md,
        }}
      >
        <AppText variant="title">
          Recent transactions
        </AppText>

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
              width: 64,
              height: 64,
              borderRadius: borderRadius.full,
              backgroundColor:
                colors.surfaceVariant,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="receipt-outline"
              size={32}
              color={colors.textMuted}
            />
          </View>

          <AppText
            variant="subtitle"
            align="center"
          >
            No transactions yet
          </AppText>

          <AppText
            variant="body"
            color="textSecondary"
            align="center"
          >
            Your recent income and expenses will
            appear here once you start tracking
            your finances.
          </AppText>
        </AppCard>
      </View>

      {/* Dashboard Footer */}

      <AppText
        variant="caption"
        color="textMuted"
        align="center"
      >
        Your money. Your control.
      </AppText>
    </ScreenContainer>
  );
}