import {
  useCallback,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import AppText from '@/components/ui/AppText';
import AppCard from '@/components/ui/AppCard';
import ScreenContainer from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';

import {
  FinanceBack,
  FinanceButton,
  FinanceField,
  errorMessage,
} from '@/components/finance/FinanceControls';

import {
  loadGoals,
  saveGoal,
  removeGoal,
  parseSavedAmount,
} from '@/services/goalService';

import type { SavingsGoal } from '@/services/goalService';

import {
  parseRupeesToPaise,
  paiseToInput,
  getTodayLocalDate,
} from '@/utils/transactionFormat';

import {
  formatDashboardMoney as money,
} from '@/utils/dashboardMetrics';

function GoalEditor({
  existing,
  onClose,
  onSaved,
}: {
  existing?: SavingsGoal;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors } = useAppTheme();

  const [name, setName] = useState(existing?.name ?? '');

  const [target, setTarget] = useState(
    existing ? paiseToInput(existing.target_minor) : ''
  );

  const [saved, setSaved] = useState(
    existing ? paiseToInput(existing.saved_minor) : '0'
  );

  const [date, setDate] = useState(existing?.target_date ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  async function submit() {
    if (lock.current) return;

    lock.current = true;
    setSaving(true);
    setError(null);

    try {
      await saveGoal({
        name,
        target_minor: parseRupeesToPaise(target),
        saved_minor: parseSavedAmount(saved),
        target_date: date.trim() || null,
      }, existing?.id);

      onSaved();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={() => {
        if (!lock.current) onClose();
      }}
    >
      <SafeAreaView
        style={{ flex: 1, backgroundColor: colors.background }}
      >
        <ScrollView
          contentContainerStyle={{ padding: 20, gap: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          <AppText variant="heading">
            {existing ? 'Edit savings goal' : 'New savings goal'}
          </AppText>

          <FinanceField
            label="Goal name"
            value={name}
            placeholder="e.g. New laptop"
            onChange={setName}
            disabled={saving}
          />

          <FinanceField
            label="Savings target (₹)"
            value={target}
            onChange={setTarget}
            decimal
            maxLength={20}
            disabled={saving}
          />

          <FinanceField
            label="Total amount already saved (₹)"
            value={saved}
            onChange={setSaved}
            decimal
            maxLength={20}
            disabled={saving}
          />

          <FinanceField
            label="Target date (optional)"
            value={date}
            onChange={setDate}
            placeholder="YYYY-MM-DD"
            maxLength={10}
            disabled={saving}
          />

          <AppText variant="caption" color="textSecondary">
            Enter the total saved so far. This tracks your progress
            without moving money or modifying recorded expenses.
          </AppText>

          {error && <AppText color="expense">{error}</AppText>}

          <FinanceButton
            label={saving ? 'Saving...' : 'Save goal'}
            primary
            disabled={saving}
            onPress={() => { void submit(); }}
          />

          <FinanceButton
            label="Cancel"
            disabled={saving}
            onPress={onClose}
          />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export default function GoalsScreen() {
  const { colors, spacing } = useAppTheme();

  const [items, setItems] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editor, setEditor] = useState<SavingsGoal | 'new' | null>(null);

  const request = useRef(0);
  const lock = useRef(false);

  const refresh = useCallback(() => {
    const id = ++request.current;

    setLoading(true);
    setError(null);

    void loadGoals()
      .then(result => {
        if (id === request.current) setItems(result);
      })
      .catch((cause: unknown) => {
        if (id === request.current) setError(errorMessage(cause));
      })
      .finally(() => {
        if (id === request.current) setLoading(false);
      });
  }, []);

  useFocusEffect(useCallback(() => {
    refresh();

    return () => {
      request.current += 1;
    };
  }, [refresh]));

  async function deleteGoal(id: string) {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);

    try {
      await removeGoal(id);
      refresh();
    } catch (cause) {
      Alert.alert('Unable to delete goal', errorMessage(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const completed = items.filter(
    item => item.saved_minor >= item.target_minor
  ).length;

  return (
    <ScreenContainer contentContainerStyle={{ gap: spacing.md }}>
      <FinanceBack />

      <AppText variant="heading">Savings goals</AppText>

      <AppText color="textSecondary">
        Track savings towards your personal targets.
      </AppText>

      <FinanceButton
        label="+ Create savings goal"
        primary
        disabled={busy || loading}
        onPress={() => setEditor('new')}
      />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} />
      ) : error ? (
        <AppCard variant="outlined" style={{ gap: 12 }}>
          <AppText color="expense">{error}</AppText>
          <FinanceButton label="Try again" onPress={refresh} />
        </AppCard>
      ) : (
        <>
          <AppCard style={{
            backgroundColor: colors.primary,
            gap: spacing.sm,
          }}>
            <AppText color="onPrimary">Completed goals</AppText>

            <AppText variant="display" color="onPrimary">
              {completed} / {items.length}
            </AppText>
          </AppCard>

          {items.length === 0 && (
            <AppCard variant="outlined">
              <AppText color="textSecondary">
                Create your first savings goal to track progress.
              </AppText>
            </AppCard>
          )}

          {items.map(item => {
            const complete = item.saved_minor >= item.target_minor;

            const percent = Math.min(
              100,
              item.saved_minor / item.target_minor * 100
            );

            const remaining = Math.max(
              0,
              item.target_minor - item.saved_minor
            );

            const overdue = !complete &&
              !!item.target_date &&
              item.target_date < getTodayLocalDate();

            return (
              <AppCard
                key={item.id}
                variant="outlined"
                style={{ gap: spacing.md }}
              >
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                }}>
                  <Ionicons
                    name={complete ? 'checkmark-circle-outline' : 'flag-outline'}
                    size={26}
                    color={colors.primary}
                  />

                  <AppText variant="title" style={{ flex: 1 }}>
                    {item.name}
                  </AppText>
                </View>

                <AppText
                  variant="heading"
                  color={complete ? 'income' : 'primary'}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {money(item.saved_minor)}
                </AppText>

                <AppText color="textSecondary">
                  Target: {money(item.target_minor)}
                </AppText>

                <View style={{
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: colors.surfaceVariant,
                  overflow: 'hidden',
                }}>
                  <View style={{
                    height: 10,
                    backgroundColor: colors.primary,
                    width: `${percent}%` as `${number}%`,
                  }} />
                </View>

                <AppText
                  color={complete ? 'income' : 'textSecondary'}
                >
                  {complete
                    ? 'Goal achieved!'
                    : percent.toFixed(1) + '% completed'}
                </AppText>

                <AppText>
                  {money(remaining)} remaining
                </AppText>

                {item.target_date && (
                  <AppText color={overdue ? 'expense' : 'textSecondary'}>
                    {overdue ? 'Target date passed: ' : 'Target date: '}
                    {item.target_date}
                  </AppText>
                )}

                <View style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: 8,
                }}>
                  <FinanceButton
                    label="Update savings / Edit"
                    disabled={busy}
                    onPress={() => setEditor(item)}
                  />

                  <FinanceButton
                    label="Delete"
                    danger
                    disabled={busy}
                    onPress={() => {
                      Alert.alert(
                        'Delete savings goal?',
                        'This removes only the goal record. Your actual balance and transactions remain unchanged.',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: () => {
                              void deleteGoal(item.id);
                            },
                          },
                        ]
                      );
                    }}
                  />
                </View>
              </AppCard>
            );
          })}
        </>
      )}

      {editor !== null && (
        <GoalEditor
          key={editor === 'new' ? 'new' : editor.id}
          existing={editor === 'new' ? undefined : editor}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            refresh();
          }}
        />
      )}
    </ScreenContainer>
  );
}
