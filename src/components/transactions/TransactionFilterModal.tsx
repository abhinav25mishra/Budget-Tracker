import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/hooks/useAppTheme';
import { loadTransactionFilterOptions } from '@/services/transactionService';
import type {
  Account,
  Category,
  PaymentMethod,
  TransactionFilters,
  TransactionMood,
  TransactionSortBy,
} from '@/types/finance';
import {
  paiseToInput,
  parseRupeesToPaise,
} from '@/utils/transactionFormat';

const PAYMENT_OPTIONS: readonly PaymentMethod[] = [
  'cash', 'upi', 'debit_card', 'credit_card',
  'bank_transfer', 'wallet', 'cheque', 'other',
];

const MOOD_OPTIONS: readonly TransactionMood[] = [
  'happy', 'sad', 'stressed', 'excited', 'bored', 'neutral',
];

const SORT_OPTIONS: {
  label: string;
  by: TransactionSortBy;
  order: 'asc' | 'desc';
}[] = [
  { label: 'Newest first', by: 'date', order: 'desc' },
  { label: 'Oldest first', by: 'date', order: 'asc' },
  { label: 'Highest amount', by: 'amount', order: 'desc' },
  { label: 'Lowest amount', by: 'amount', order: 'asc' },
  { label: 'Title A-Z', by: 'title', order: 'asc' },
  { label: 'Title Z-A', by: 'title', order: 'desc' },
  { label: 'Recently added', by: 'created_at', order: 'desc' },
  { label: 'Earliest added', by: 'created_at', order: 'asc' },
];

export function describeSort(filters: TransactionFilters): string {
  return SORT_OPTIONS.find(option =>
    option.by === (filters.sort_by ?? 'date') &&
    option.order === (filters.sort_order ?? 'desc')
  )?.label ?? 'Newest first';
}

export function countAdvancedFilters(filters: TransactionFilters): number {
  return [
    filters.account_id,
    filters.category_id,
    filters.payment_method,
    filters.mood,
    filters.start_date,
    filters.end_date,
    filters.minimum_amount_minor,
    filters.maximum_amount_minor,
  ].filter(value => value !== undefined).length;
}

function labelFor(value: string): string {
  return value === 'upi'
    ? 'UPI'
    : value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, ' ');
}

function optionalDate(value: string, label: string): string | undefined {
  const date = value.trim();
  if (!date) return undefined;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(label + ' must use YYYY-MM-DD.');
  }

  const [year, month, day] = date.split('-').map(Number);
  const leap = year % 4 === 0 &&
    (year % 100 !== 0 || year % 400 === 0);

  const days = [
    31, leap ? 29 : 28, 31, 30, 31, 30,
    31, 31, 30, 31, 30, 31,
  ];

  if (
    year < 1 || month < 1 || month > 12 ||
    day < 1 || day > days[month - 1]
  ) {
    throw new Error(label + ' is not a valid calendar date.');
  }

  return date;
}

function optionalAmount(value: string): number | undefined {
  const amount = value.trim();
  if (!amount) return undefined;

  if (amount.length <= 20 && /^0+(?:\.0{1,2})?$/.test(amount)) {
    return 0;
  }

  return parseRupeesToPaise(amount);
}

function amountText(value: number | undefined): string {
  return value === undefined ? '' : paiseToInput(value);
}

function Chip({ label, selected, onPress }: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      <Text style={{
        color: selected ? '#FFFFFF' : colors.text,
        fontWeight: '600',
      }}>
        {label}
      </Text>
    </Pressable>
  );
}

interface Props {
  filters: TransactionFilters;
  onApply: (filters: TransactionFilters) => void;
  onClose: () => void;
}

