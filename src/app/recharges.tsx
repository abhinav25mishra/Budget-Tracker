import { useCallback, useRef, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/hooks/useAppTheme';
import { FinanceButton } from '@/components/finance/FinanceControls';
import RechargeEditor from '@/components/finance/RechargeEditor';
import {
  listRecharges, createRecharge, updateRecharge,
  renewRecharge, deleteRecharge,
  type Recharge, type RechargeInput,
} from '@/services/rechargeService';
import {
  syncRechargeNotifications,
  sendRechargeTestNotification,
} from '@/services/rechargeNotifications';
import { daysUntilExpiry } from '@/utils/rechargeDates';
import { formatTransactionAmount } from '@/utils/transactionFormat';

type EditorState =
  | { mode: 'create' }
  | { mode: 'edit' | 'renew'; existing: Recharge };

export default function RechargeScreen() {
  const { colors } = useAppTheme();
  const [plans, setPlans] = useState<Recharge[]>([]);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [history, setHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const lock = useRef(false);

  const sync = useCallback(async (request = false) => {
    try {
      const result = await syncRechargeNotifications(request);
      setNotice(result.granted
        ? `Notifications enabled · ${result.scheduled} pending`
        : 'Notifications disabled. Tap Enable reminders.');
    } catch {
      setNotice('Unable to schedule reminders. Tap Enable reminders to retry.');
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPlans(await listRecharges());
      await sync();
    } catch {
      setError('Unable to load recharge records.');
    } finally {
      setLoading(false);
    }
  }, [sync]);

  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));

  async function save(input: RechargeInput) {
    if (!editor) throw new Error('No recharge selected.');

    if (editor.mode === 'create') {
      await createRecharge(input);
    } else if (editor.mode === 'edit') {
      await updateRecharge(editor.existing.id, input);
    } else {
      await renewRecharge(editor.existing.id, input);
    }

    setEditor(null);
    await refresh();
  }

  async function runAction(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function remove(plan: Recharge) {
    Alert.alert('Delete recharge?', `Remove ${plan.name} from the tracker?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => {
          void runAction(async () => {
            await deleteRecharge(plan.id);
            await refresh();
          });
        },
      },
    ]);
  }

  const visible = plans.filter(p =>
    history ? p.status === 'renewed' : p.status === 'active'
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }}>
        <FinanceButton label="Back" onPress={() => router.back()} />

        <Text style={{
          color: colors.text, fontSize: 28, fontWeight: '700',
        }}>
          Recharge Tracker
        </Text>

        <FinanceButton label="+ Add recharge" primary
          disabled={busy || loading}
          onPress={() => setEditor({ mode: 'create' })} />

        <Text style={{ color: colors.textMuted }}>{notice}</Text>

        <FinanceButton label="Enable / refresh reminders"
          disabled={busy || loading}
          onPress={() => { void runAction(() => sync(true)); }} />

        <FinanceButton label="Send test notification"
          disabled={busy || loading}
          onPress={() => {
            void runAction(async () => {
              await sendRechargeTestNotification();
              await sync();
              Alert.alert('Test scheduled', 'Check notifications in about 10 seconds.');
            });
          }} />

        <FinanceButton
          label={history ? 'Show current plans' : 'Show renewal history'}
          disabled={busy}
          onPress={() => setHistory(v => !v)} />

        {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
        {loading && <Text style={{ color: colors.text }}>Loading...</Text>}

        {!loading && visible.length === 0 && (
          <Text style={{ color: colors.textMuted }}>
            {history ? 'No renewal history yet.' : 'No recharge plans yet.'}
          </Text>
        )}

        {visible.map(plan => {
          const days = daysUntilExpiry(plan.expiry_date);
          const status = plan.status === 'renewed' ? 'Renewed'
            : days < 0 ? 'Expired'
            : days === 0 ? 'Expires today' : `${days} days remaining`;

          return (
            <View key={plan.id} style={{
              padding: 18,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              borderRadius: 16,
              gap: 10,
            }}>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }}>
                {plan.name}
              </Text>
              <Text style={{ color: colors.primary, fontSize: 24, fontWeight: '700' }}>
                {formatTransactionAmount(plan.amount_minor)}
              </Text>
              <Text style={{
                color: days <= 3 && plan.status === 'active'
                  ? colors.error : colors.text,
                fontWeight: '600',
              }}>
                {status}
              </Text>

              <Text style={{ color: colors.textMuted }}>
                Recharged: {plan.recharge_date}
              </Text>
              <Text style={{ color: colors.textMuted }}>
                Expiry: {plan.expiry_date}
              </Text>
              <Text style={{ color: colors.textMuted }}>
                Validity: {plan.validity_days} days
              </Text>
              {plan.status === 'active' && (
                <>
                  <FinanceButton label="Edit" disabled={busy}
                    onPress={() => setEditor({ mode: 'edit', existing: plan })} />
                  <FinanceButton label="Renew" disabled={busy}
                    onPress={() => setEditor({ mode: 'renew', existing: plan })} />
                </>
              )}
              <FinanceButton label="Delete" disabled={busy}
                onPress={() => remove(plan)} />
            </View>
          );
        })}
      </ScrollView>

      {editor && (
        <RechargeEditor
          mode={editor.mode}
          existing={'existing' in editor ? editor.existing : undefined}
          onClose={() => setEditor(null)}
          onSave={save}
        />
      )}
    </SafeAreaView>
  );
}
