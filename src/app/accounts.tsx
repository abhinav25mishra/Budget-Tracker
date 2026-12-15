import {
  useCallback,
  useRef,
  useState,
} from 'react';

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
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import AppText from '@/components/ui/AppText';
import AppCard from '@/components/ui/AppCard';
import ScreenContainer from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';

import {
  ACCOUNT_TYPES,
  loadAccountWorkspace,
  saveAccount,
  changeAccountArchive,
  removeAccount,
  setDefaultAccount,
  parseOpeningBalance,
  saveTransfer,
  removeTransfer,
} from '@/services/accountService';

import type {
  AccountWorkspace,
  TransferDetails,
} from '@/services/accountService';

import type {
  AccountType,
  AccountWithBalance,
} from '@/types/finance';

import {
  parseRupeesToPaise,
  paiseToInput,
  getTodayLocalDate,
} from '@/utils/transactionFormat';

import {
  formatDashboardMoney as money,
} from '@/utils/dashboardMetrics';

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function Button({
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
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderWidth: 1,
        borderRadius: 12,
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

function Field({
  label,
  value,
  onChange,
  placeholder,
  decimal = false,
  disabled = false,
  maxLength = 100,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  decimal?: boolean;
  disabled?: boolean;
  maxLength?: number;
}) {
  const { colors } = useAppTheme();

  return (
    <View style={{ gap: 8 }}>
      <AppText variant="subtitle">{label}</AppText>

      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        editable={!disabled}
        maxLength={maxLength}
        keyboardType={decimal ? 'decimal-pad' : 'default'}
        style={{
          minHeight: 48,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          color: colors.text,
          fontSize: 16,
          paddingHorizontal: 12,
        }}
      />
    </View>
  );
}

function AccountEditor({
  existing,
  onClose,
  onSaved,
}: {
  existing?: AccountWithBalance;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors } = useAppTheme();

  const [name, setName] = useState(existing?.name ?? '');

  const [type, setType] = useState<AccountType>(
    existing?.type ?? 'bank'
  );

  const [opening, setOpening] = useState(
    existing ? paiseToInput(existing.opening_balance_minor) : '0'
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  async function submit() {
    if (lock.current) return;

    lock.current = true;
    setSaving(true);
    setError(null);

    try {
      await saveAccount({
        name,
        type,
        opening_balance_minor: parseOpeningBalance(opening),
      }, existing?.id);

      onSaved();
    } catch (cause) {
      setError(message(cause));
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
            {existing ? 'Edit account' : 'New account'}
          </AppText>

          <Field
            label="Account name"
            value={name}
            onChange={setName}
            placeholder="e.g. Savings account"
            disabled={saving}
          />

          <AppText variant="subtitle">Account type</AppText>

          <View style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
          }}>
            {ACCOUNT_TYPES.map(item => (
              <Button
                key={item.value}
                label={item.label}
                primary={type === item.value}
                disabled={saving}
                onPress={() => setType(item.value)}
              />
            ))}
          </View>

          <Field
            label="Opening balance (₹)"
            value={opening}
            onChange={setOpening}
            placeholder="0.00"
            maxLength={21}
            disabled={saving}
          />

          <AppText variant="caption" color="textSecondary">
            Enter the balance before your recorded transactions.
            Negative balances represent money owed.
            Editing the opening balance changes the calculated balance.
          </AppText>

          {error && <AppText color="expense">{error}</AppText>}

          <Button
            label={saving ? 'Saving...' : 'Save account'}
            primary
            disabled={saving}
            onPress={() => { void submit(); }}
          />

          <Button
            label="Cancel"
            disabled={saving}
            onPress={onClose}
          />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function TransferEditor({
  accounts,
  existing,
  defaultId,
  onClose,
  onSaved,
}: {
  accounts: AccountWithBalance[];
  existing?: TransferDetails;
  defaultId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors } = useAppTheme();

  const active = accounts.filter(item => !item.is_archived);

  const initialFrom = active.find(item => item.id === defaultId)?.id
    ?? active[0]?.id
    ?? '';

  const [from, setFrom] = useState(
    existing?.from_account_id ?? initialFrom
  );

  const [to, setTo] = useState(
    existing?.to_account_id ??
    active.find(item => item.id !== initialFrom)?.id ??
    ''
  );

  const [amount, setAmount] = useState(
    existing ? paiseToInput(existing.amount_minor) : ''
  );

  const [date, setDate] = useState(
    existing?.transfer_date ?? getTodayLocalDate()
  );

  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  async function submit() {
    if (lock.current) return;

    lock.current = true;
    setSaving(true);
    setError(null);

    try {
      await saveTransfer({
        from_account_id: from,
        to_account_id: to,
        amount_minor: parseRupeesToPaise(amount),
        transfer_date: date.trim(),
        note: note.trim() || null,
      }, existing?.id);

      onSaved();
    } catch (cause) {
      setError(message(cause));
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
            {existing ? 'Edit transfer' : 'New transfer'}
          </AppText>

          <AppText color="textSecondary">
            Record money moved between your own accounts.
            This does not initiate a real bank transfer.
          </AppText>

          <AppText variant="subtitle">From account</AppText>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {accounts.filter(
              item => !item.is_archived ||
                item.id === existing?.from_account_id
            ).map(item => (
              <Button
                key={item.id}
                label={item.name + (item.is_archived ? ' (archived)' : '')}
                primary={item.id === from}
                disabled={saving}
                onPress={() => {
                  setFrom(item.id);
                  if (item.id === to) setTo('');
                }}
              />
            ))}
          </View>

          <AppText variant="subtitle">To account</AppText>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {accounts.filter(
              item => item.id !== from && (
                !item.is_archived || item.id === existing?.to_account_id
              )
            ).map(item => (
              <Button
                key={item.id}
                label={item.name + (item.is_archived ? ' (archived)' : '')}
                primary={item.id === to}
                disabled={saving}
                onPress={() => setTo(item.id)}
              />
            ))}
          </View>

          <Field
            label="Transfer amount (₹)"
            value={amount}
            onChange={setAmount}
            placeholder="0.00"
            decimal
            maxLength={20}
            disabled={saving}
          />

          <Field
            label="Transfer date"
            value={date}
            onChange={setDate}
            placeholder="YYYY-MM-DD"
            maxLength={10}
            disabled={saving}
          />

          <Field
            label="Note (optional)"
            value={note}
            onChange={setNote}
            maxLength={500}
            disabled={saving}
          />

          <AppText variant="caption" color="textSecondary">
            Transfers change individual account balances,
            but not your combined balance, income or expenses.
            Record actual movements only. Account balances can become negative.
          </AppText>

          {error && <AppText color="expense">{error}</AppText>}

          <Button
            label={saving ? 'Saving...' : 'Save transfer'}
            primary
            disabled={saving}
            onPress={() => { void submit(); }}
          />

          <Button
            label="Cancel"
            disabled={saving}
            onPress={onClose}
          />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export default function AccountsScreen() {
  const { colors, spacing } = useAppTheme();

  const [section, setSection] = useState<'accounts' | 'transfers'>(
    'accounts'
  );

  const [data, setData] = useState<AccountWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [accountEditor, setAccountEditor] = useState<
    AccountWithBalance | 'new' | null
  >(null);

  const [transferEditor, setTransferEditor] = useState<
    TransferDetails | 'new' | null
  >(null);

  const [showArchived, setShowArchived] = useState(false);

  const request = useRef(0);
  const lock = useRef(false);

  const refresh = useCallback(() => {
    const id = ++request.current;

    setLoading(true);
    setError(null);

    void loadAccountWorkspace()
      .then(result => {
        if (id === request.current) setData(result);
      })
      .catch((cause: unknown) => {
        if (id === request.current) setError(message(cause));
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

  async function mutate(operation: () => Promise<void>) {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);

    try {
      await operation();
      refresh();
    } catch (cause) {
      Alert.alert('Unable to save change', message(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function confirmDeleteAccount(account: AccountWithBalance) {
    Alert.alert(
      'Delete account?',
      'Only unused accounts with zero opening balances can be deleted. ' +
      'Accounts with financial history are protected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void mutate(() => removeAccount(account.id));
          },
        },
      ]
    );
  }

  function confirmDeleteTransfer(transfer: TransferDetails) {
    Alert.alert(
      'Delete transfer?',
      'Deleting this record reverses its effect on the two recorded balances.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void mutate(() => removeTransfer(transfer.id));
          },
        },
      ]
    );
  }

  return (
    <ScreenContainer
      contentContainerStyle={{ gap: spacing.md }}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/more');
        }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        <Ionicons
          name="arrow-back-outline"
          color={colors.primary}
          size={23}
        />
        <AppText color="primary">Back</AppText>
      </Pressable>

      <AppText variant="heading">Accounts & transfers</AppText>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button
            label="Accounts"
            primary={section === 'accounts'}
            disabled={busy}
            onPress={() => setSection('accounts')}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Button
            label="Transfers"
            primary={section === 'transfers'}
            disabled={busy}
            onPress={() => setSection('transfers')}
          />
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} />
      ) : error ? (
        <AppCard variant="outlined" style={{ gap: 12 }}>
          <AppText color="expense">{error}</AppText>
          <Button label="Try again" onPress={refresh} />
        </AppCard>
      ) : data ? (
        <>
          <AppCard style={{ backgroundColor: colors.primary, gap: 12 }}>
            <AppText color="onPrimary">Combined balance</AppText>

            <AppText
              variant="display"
              color="onPrimary"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {money(data.total)}
            </AppText>

            <AppText variant="caption" color="onPrimary">
              Includes archived accounts and recorded transfers
            </AppText>
          </AppCard>

          {section === 'accounts' ? (
            <>
              <Button
                label="+ Create account"
                primary
                disabled={busy}
                onPress={() => setAccountEditor('new')}
              />

              <Button
                label={showArchived ? 'Hide archived accounts' : 'Show archived accounts'}
                disabled={busy}
                onPress={() => setShowArchived(value => !value)}
              />

              {data.accounts.filter(
                account => showArchived || !account.is_archived
              ).map(account => (
                <AppCard
                  key={account.id}
                  variant="outlined"
                  style={{ gap: spacing.sm }}
                >
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                  }}>
                    <View style={{
                      backgroundColor: colors.surfaceVariant,
                      padding: 12,
                      borderRadius: 12,
                    }}>
                      <Ionicons
                        name="wallet-outline"
                        size={24}
                        color={account.color}
                      />
                    </View>

                    <View style={{ flex: 1 }}>
                      <AppText variant="title">{account.name}</AppText>

                      <AppText variant="caption" color="textSecondary">
                        {ACCOUNT_TYPES.find(
                          item => item.value === account.type
                        )?.label ?? account.type}
                      </AppText>
                    </View>
                  </View>

                  {account.id === data.defaultAccountId && (
                    <AppText color="primary">Default account</AppText>
                  )}

                  {account.is_archived && (
                    <AppText color="textMuted">Archived</AppText>
                  )}

                  <AppText
                    variant="heading"
                    color={account.balance_minor < 0 ? 'expense' : 'primary'}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {money(account.balance_minor)}
                  </AppText>

                  <AppText variant="caption" color="textSecondary">
                    Opening balance: {money(account.opening_balance_minor)}
                  </AppText>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <Button
                      label="Edit"
                      disabled={busy}
                      onPress={() => setAccountEditor(account)}
                    />

                    {!account.is_archived &&
                      account.id !== data.defaultAccountId && (
                        <Button
                          label="Set default"
                          disabled={busy}
                          onPress={() => {
                            void mutate(() => setDefaultAccount(account.id));
                          }}
                        />
                      )}

                    <Button
                      label={account.is_archived ? 'Restore' : 'Archive'}
                      disabled={busy || account.id === data.defaultAccountId}
                      onPress={() => {
                        void mutate(() =>
                          changeAccountArchive(account.id, !account.is_archived)
                        );
                      }}
                    />

                    <Button
                      label="Delete"
                      danger
                      disabled={busy || account.id === data.defaultAccountId}
                      onPress={() => confirmDeleteAccount(account)}
                    />
                  </View>
                </AppCard>
              ))}
            </>
          ) : (
            <>
              <Button
                label="+ Record transfer"
                primary
                disabled={
                  busy ||
                  data.accounts.filter(item => !item.is_archived).length < 2
                }
                onPress={() => setTransferEditor('new')}
              />

              {data.accounts.filter(item => !item.is_archived).length < 2 && (
                <AppText color="textSecondary">
                  Create at least two active accounts to record transfers.
                </AppText>
              )}

              {data.transfers.length === 0 && (
                <AppCard variant="outlined">
                  <AppText color="textSecondary">
                    No transfers recorded yet.
                  </AppText>
                </AppCard>
              )}

              {data.transfers.map(transfer => (
                <AppCard
                  key={transfer.id}
                  variant="outlined"
                  style={{ gap: spacing.sm }}
                >
                  <AppText variant="subtitle">
                    {transfer.from_name} → {transfer.to_name}
                  </AppText>

                  <AppText variant="heading" color="primary">
                    {money(transfer.amount_minor)}
                  </AppText>

                  <AppText variant="caption" color="textSecondary">
                    {transfer.transfer_date}
                  </AppText>

                  {transfer.note && (
                    <AppText>{transfer.note}</AppText>
                  )}

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <Button
                      label="Edit"
                      disabled={busy}
                      onPress={() => setTransferEditor(transfer)}
                    />

                    <Button
                      label="Delete"
                      danger
                      disabled={busy}
                      onPress={() => confirmDeleteTransfer(transfer)}
                    />
                  </View>
                </AppCard>
              ))}
            </>
          )}

          {accountEditor !== null && (
            <AccountEditor
              key={accountEditor === 'new' ? 'new' : accountEditor.id}
              existing={accountEditor === 'new' ? undefined : accountEditor}
              onClose={() => setAccountEditor(null)}
              onSaved={() => {
                setAccountEditor(null);
                refresh();
              }}
            />
          )}

          {transferEditor !== null && (
            <TransferEditor
              key={transferEditor === 'new' ? 'new' : transferEditor.id}
              existing={transferEditor === 'new' ? undefined : transferEditor}
              accounts={data.accounts}
              defaultId={data.defaultAccountId}
              onClose={() => setTransferEditor(null)}
              onSaved={() => {
                setTransferEditor(null);
                refresh();
              }}
            />
          )}
        </>
      ) : null}
    </ScreenContainer>
  );
}
