import {
  useCallback,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Pressable,
  View,
} from 'react-native';

import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import AppText from '@/components/ui/AppText';
import AppCard from '@/components/ui/AppCard';
import ScreenContainer from '@/components/ui/ScreenContainer';

import { useAppTheme } from '@/hooks/useAppTheme';

import {
  loadMonthlyStatistics,
} from '@/services/statisticsService';

import type {
  MonthlyStatistics,
} from '@/services/statisticsService';

import {
  localBudgetDate,
  monthBounds,
  shiftBudgetMonth,
} from '@/utils/budgetMath';

import {
  formatDashboardMoney as money,
} from '@/utils/dashboardMetrics';

function Action({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        minHeight: 44,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <AppText color="primary">{label}</AppText>
    </Pressable>
  );
}

function Bar({
  label,
  amount,
  maximum,
  color,
  showPercentage = false,
}: {
  label: string;
  amount: number;
  maximum: number;
  color: string;
  showPercentage?: boolean;
}) {
  const { colors } = useAppTheme();

  const percent = maximum > 0
    ? Math.min(100, amount / maximum * 100)
    : 0;

  return (
    <View style={{ gap: 6 }}>
      <View style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
      }}>
        <AppText
          numberOfLines={2}
          color="textSecondary"
          style={{ flex: 1 }}
        >
          {label}
        </AppText>

        <AppText>{money(amount)}</AppText>
      </View>

      <View
        accessible
        accessibilityLabel={`${label}: ${money(amount)}`}
        style={{
          height: 10,
          borderRadius: 5,
          backgroundColor: colors.surfaceVariant,
          overflow: 'hidden',
        }}
      >
        <View style={{
          height: 10,
          borderRadius: 5,
          backgroundColor: color,
          width: `${percent}%` as `${number}%`,
        }} />
      </View>

      {showPercentage && (
        <AppText variant="caption" color="textMuted">
          {percent.toFixed(1)}% of total expenses
        </AppText>
      )}
    </View>
  );
}

