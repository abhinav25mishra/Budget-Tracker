// Budget Tracker - Live Home Dashboard

import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import AppCard from '@/components/ui/AppCard';
import AppText from '@/components/ui/AppText';
import ScreenContainer from '@/components/ui/ScreenContainer';

import { useAppTheme } from '@/hooks/useAppTheme';

import { loadDashboardSnapshot } from '@/services/dashboardService';
import type { DashboardSnapshot } from '@/services/dashboardService';

import { formatDashboardMoney as money } from '@/utils/dashboardMetrics';

function MetricCard({ kind, amount }: {
  kind: 'income' | 'expense';
  amount: number;
}) {
  const { colors, spacing, borderRadius } = useAppTheme();

  return (
    <AppCard
      variant="outlined"
      style={{ flex: 1, minWidth: 0, gap: spacing.sm }}
    >
      <View style={{
        width: 40,
        height: 40,
        borderRadius: borderRadius.md,
        backgroundColor: kind === 'income'
          ? colors.incomeBackground
          : colors.expenseBackground,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <Ionicons
          name={kind === 'income' ? 'arrow-down-outline' : 'arrow-up-outline'}
          size={22}
          color={colors[kind]}
        />
      </View>

      <AppText variant="caption" color="textSecondary">
        {kind === 'income' ? 'Income' : 'Expenses'}
      </AppText>

      <AppText
        variant="title"
        color={kind}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {money(amount)}
      </AppText>
    </AppCard>
  );
}

export default function HomeScreen() {
  const { colors, spacing, borderRadius } = useAppTheme();

  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const requestId = useRef(0);

  const refresh = useCallback(() => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);

    void loadDashboardSnapshot()
      .then(snapshot => {
        if (id === requestId.current) setData(snapshot);
      })
      .catch((cause: unknown) => {
        if (id === requestId.current) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      })
      .finally(() => {
        if (id === requestId.current) setLoading(false);
      });
  }, []);

  useFocusEffect(useCallback(() => {
    refresh();
    return () => { requestId.current += 1; };
  }, [refresh]));

  const summary = data?.summary;
  const trend = data?.monthlyTrend ?? [];

  const selected =
    trend.find(month => month.key === selectedMonth) ??
    trend[trend.length - 1];

  const peak = Math.max(
    1,
    ...trend.map(month =>
      Math.max(month.income_minor, month.expenses_minor)
    )
  );

  function quickAdd(kind: 'income' | 'expense') {
    router.navigate({
      pathname: '/transactions',
      params: { quickAdd: kind },
    });
  }

  return (
    <ScreenContainer contentContainerStyle={{ gap: spacing.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <AppText variant="heading">Budget Tracker</AppText>
          <AppText color="textSecondary">Your financial overview</AppText>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh dashboard"
          disabled={loading}
          onPress={refresh}
          style={{ padding: 12, opacity: loading ? 0.5 : 1 }}
        >
          <Ionicons name="refresh-outline" size={25} color={colors.primary} />
        </Pressable>
      </View>

      {loading ? (
        <AppCard variant="outlined" style={{ alignItems: 'center', gap: spacing.md }}>
          <ActivityIndicator color={colors.primary} size="large" />
          <AppText color="textSecondary">Loading financial data...</AppText>
        </AppCard>
      ) : error ? (
        <AppCard variant="outlined" style={{ gap: spacing.md }}>
          <AppText color="expense" variant="subtitle">
            Unable to load dashboard
          </AppText>

          <AppText color="textSecondary">{error}</AppText>

          <Pressable accessibilityRole="button" onPress={refresh}>
            <AppText color="primary" variant="subtitle">Try again</AppText>
          </Pressable>
        </AppCard>
      ) : data && summary ? (
        <>
          <AppCard style={{
            backgroundColor: colors.primary,
            borderRadius: borderRadius.xl,
            gap: spacing.md,
          }}>
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <AppText variant="subtitle" color="onPrimary">
                Total balance
              </AppText>
              <Ionicons name="wallet-outline" size={28} color={colors.onPrimary} />
            </View>

            <AppText
              variant="display"
              color="onPrimary"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {money(summary.total_balance_minor)}
            </AppText>

            <AppText variant="caption" color="onPrimary">
              All recorded accounts and transactions
            </AppText>
          </AppCard>

          <AppText variant="title">{data.monthLabel}</AppText>

          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <MetricCard kind="income" amount={summary.total_income_minor} />
            <MetricCard kind="expense" amount={summary.total_expenses_minor} />
          </View>

          <AppCard variant="outlined" style={{ gap: spacing.sm }}>
            <AppText variant="subtitle">Monthly net savings</AppText>

            <AppText
              variant="heading"
              color={summary.net_cash_flow_minor < 0 ? 'expense' : 'income'}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {money(summary.net_cash_flow_minor)}
            </AppText>

            <AppText variant="caption" color="textSecondary">
              Income minus expenses · {summary.transaction_count} transactions
            </AppText>
          </AppCard>

          <View style={{ gap: spacing.md }}>
            <AppText variant="title">Quick actions</AppText>

            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              {(['income', 'expense'] as const).map(kind => (
                <Pressable
                  key={kind}
                  accessibilityRole="button"
                  onPress={() => quickAdd(kind)}
                  style={{
                    flex: 1,
                    minHeight: 48,
                    borderRadius: borderRadius.md,
                    backgroundColor: kind === 'income'
                      ? colors.primary
                      : colors.surface,
                    borderWidth: 1,
                    borderColor: colors.primary,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                  }}
                >
                  <Ionicons
                    name="add"
                    size={19}
                    color={kind === 'income' ? colors.onPrimary : colors.primary}
                  />

                  <AppText color={kind === 'income' ? 'onPrimary' : 'primary'}>
                    {kind === 'income' ? 'Add income' : 'Add expense'}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </View>

          <AppCard variant="outlined" style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Ionicons name="shield-checkmark-outline" size={26} color={colors.primary} />
              <AppText variant="subtitle">Safe to spend today</AppText>
            </View>

            <AppText variant="heading" color="primary">
              {data.safeToSpend ? money(data.safeToSpend.daily_minor) : 'Not calculated'}
            </AppText>

            {data.safeToSpend ? (
              <>
                <AppText variant="caption" color="textSecondary">
                  {money(data.safeToSpend.remaining_budget_minor)} budget remaining · {data.safeToSpend.days_remaining} days including today
                </AppText>

                <AppText variant="caption" color="textSecondary">
                  Recorded available funds: {money(data.safeToSpend.available_minor)}
                </AppText>

                <AppText variant="caption" color="textMuted">
                  Overall budget estimate; unrecorded commitments are not included.
                </AppText>
              </>
            ) : (
              <AppText variant="caption" color="textSecondary">
                Create an active overall budget for this month.
              </AppText>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate('/budgets')}
            >
              <AppText color="primary">Manage budgets</AppText>
            </Pressable>
          </AppCard>

          <AppCard variant="outlined" style={{ gap: spacing.md }}>
            <AppText variant="title">Six-month trend</AppText>

            <View style={{ flexDirection: 'row', gap: 16 }}>
              <AppText variant="caption" color="income">● Income</AppText>
              <AppText variant="caption" color="expense">● Expenses</AppText>
            </View>

            <View style={{ flexDirection: 'row', gap: 4 }}>
              {trend.map(month => (
                <Pressable
                  key={month.key}
                  accessibilityRole="button"
                  accessibilityLabel={
                    month.label + ', income ' + money(month.income_minor) +
                    ', expenses ' + money(month.expenses_minor)
                  }
                  accessibilityState={{ selected: selected?.key === month.key }}
                  onPress={() => setSelectedMonth(month.key)}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 6,
                    borderRadius: 8,
                    backgroundColor: selected?.key === month.key
                      ? colors.surfaceVariant
                      : colors.surface,
                  }}
                >
                  <View style={{
                    height: 102,
                    flexDirection: 'row',
                    alignItems: 'flex-end',
                    gap: 3,
                  }}>
                    <View style={{
                      width: 10,
                      borderRadius: 4,
                      backgroundColor: colors.income,
                      height: Math.round(month.income_minor / peak * 100),
                    }} />

                    <View style={{
                      width: 10,
                      borderRadius: 4,
                      backgroundColor: colors.expense,
                      height: Math.round(month.expenses_minor / peak * 100),
                    }} />
                  </View>

                  <AppText variant="caption" color="textSecondary">
                    {month.label.split(' ')[0]}
                  </AppText>
                </Pressable>
              ))}
            </View>

            {selected && (
              <View style={{ gap: 4 }}>
                <AppText variant="subtitle">{selected.label}</AppText>
                <AppText color="income">Income: {money(selected.income_minor)}</AppText>
                <AppText color="expense">Expenses: {money(selected.expenses_minor)}</AppText>
                <AppText>Net: {money(selected.net_minor)}</AppText>
              </View>
            )}
          </AppCard>

          <View style={{ gap: spacing.md }}>
            <AppText variant="title">Top spending categories</AppText>

            <AppCard variant="outlined" style={{ gap: spacing.md }}>
              {data.categorySpending.length === 0 ? (
                <AppText color="textSecondary">No expenses this month.</AppText>
              ) : data.categorySpending.slice(0, 5).map(item => (
                <View key={item.category_id} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <AppText
                      color="textSecondary"
                      numberOfLines={1}
                      style={{ flex: 1 }}
                    >
                      {item.category_name}
                    </AppText>

                    <AppText>{money(item.total_amount_minor)}</AppText>
                  </View>

                  <View style={{
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: colors.surfaceVariant,
                  }}>
                    <View style={{
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: item.category_color,
                      width: `${Math.min(100, item.percentage)}%` as `${number}%`,
                    }} />
                  </View>

                  <AppText variant="caption" color="textMuted">
                    {item.percentage.toFixed(1)}% of monthly expenses
                  </AppText>
                </View>
              ))}
            </AppCard>
          </View>

          <View style={{ gap: spacing.md }}>
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <AppText variant="title">Recent transactions</AppText>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.navigate('/transactions')}
              >
                <AppText color="primary">View all</AppText>
              </Pressable>
            </View>

            <AppCard variant="outlined" style={{ gap: spacing.md }}>
              {data.recentTransactions.length === 0 ? (
                <AppText color="textSecondary">No transactions yet.</AppText>
              ) : data.recentTransactions.map(item => (
                <View
                  key={item.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.sm,
                  }}
                >
                  <View style={{
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    backgroundColor: colors.surfaceVariant,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <Ionicons
                      name={item.type === 'income'
                        ? 'arrow-down-outline'
                        : 'arrow-up-outline'}
                      size={20}
                      color={item.type === 'income' ? colors.income : colors.expense}
                    />
                  </View>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText numberOfLines={1}>{item.title}</AppText>

                    <AppText
                      variant="caption"
                      color="textSecondary"
                      numberOfLines={1}
                    >
                      {item.category_name} · {item.transaction_date}
                    </AppText>
                  </View>

                  <AppText color={item.type === 'income' ? 'income' : 'expense'}>
                    {item.type === 'income' ? '+' : '-'}{money(item.amount_minor)}
                  </AppText>
                </View>
              ))}
            </AppCard>
          </View>
        </>
      ) : null}
    </ScreenContainer>
  );
}
