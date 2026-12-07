// Budget Tracker - Statistics Screen

import { useState } from 'react';

import {
    Pressable,
    View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import AppCard from '@/components/ui/AppCard';
import AppText from '@/components/ui/AppText';
import ScreenContainer from '@/components/ui/ScreenContainer';

import { useAppTheme } from '@/hooks/useAppTheme';

type StatsPeriod =
  | 'week'
  | 'month'
  | 'year'
  | 'all';

const periods: {
  label: string;
  value: StatsPeriod;
}[] = [
  {
    label: 'Week',
    value: 'week',
  },
  {
    label: 'Month',
    value: 'month',
  },
  {
    label: 'Year',
    value: 'year',
  },
  {
    label: 'All time',
    value: 'all',
  },
];

const periodDescriptions: Record<
  StatsPeriod,
  string
> = {
  week: 'This week',
  month: 'This month',
  year: 'This year',
  all: 'All time',
};

export default function StatsScreen() {
  const {
    colors,
    spacing,
    borderRadius,
    layout,
  } = useAppTheme();

  const [selectedPeriod, setSelectedPeriod] =
    useState<StatsPeriod>('month');

  // Temporary financial values.
  // These will come from SQLite later.

  const totalIncome = 0;
  const totalExpenses = 0;
  const transactionCount = 0;

  const netSavings =
    totalIncome - totalExpenses;

  const savingsRate =
    totalIncome > 0
      ? (netSavings / totalIncome) * 100
      : null;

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
      {/* Screen Header */}

      <View
        style={{
          gap: spacing.xs,
        }}
      >
        <AppText variant="heading">
          Statistics
        </AppText>

        <AppText color="textSecondary">
          Understand your financial habits
        </AppText>
      </View>

      {/* Time Period Selector */}

      <View
        style={{
          flexDirection: 'row',
          gap: spacing.xs,
          padding: spacing.xs,
          backgroundColor: colors.surface,
          borderRadius: borderRadius.lg,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        {periods.map((period) => {
          const isSelected =
            selectedPeriod === period.value;

          return (
            <Pressable
              key={period.value}
              onPress={() =>
                setSelectedPeriod(period.value)
              }
              accessibilityRole="button"
              accessibilityState={{
                selected: isSelected,
              }}
              style={({ pressed }) => ({
                flex: 1,

                minHeight:
                  layout.minimumTouchSize,

                alignItems: 'center',

                justifyContent: 'center',

                paddingHorizontal: spacing.xs,

                borderRadius: borderRadius.md,

                backgroundColor: isSelected
                  ? colors.primary
                  : colors.surface,

                opacity: pressed ? 0.75 : 1,
              })}
            >
              <AppText
                variant="caption"
                align="center"
                color={
                  isSelected
                    ? 'onPrimary'
                    : 'textSecondary'
                }
              >
                {period.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {/* Selected Period */}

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
          {periodDescriptions[selectedPeriod]}
        </AppText>
      </View>

      {/* Net Savings Overview */}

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
            Net savings
          </AppText>

          <Ionicons
            name="analytics-outline"
            size={28}
            color={colors.onPrimary}
          />
        </View>

        <AppText
          variant="display"
          color="onPrimary"
        >
          {formatCurrency(netSavings)}
        </AppText>

        <View
          style={{
            height: 1,
            backgroundColor: colors.onPrimary,
            opacity: 0.25,
          }}
        />

        <AppText
          variant="caption"
          color="onPrimary"
        >
          Savings rate
        </AppText>

        <AppText
          variant="title"
          color="onPrimary"
        >
          {savingsRate !== null
            ? `${savingsRate.toFixed(1)}%`
            : 'Not calculated'}
        </AppText>

        <AppText
          variant="caption"
          color="onPrimary"
        >
          {savingsRate !== null
            ? 'Percentage of income saved.'
            : 'Record income to calculate your savings rate.'}
        </AppText>
      </AppCard>

      {/* Income and Expense Summary */}

      <View
        style={{
          flexDirection: 'row',
          gap: spacing.md,
        }}
      >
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
              name="trending-up-outline"
              size={24}
              color={colors.income}
            />
          </View>

          <AppText
            variant="caption"
            color="textSecondary"
          >
            Total income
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
              name="trending-down-outline"
              size={24}
              color={colors.expense}
            />
          </View>

          <AppText
            variant="caption"
            color="textSecondary"
          >
            Total expenses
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

      {/* Spending by Category */}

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
            name="pie-chart-outline"
            size={24}
            color={colors.primary}
          />

          <AppText variant="subtitle">
            Spending by category
          </AppText>
        </View>

        {/* Empty Donut Chart */}

        <View
          style={{
            alignItems: 'center',
            gap: spacing.md,
            paddingVertical: spacing.md,
          }}
        >
          <View
            style={{
              width: 160,
              height: 160,
              borderRadius: 80,
              borderWidth: 20,
              borderColor: colors.surfaceVariant,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AppText
              variant="title"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatCurrency(totalExpenses)}
            </AppText>

            <AppText
              variant="caption"
              color="textMuted"
            >
              Total spent
            </AppText>
          </View>

          <AppText
            variant="subtitle"
            align="center"
          >
            No spending data available
          </AppText>

          <AppText
            variant="caption"
            color="textSecondary"
            align="center"
          >
            Your category-wise spending
            breakdown will appear here.
          </AppText>
        </View>
      </AppCard>

      {/* Income vs Expenses Chart */}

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
            name="bar-chart-outline"
            size={24}
            color={colors.primary}
          />

          <AppText variant="subtitle">
            Income vs expenses
          </AppText>
        </View>

        {/* Empty Chart State */}

        <View
          style={{
            minHeight: 160,
            borderRadius: borderRadius.md,
            backgroundColor: colors.background,
            alignItems: 'center',
            justifyContent: 'center',
            padding: spacing.lg,
            gap: spacing.md,
          }}
        >
          <Ionicons
            name="stats-chart-outline"
            size={48}
            color={colors.textMuted}
          />

          <AppText
            variant="subtitle"
            align="center"
          >
            Waiting for transactions
          </AppText>

          <AppText
            variant="caption"
            color="textSecondary"
            align="center"
          >
            Record income and expenses to
            compare your financial activity.
          </AppText>
        </View>

        {/* Chart Legend */}

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            gap: spacing.xl,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.xs,
            }}
          >
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: borderRadius.full,
                backgroundColor: colors.income,
              }}
            />

            <AppText
              variant="caption"
              color="textSecondary"
            >
              Income
            </AppText>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.xs,
            }}
          >
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: borderRadius.full,
                backgroundColor: colors.expense,
              }}
            />

            <AppText
              variant="caption"
              color="textSecondary"
            >
              Expenses
            </AppText>
          </View>
        </View>
      </AppCard>

      {/* Transaction Activity */}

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
            justifyContent: 'space-between',
          }}
        >
          <AppText variant="subtitle">
            Transaction activity
          </AppText>

          <Ionicons
            name="pulse-outline"
            size={26}
            color={colors.primary}
          />
        </View>

        <AppText
          variant="heading"
          color="primary"
        >
          {transactionCount}
        </AppText>

        <AppText
          variant="caption"
          color="textSecondary"
        >
          Transactions recorded during
          the selected period.
        </AppText>
      </AppCard>

      {/* Weekly Financial Insights */}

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
              name="bulb-outline"
              size={26}
              color={colors.warning}
            />
          </View>

          <AppText variant="subtitle">
            Weekly insights
          </AppText>
        </View>

        <AppText color="textSecondary">
          Start recording transactions to
          discover your spending patterns
          and financial habits.
        </AppText>

        <AppText
          variant="caption"
          color="textMuted"
        >
          Personalized insights will be
          generated locally on your device.
        </AppText>
      </AppCard>

      {/* Privacy Footer */}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
        }}
      >
        <Ionicons
          name="shield-checkmark-outline"
          size={18}
          color={colors.primary}
        />

        <AppText
          variant="caption"
          color="textMuted"
          align="center"
        >
          Designed for private, offline analytics.
        </AppText>
      </View>
    </ScreenContainer>
  );
}