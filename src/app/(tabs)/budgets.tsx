import { useCallback, useRef, useState } from 'react';

import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

import AppCard from '@/components/ui/AppCard';
import AppText from '@/components/ui/AppText';
import ScreenContainer from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';

import {
  loadBudgetMonth,
  saveBudget,
  setBudgetActive,
  deleteBudget,
} from '@/services/budgetService';

import type {
  BudgetDetails,
  BudgetMonthSnapshot,
} from '@/services/budgetService';

import {
  localBudgetDate,
  monthBounds,
  shiftBudgetMonth,
} from '@/utils/budgetMath';

import {
  formatDashboardMoney as money,
} from '@/utils/dashboardMetrics';

import {
  parseRupeesToPaise,
  paiseToInput,
} from '@/utils/transactionFormat';

function Action({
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
      disabled={disabled}
      onPress={onPress}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 11,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: primary ? colors.primary : colors.border,
        backgroundColor: primary ? colors.primary : colors.surface,
        opacity: disabled ? 0.5 : 1,
        alignItems: 'center',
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

function BudgetEditor({
  existing,
  month,
  categories,
  onClose,
  onSaved,
}: {
  existing?: BudgetDetails;
  month: string;
  categories: BudgetMonthSnapshot['categories'];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors } = useAppTheme();

  const [name, setName] = useState(existing?.name ?? '');

  const [category, setCategory] = useState<string | null>(
    existing?.category_id ?? null
  );

  const [limit, setLimit] = useState(
    existing ? paiseToInput(existing.limit_minor) : ''
  );

  const [threshold, setThreshold] = useState(
    String(existing?.alert_threshold ?? 80)
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputStyle = {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: 12,
    color: colors.text,
    minHeight: 48,
    paddingHorizontal: 12,
    fontSize: 16,
  };

  async function submit() {
    if (saving) return;

    setSaving(true);
    setError(null);

    try {
      if (!/^\d{1,3}$/.test(threshold.trim())) {
        throw new Error(
          'Alert threshold must be a whole number from 1 to 100.'
        );
      }

      await saveBudget(
        {
          name,
          month,
          category_id: category,
          limit_minor: parseRupeesToPaise(limit),
          alert_threshold: Number(threshold),
        },
        existing?.id
      );

      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : String(cause)
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <SafeAreaView
        style={{ flex: 1, backgroundColor: colors.background }}
      >
        <ScrollView
          contentContainerStyle={{ padding: 20, gap: 14 }}
          keyboardShouldPersistTaps="handled"
        >
          <AppText variant="heading">
            {existing ? 'Edit budget' : 'New budget'}
          </AppText>

          <AppText color="textSecondary">
            {monthBounds(month).label}
          </AppText>

          <AppText variant="subtitle">Budget type</AppText>

          {existing ? (
            <AppText>
              {existing.category_name ?? 'Overall monthly budget'}
            </AppText>
          ) : (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <Action
                label="Overall budget"
                primary={category === null}
                disabled={saving}
                onPress={() => setCategory(null)}
              />

              {categories.map(item => (
                <Action
                  key={item.id}
                  label={item.name}
                  primary={category === item.id}
                  disabled={saving}
                  onPress={() => setCategory(item.id)}
                />
              ))}
            </View>
          )}

          <AppText variant="subtitle">Budget name</AppText>

          <TextInput
            value={name}
            onChangeText={setName}
            editable={!saving}
            placeholder="e.g. Monthly essentials"
            placeholderTextColor={colors.textMuted}
            maxLength={100}
            style={inputStyle}
          />

          <AppText variant="subtitle">
            Monthly limit (₹)
          </AppText>

          <TextInput
            value={limit}
            onChangeText={setLimit}
            editable={!saving}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            maxLength={20}
            style={inputStyle}
          />

          <AppText variant="subtitle">
            Warning threshold (%)
          </AppText>

          <TextInput
            value={threshold}
            onChangeText={setThreshold}
            editable={!saving}
            keyboardType="number-pad"
            placeholder="80"
            placeholderTextColor={colors.textMuted}
            maxLength={3}
            style={inputStyle}
          />

          <AppText variant="caption" color="textSecondary">
            Show an in-app warning when this percentage
            of the limit is spent.
          </AppText>

          {error && <AppText color="expense">{error}</AppText>}

          <Action
            label={saving ? 'Saving...' : 'Save budget'}
            primary
            disabled={saving}
            onPress={() => { void submit(); }}
          />

          <Action
            label="Cancel"
            disabled={saving}
            onPress={onClose}
          />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export default function BudgetsScreen() {
  const { colors, spacing } = useAppTheme();

  const [month, setMonth] = useState(
    () => localBudgetDate().slice(0, 7)
  );

  const [data, setData] = useState<BudgetMonthSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editor, setEditor] = useState<
    BudgetDetails | 'new' | null
  >(null);

  const [busy, setBusy] = useState(false);

  const request = useRef(0);

  const refresh = useCallback(() => {
    const id = ++request.current;

    setLoading(true);
    setError(null);

    void loadBudgetMonth(month)
      .then(snapshot => {
        if (id === request.current) {
          setData(snapshot);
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

  useFocusEffect(
    useCallback(() => {
      refresh();

      return () => {
        request.current += 1;
      };
    }, [refresh])
  );

  async function mutate(operation: () => Promise<void>) {
    if (busy) return;

    setBusy(true);

    try {
      await operation();
      refresh();
    } catch (cause) {
      Alert.alert(
        'Unable to update budget',
        cause instanceof Error ? cause.message : String(cause)
      );
    } finally {
      setBusy(false);
    }
  }

  const alerts = data?.budgets.filter(
    item => item.is_active && item.status !== 'safe'
  ).length ?? 0;

  return (
    <ScreenContainer
      contentContainerStyle={{ gap: spacing.md }}
    >
      <AppText variant="heading">Budgets</AppText>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <Action
          label="Previous"
          disabled={busy}
          onPress={() => setMonth(
            value => shiftBudgetMonth(value, -1)
          )}
        />

        <AppText variant="subtitle">
          {monthBounds(month).label}
        </AppText>

        <Action
          label="Next"
          disabled={busy}
          onPress={() => setMonth(
            value => shiftBudgetMonth(value, 1)
          )}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} size="large" />
      ) : error ? (
        <AppCard variant="outlined" style={{ gap: spacing.sm }}>
          <AppText color="expense">{error}</AppText>
          <Action label="Try again" onPress={refresh} />
        </AppCard>
      ) : data && data.month === month ? (
        <>
          <AppCard
            variant="outlined"
            style={{ gap: spacing.sm }}
          >
            <AppText color="textSecondary">
              Total monthly expenses
            </AppText>

            <AppText
              variant="heading"
              color="expense"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {money(data.totalSpent)}
            </AppText>

            {alerts > 0 && (
              <AppText color="expense">
                {alerts} active budget(s) need attention.
              </AppText>
            )}

            {!data.budgets.some(
              item => item.is_active && item.category_id === null
            ) && (
              <AppText variant="caption" color="textSecondary">
                Set an overall budget to enable the daily
                spending estimate for this month.
              </AppText>
            )}
          </AppCard>

          <Action
            label="+ Create budget"
            primary
            disabled={busy}
            onPress={() => setEditor('new')}
          />

          {data.budgets.length === 0 && (
            <AppCard variant="outlined">
              <AppText color="textSecondary">
                No budgets for this month.
              </AppText>
            </AppCard>
          )}

          {data.budgets.map(item => {
            const warning =
              item.is_active && item.status !== 'safe';

            const label =
              !item.is_active ? 'Paused'
              : item.status === 'exceeded' ? 'Over budget'
              : item.status === 'limit_reached' ? 'Limit reached'
              : item.status === 'warning' ? 'Near limit'
              : 'Within budget';

            return (
              <AppCard
                key={item.id}
                variant="outlined"
                style={{ gap: spacing.sm }}
              >
                <AppText variant="title">
                  {item.name}
                </AppText>

                <AppText variant="caption" color="textSecondary">
                  {item.category_name ?? 'Overall budget'}
                </AppText>

                <AppText
                  color={
                    warning ? 'expense'
                    : item.is_active ? 'income'
                    : 'textMuted'
                  }
                >
                  {label}
                </AppText>

                <AppText>
                  {money(item.spent_minor)} / {money(item.limit_minor)}
                </AppText>

                <View
                  style={{
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: colors.surfaceVariant,
                  }}
                >
                  <View
                    style={{
                      height: 10,
                      borderRadius: 5,
                      backgroundColor:
                        warning ? colors.expense : colors.primary,
                      width: `${Math.min(
                        100,
                        item.usage_percentage
                      )}%` as `${number}%`,
                    }}
                  />
                </View>

                <AppText variant="caption" color="textSecondary">
                  {item.usage_percentage.toFixed(1)}% used
                  {' · '}
                  Warning at {item.alert_threshold}%
                </AppText>

                <AppText
                  color={
                    item.remaining_minor < 0
                      ? 'expense'
                      : 'textSecondary'
                  }
                >
                  {item.remaining_minor < 0
                    ? 'Over by ' + money(-item.remaining_minor)
                    : money(item.remaining_minor) + ' remaining'}
                </AppText>

                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <Action
                    label="Edit"
                    disabled={busy}
                    onPress={() => setEditor(item)}
                  />

                  <Action
                    label={item.is_active ? 'Pause' : 'Resume'}
                    disabled={busy}
                    onPress={() => {
                      void mutate(() =>
                        setBudgetActive(item.id, !item.is_active)
                      );
                    }}
                  />

                  <Action
                    label="Delete"
                    danger
                    disabled={busy}
                    onPress={() =>
                      Alert.alert(
                        'Delete budget?',
                        'Only the budget will be removed. ' +
                        'Transactions remain unchanged.',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: () => {
                              void mutate(() => deleteBudget(item.id));
                            },
                          },
                        ]
                      )
                    }
                  />
                </View>
              </AppCard>
            );
          })}

          {editor !== null && (
            <BudgetEditor
              key={editor === 'new' ? 'new' : editor.id}
              existing={editor === 'new' ? undefined : editor}
              month={month}
              categories={data.categories}
              onClose={() => setEditor(null)}
              onSaved={() => {
                setEditor(null);
                refresh();
              }}
            />
          )}
        </>
      ) : null}
    </ScreenContainer>
  );
}