export default function StatisticsScreen() {
  const { colors, spacing } = useAppTheme();

  const currentMonth = localBudgetDate().slice(0, 7);

  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState<MonthlyStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const request = useRef(0);

  const refresh = useCallback(() => {
    const id = ++request.current;

    setLoading(true);
    setError(null);

    void loadMonthlyStatistics(month)
      .then(result => {
        if (id === request.current) {
          setData(result);
        }
      })
      .catch((cause: unknown) => {
        if (id === request.current) {
          setError(
            cause instanceof Error ? cause.message : String(cause)
          );
        }
      })
      .finally(() => {
        if (id === request.current) {
          setLoading(false);
        }
      });
  }, [month]);

  useFocusEffect(useCallback(() => {
    refresh();

    return () => {
      request.current += 1;
    };
  }, [refresh]));

  return (
    <ScreenContainer
      contentContainerStyle={{ gap: spacing.md }}
    >
      <View style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <AppText variant="heading">Statistics</AppText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh statistics"
          onPress={refresh}
          style={{ padding: 12 }}
        >
          <Ionicons
            name="refresh-outline"
            size={24}
            color={colors.primary}
          />
        </Pressable>
      </View>

      <View style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
      }}>
        <Action
          label="Previous"
          onPress={() => setMonth(
            value => shiftBudgetMonth(value, -1)
          )}
        />

        <AppText
          variant="subtitle"
          align="center"
          style={{ flex: 1 }}
        >
          {monthBounds(month).label}
        </AppText>

        <Action
          label="Next"
          onPress={() => setMonth(
            value => shiftBudgetMonth(value, 1)
          )}
        />
      </View>

      {month !== currentMonth && (
        <Action
          label="Return to current month"
          onPress={() => setMonth(currentMonth)}
        />
      )}

      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
        />
      ) : error ? (
        <AppCard variant="outlined" style={{ gap: 12 }}>
          <AppText color="expense">{error}</AppText>
          <Action label="Try again" onPress={refresh} />
        </AppCard>
      ) : data && data.month === month ? (
        <>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <AppCard
              variant="outlined"
              style={{ flex: 1, gap: 10 }}
            >
              <Ionicons
                name="arrow-down-outline"
                color={colors.income}
                size={26}
              />

              <AppText color="textSecondary">Income</AppText>

              <AppText
                variant="heading"
                color="income"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {money(data.income)}
              </AppText>
            </AppCard>

            <AppCard
              variant="outlined"
              style={{ flex: 1, gap: 10 }}
            >
              <Ionicons
                name="arrow-up-outline"
                color={colors.expense}
                size={26}
              />

              <AppText color="textSecondary">Expenses</AppText>

              <AppText
                variant="heading"
                color="expense"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {money(data.expenses)}
              </AppText>
            </AppCard>
          </View>

          <AppCard style={{
            backgroundColor: colors.primary,
            gap: spacing.sm,
          }}>
            <AppText color="onPrimary">
              {data.net < 0 ? 'Monthly net deficit' : 'Monthly net savings'}
            </AppText>

            <AppText
              variant="display"
              color="onPrimary"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {money(data.net)}
            </AppText>

            <AppText variant="caption" color="onPrimary">
              Income minus expenses · {data.count} transactions
            </AppText>
          </AppCard>

          <AppCard variant="outlined" style={{ gap: spacing.md }}>
            <AppText variant="title">Income vs expenses</AppText>

            <Bar
              label="Income"
              amount={data.income}
              maximum={Math.max(data.income, data.expenses)}
              color={colors.income}
            />

            <Bar
              label="Expenses"
              amount={data.expenses}
              maximum={Math.max(data.income, data.expenses)}
              color={colors.expense}
            />

            {data.income > 0 && (
              <AppText
                color={data.net < 0 ? 'expense' : 'textSecondary'}
              >
                Savings rate:{' '}
                {(data.net / data.income * 100).toLocaleString(
                  'en-IN',
                  { maximumFractionDigits: 1 }
                )}%
              </AppText>
            )}
          </AppCard>

          <AppCard variant="outlined" style={{ gap: spacing.md }}>
            <AppText variant="title">Spending comparison</AppText>

            <Bar
              label={monthBounds(data.previousMonth).label}
              amount={data.previousExpenses}
              maximum={Math.max(data.previousExpenses, data.expenses)}
              color={colors.textMuted}
            />

            <Bar
              label={monthBounds(data.month).label}
              amount={data.expenses}
              maximum={Math.max(data.previousExpenses, data.expenses)}
              color={colors.primary}
            />

            <AppText
              color={
                data.expenseChange > 0 ? 'expense'
                : data.expenseChange < 0 ? 'income'
                : 'textSecondary'
              }
            >
              {data.expenseChange === 0
                ? 'No change in recorded expenses.'
                : money(Math.abs(data.expenseChange)) +
                  (data.expenseChange > 0 ? ' more' : ' less') +
                  ' than the previous month.'}
            </AppText>

            <AppText variant="caption" color="textMuted">
              Compares recorded expenses for calendar months.
              The current month may be incomplete.
            </AppText>
          </AppCard>

          <AppCard variant="outlined" style={{ gap: spacing.sm }}>
            <AppText variant="title">
              Average daily expenditure
            </AppText>

            <AppText variant="heading" color="primary">
              {money(data.averageDaily)}
            </AppText>

            <AppText variant="caption" color="textSecondary">
              Recorded monthly expenses divided by all calendar
              days in the month.
            </AppText>

            <AppText color="textSecondary">
              {data.expenseCount} expense transactions
            </AppText>
          </AppCard>

          <AppCard variant="outlined" style={{ gap: spacing.md }}>
            <AppText variant="title">Spending by category</AppText>

            {data.categories.length === 0 ? (
              <AppText color="textSecondary">
                No expenses recorded for this month.
              </AppText>
            ) : (
              data.categories.map(item => (
                <Bar
                  key={item.id}
                  label={item.label}
                  amount={item.amount}
                  maximum={data.expenses}
                  color={colors.primary}
                  showPercentage
                />
              ))
            )}
          </AppCard>

          <AppCard variant="outlined" style={{ gap: spacing.md }}>
            <AppText variant="title">Weekly spending</AppText>

            {data.weeks.map(item => (
              <Bar
                key={item.id}
                label={'Days ' + item.label}
                amount={item.amount}
                maximum={Math.max(0, ...data.weeks.map(week => week.amount))}
                color={colors.expense}
              />
            ))}

            <AppText variant="caption" color="textMuted">
              Each period covers seven days, with the final period
              ending on the last day of the month.
            </AppText>
          </AppCard>

          <AppCard variant="outlined" style={{ gap: spacing.md }}>
            <AppText variant="title">Payment methods</AppText>

            {data.paymentMethods.length === 0 ? (
              <AppText color="textSecondary">
                No expense payment methods recorded.
              </AppText>
            ) : (
              data.paymentMethods.map(item => (
                <Bar
                  key={item.id}
                  label={item.label}
                  amount={item.amount}
                  maximum={data.expenses}
                  color={colors.primary}
                  showPercentage
                />
              ))
            )}
          </AppCard>
        </>
      ) : null}
    </ScreenContainer>
  );
}
