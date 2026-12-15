import { useRef, useState } from 'react';
import { Modal, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '@/hooks/useAppTheme';
import { FinanceButton } from '@/components/finance/FinanceControls';
import type { Recharge, RechargeInput, ReminderDays } from '@/services/rechargeService';
import { addRechargeDays, todayRechargeDate } from '@/utils/rechargeDates';
import { parseRupeesToPaise, paiseToInput } from '@/utils/transactionFormat';

interface Props {
  existing?: Recharge;
  mode: 'create' | 'edit' | 'renew';
  onClose: () => void;
  onSave: (input: RechargeInput) => Promise<void>;
}

export default function RechargeEditor({
  existing, mode, onClose, onSave,
}: Props) {
  const { colors } = useAppTheme();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(
    existing ? paiseToInput(existing.amount_minor) : ''
  );
  const [date, setDate] = useState(
    mode === 'edit' && existing
      ? existing.recharge_date : todayRechargeDate()
  );
  const [expiry, setExpiry] = useState(
    mode === 'edit' ? existing?.expiry_date ?? '' : ''
  );
  const [validity, setValidity] = useState(
    String(existing?.validity_days ?? 28)
  );
  const [reminder, setReminder] = useState<ReminderDays>(
    existing?.reminder_days ?? 3
  );

  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await onSave({
        name,
        amount_minor: parseRupeesToPaise(amount),
        recharge_date: date,
        expiry_date: expiry,
        validity_days: Number(validity),
        reminder_days: reminder,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function field(
    label: string,
    value: string,
    change: (v: string) => void,
    keyboard: 'default' | 'decimal-pad' | 'number-pad' = 'default'
  ) {
    return (
      <View style={{ gap: 6 }}>
        <Text style={{ color: colors.text }}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={change}
          keyboardType={keyboard}
          editable={!busy}
          style={{
            padding: 14,
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: 12,
          }}
        />
      </View>
    );
  }

  return (
    <Modal visible animationType="slide"
      onRequestClose={() => { if (!busy) onClose(); }}>
      <SafeAreaView style={{
        flex: 1, backgroundColor: colors.background,
      }}>
        <ScrollView keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, gap: 14 }}>
          <Text style={{
            color: colors.text, fontSize: 26, fontWeight: '700',
          }}>
            {mode === 'renew' ? 'Renew recharge' :
              mode === 'edit' ? 'Edit recharge' : 'Add recharge'}
          </Text>

          {field('Recharge name', name, setName)}
          {field('Amount paid (₹)', amount, setAmount, 'decimal-pad')}
          {field('Recharge date (YYYY-MM-DD)', date, setDate)}
          {field('Validity in days', validity, setValidity, 'number-pad')}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[28, 30, 84, 90].map(d => (
              <FinanceButton key={d} label={`${d} days`}
                primary={validity === String(d)}
                disabled={busy}
                onPress={() => setValidity(String(d))} />
            ))}
          </View>

          {field('Expiry date (YYYY-MM-DD)', expiry, setExpiry)}
          <FinanceButton
            label="Calculate estimated expiry"
            disabled={busy}
            onPress={() => {
              try {
                const days = Number(validity);
                if (days < 1 || days > 3660) throw new Error('Invalid validity.');
                setExpiry(addRechargeDays(date, days));
                setError('');
              } catch {
                setError('Enter a valid recharge date and tenure.');
              }
            }}
          />
          <Text style={{ color: colors.text }}>
            Confirm the actual expiry date. Remind me at 9 AM:
          </Text>
          {([0, 1, 3, 7] as const).map(d => (
            <FinanceButton key={d}
              label={d === 0 ? 'Expiry day' : `${d} days before`}
              primary={reminder === d}
              disabled={busy}
              onPress={() => setReminder(d)} />
          ))}
          {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
          <FinanceButton label={busy ? 'Saving...' : 'Save recharge'}
            primary disabled={busy}
            onPress={() => { void submit(); }} />
          <FinanceButton label="Cancel" disabled={busy} onPress={onClose} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