export default function TransactionFilterModal({
  filters, onApply, onClose,
}: Props) {
  const { colors } = useAppTheme();

  const [draft, setDraft] = useState<TransactionFilters>({ ...filters });
  const [start, setStart] = useState(filters.start_date ?? '');
  const [end, setEnd] = useState(filters.end_date ?? '');
  const [minimum, setMinimum] = useState(amountText(filters.minimum_amount_minor));
  const [maximum, setMaximum] = useState(amountText(filters.maximum_amount_minor));
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void loadTransactionFilterOptions()
      .then(result => {
        if (active) {
          setAccounts(result.accounts);
          setCategories(result.categories);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setLookupError(
            cause instanceof Error ? cause.message : String(cause)
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  function reset() {
    setDraft({
      search: filters.search,
      type: filters.type,
      limit: filters.limit,
      offset: 0,
      sort_by: 'date',
      sort_order: 'desc',
    });

    setStart('');
    setEnd('');
    setMinimum('');
    setMaximum('');
    setError(null);
  }

  function apply() {
    try {
      const startDate = optionalDate(start, 'Start date');
      const endDate = optionalDate(end, 'End date');

      if (startDate && endDate && startDate > endDate) {
        throw new Error('Start date must be on or before the end date.');
      }

      const min = optionalAmount(minimum);
      const max = optionalAmount(maximum);

      if (min !== undefined && max !== undefined && min > max) {
        throw new Error('Minimum amount must not exceed maximum amount.');
      }

      onApply({
        ...draft,
        start_date: startDate,
        end_date: endDate,
        minimum_amount_minor: min,
        maximum_amount_minor: max,
        offset: 0,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  const inputStyle = [styles.input, {
    color: colors.text,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  }];

  const labelStyle = [styles.label, { color: colors.text }];

  const visibleCategories = categories.filter(item =>
    !filters.type || item.type === filters.type
  );

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.heading, { color: colors.text }]}>
            Filters &amp; sort
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close filters"
            onPress={onClose}
            style={styles.close}
          >
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={labelStyle}>Sort by</Text>
          <View style={styles.chips}>
            {SORT_OPTIONS.map(option => (
              <Chip
                key={option.label}
                label={option.label}
                selected={describeSort(draft) === option.label}
                onPress={() => setDraft(current => ({
                  ...current,
                  sort_by: option.by,
                  sort_order: option.order,
                }))}
              />
            ))}
          </View>

          <Text style={labelStyle}>Date range (inclusive)</Text>
          <Text style={{ color: colors.textMuted }}>
            Leave either field blank for an open-ended range.
          </Text>

          <TextInput
            accessibilityLabel="Start date"
            value={start}
            onChangeText={setStart}
            placeholder="From: YYYY-MM-DD"
            placeholderTextColor={colors.textMuted}
            autoCorrect={false}
            autoCapitalize="none"
            maxLength={10}
            style={inputStyle}
          />

          <TextInput
            accessibilityLabel="End date"
            value={end}
            onChangeText={setEnd}
            placeholder="To: YYYY-MM-DD"
            placeholderTextColor={colors.textMuted}
            autoCorrect={false}
            autoCapitalize="none"
            maxLength={10}
            style={inputStyle}
          />

          <Text style={labelStyle}>Amount range (INR)</Text>

          <TextInput
            accessibilityLabel="Minimum amount"
            value={minimum}
            onChangeText={setMinimum}
            keyboardType="decimal-pad"
            placeholder="Minimum (optional)"
            placeholderTextColor={colors.textMuted}
            maxLength={20}
            style={inputStyle}
          />

          <TextInput
            accessibilityLabel="Maximum amount"
            value={maximum}
            onChangeText={setMaximum}
            keyboardType="decimal-pad"
            placeholder="Maximum (optional)"
            placeholderTextColor={colors.textMuted}
            maxLength={20}
            style={inputStyle}
          />

          {loading && <ActivityIndicator color={colors.primary} />}

          {lookupError && (
            <Text accessibilityRole="alert" style={{ color: colors.error }}>
              Could not load account and category choices.
              Close and reopen filters to retry.
            </Text>
          )}

          <Text style={labelStyle}>Account</Text>
          <View style={styles.chips}>
            <Chip
              label="All accounts"
              selected={draft.account_id === undefined}
              onPress={() => setDraft(current => ({
                ...current, account_id: undefined,
              }))}
            />

            {accounts.map(item => (
              <Chip
                key={item.id}
                label={item.name + (item.is_archived ? ' (Archived)' : '')}
                selected={draft.account_id === item.id}
                onPress={() => setDraft(current => ({
                  ...current, account_id: item.id,
                }))}
              />
            ))}
          </View>

          <Text style={labelStyle}>Category</Text>
          <View style={styles.chips}>
            <Chip
              label="All categories"
              selected={draft.category_id === undefined}
              onPress={() => setDraft(current => ({
                ...current, category_id: undefined,
              }))}
            />

            {visibleCategories.map(item => (
              <Chip
                key={item.id}
                label={
                  item.name +
                  (!filters.type ? ' - ' + labelFor(item.type) : '') +
                  (item.is_archived ? ' (Archived)' : '')
                }
                selected={draft.category_id === item.id}
                onPress={() => setDraft(current => ({
                  ...current, category_id: item.id,
                }))}
              />
            ))}
          </View>

          <Text style={labelStyle}>Payment method</Text>
          <View style={styles.chips}>
            <Chip
              label="Any payment"
              selected={draft.payment_method === undefined}
              onPress={() => setDraft(current => ({
                ...current, payment_method: undefined,
              }))}
            />

            {PAYMENT_OPTIONS.map(method => (
              <Chip
                key={method}
                label={labelFor(method)}
                selected={draft.payment_method === method}
                onPress={() => setDraft(current => ({
                  ...current, payment_method: method,
                }))}
              />
            ))}
          </View>

          <Text style={labelStyle}>Mood</Text>
          <View style={styles.chips}>
            <Chip
              label="Any mood"
              selected={draft.mood === undefined}
              onPress={() => setDraft(current => ({
                ...current, mood: undefined,
              }))}
            />

            {MOOD_OPTIONS.map(mood => (
              <Chip
                key={mood}
                label={labelFor(mood)}
                selected={draft.mood === mood}
                onPress={() => setDraft(current => ({
                  ...current, mood,
                }))}
              />
            ))}
          </View>

          {error && (
            <Text accessibilityRole="alert" style={{ color: colors.error }}>
              {error}
            </Text>
          )}

          <Pressable
            accessibilityRole="button"
            onPress={reset}
            style={[
              styles.button,
              { borderColor: colors.border, borderWidth: 1 },
            ]}
          >
            <Text style={{ color: colors.text, fontWeight: '700' }}>
              Reset filters &amp; sort
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={apply}
            style={[styles.button, { backgroundColor: colors.primary }]}
          >
            <Text style={{
              color: '#FFFFFF',
              fontWeight: '700',
              fontSize: 16,
            }}>
              Apply filters
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  heading: { fontSize: 25, fontWeight: '700', flex: 1 },
  close: { padding: 10 },
  form: { padding: 20, paddingBottom: 36, gap: 12 },
  label: { fontSize: 16, fontWeight: '700', marginTop: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 13,
    minHeight: 42,
    borderRadius: 22,
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  button: {
    minHeight: 52,
    borderRadius: 14,
    padding: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
