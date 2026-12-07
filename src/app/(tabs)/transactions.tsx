// Budget Tracker - Transactions Screen

import { useState } from 'react';

import {
  Pressable,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import AppButton from '@/components/ui/AppButton';
import AppCard from '@/components/ui/AppCard';
import AppInput from '@/components/ui/AppInput';
import AppText from '@/components/ui/AppText';
import ScreenContainer from '@/components/ui/ScreenContainer';

import { useAppTheme } from '@/hooks/useAppTheme';

type TransactionFilter =
  | 'all'
  | 'income'
  | 'expense';

const filters: {
  label: string;
  value: TransactionFilter;
}[] = [
  {
    label: 'All',
    value: 'all',
  },
  {
    label: 'Income',
    value: 'income',
  },
  {
    label: 'Expenses',
    value: 'expense',
  },
];

export default function TransactionsScreen() {
  const {
    colors,
    spacing,
    borderRadius,
    layout,
  } = useAppTheme();

  const [searchQuery, setSearchQuery] =
    useState('');

  const [selectedFilter, setSelectedFilter] =
    useState<TransactionFilter>('all');

  // Temporary values until SQLite integration.

  const totalIncome = 0;
  const totalExpenses = 0;
  const transactionCount = 0;

  const formatCurrency = (amount: number) =>
    amount.toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const hasSearch =
    searchQuery.trim().length > 0;

  const emptyTitle = hasSearch
    ? 'No matching transactions'
    : selectedFilter === 'income'
      ? 'No income recorded'
      : selectedFilter === 'expense'
        ? 'No expenses recorded'
        : 'No transactions yet';

  const emptyDescription = hasSearch
    ? 'Try a different search term.'
    : 'Your transaction history will appear here once you start tracking your finances.';

  return (
    <ScreenContainer
      keyboardAvoiding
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
          Transactions
        </AppText>

        <AppText color="textSecondary">
          Track and manage your money
        </AppText>
      </View>

      {/* Financial Summary */}

      <View
        style={{
          flexDirection: 'row',
          gap: spacing.md,
        }}
      >
        {/* Total Income */}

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

        {/* Total Expenses */}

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

      {/* Search and Filters */}

      <View
        style={{
          gap: spacing.md,
        }}
      >
        <AppInput
          placeholder="Search transactions..."
          accessibilityLabel="Search transactions"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          leftIcon={
            <Ionicons
              name="search-outline"
              size={22}
              color={colors.textMuted}
            />
          }
          rightIcon={
            searchQuery.length > 0 ? (
              <Pressable
                onPress={() => setSearchQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={10}
                style={{
                  minWidth:
                    layout.minimumTouchSize,
                  minHeight:
                    layout.minimumTouchSize,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={22}
                  color={colors.textMuted}
                />
              </Pressable>
            ) : undefined
          }
        />

        {/* Transaction Type Filters */}

        <View
          style={{
            flexDirection: 'row',
            gap: spacing.sm,
          }}
        >
          {filters.map((filter) => {
            const isSelected =
              selectedFilter === filter.value;

            return (
              <Pressable
                key={filter.value}
                onPress={() =>
                  setSelectedFilter(filter.value)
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

                  paddingHorizontal: spacing.sm,

                  paddingVertical: spacing.sm,

                  borderRadius: borderRadius.md,

                  borderWidth: 1,

                  borderColor: isSelected
                    ? colors.primary
                    : colors.border,

                  backgroundColor: isSelected
                    ? colors.primary
                    : colors.surface,

                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <AppText
                  variant="label"
                  align="center"
                  color={
                    isSelected
                      ? 'onPrimary'
                      : 'textSecondary'
                  }
                >
                  {filter.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Transaction History */}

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
            Transaction history
          </AppText>

          <AppText
            variant="caption"
            color="textMuted"
          >
            {transactionCount} records
          </AppText>
        </View>

        {/* Empty Transaction State */}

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
              name={
                hasSearch
                  ? 'search-outline'
                  : selectedFilter === 'income'
                    ? 'arrow-down-outline'
                    : selectedFilter === 'expense'
                      ? 'arrow-up-outline'
                      : 'receipt-outline'
              }
              size={36}
              color={colors.textMuted}
            />
          </View>

          <AppText
            variant="subtitle"
            align="center"
          >
            {emptyTitle}
          </AppText>

          <AppText
            color="textSecondary"
            align="center"
          >
            {emptyDescription}
          </AppText>

          {(hasSearch ||
            selectedFilter !== 'all') && (
            <AppButton
              title="Clear filters"
              variant="ghost"
              onPress={() => {
                setSearchQuery('');
                setSelectedFilter('all');
              }}
            />
          )}
        </AppCard>
      </View>

      {/* Add Transaction Button */}

      <View
        style={{
          gap: spacing.sm,
        }}
      >
        <AppButton
          title="Add transaction"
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
          Transaction entry will be available soon.
        </AppText>
      </View>
    </ScreenContainer>
  );
}