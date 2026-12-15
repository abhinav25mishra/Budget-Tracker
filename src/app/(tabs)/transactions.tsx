import {
  useCallback,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { useAppTheme } from '@/hooks/useAppTheme';

import { useFinanceStore } from '@/store/useFinanceStore';
import TransactionFilterModal, {
  countAdvancedFilters,
  describeSort,
} from '@/components/transactions/TransactionFilterModal';

import {
  loadTransactions,
  saveTransaction,
  removeTransaction,
  refreshTransactionState,
} from '@/services/transactionService';

import type {
  TransactionFormInput,
} from '@/services/transactionService';

import type {
  TransactionWithDetails,
  TransactionType,
  PaymentMethod,
  TransactionMood,
  TransactionFilters,
} from '@/types/finance';

import {
  parseRupeesToPaise,
  paiseToInput,
  formatTransactionAmount,
  getTodayLocalDate,
} from '@/utils/transactionFormat';

const PAGE_SIZE = 30;

const PAYMENT_OPTIONS: {
  value: PaymentMethod;
  label: string;
}[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'debit_card', label: 'Debit card' },
  { value: 'credit_card', label: 'Credit card' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

const MOOD_OPTIONS: {
  value: TransactionMood | null;
  label: string;
}[] = [
  { value: null, label: 'None' },
  { value: 'happy', label: 'Happy' },
  { value: 'sad', label: 'Sad' },
  { value: 'stressed', label: 'Stressed' },
  { value: 'excited', label: 'Excited' },
  { value: 'bored', label: 'Bored' },
  { value: 'neutral', label: 'Neutral' },
];

interface ChoiceProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

function Choice({
  label,
  selected,
  onPress,
}: ChoiceProps) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.choice,
        {
          backgroundColor: selected
            ? colors.primary
            : colors.surface,

          borderColor: selected
            ? colors.primary
            : colors.border,
        },
      ]}
    >
      <Text
        style={{
          color: selected ? '#FFFFFF' : colors.text,
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface EditorProps {
  existing?: TransactionWithDetails;
  initialType?: TransactionType;
  onClose: () => void;
  onSaved: () => void;
}

function TransactionEditor({
  existing,
  initialType = 'expense',
  onClose,
  onSaved,
}: EditorProps) {
  const { colors } = useAppTheme();

  const accounts = useFinanceStore(
    state => state.accounts
  );

  const categories = useFinanceStore(
    state => state.categories
  );

  const [type, setType] = useState<TransactionType>(
    existing?.type ?? initialType
  );

  const [amount, setAmount] = useState(
    existing
      ? paiseToInput(existing.amount_minor)
      : ''
  );

  const [title, setTitle] = useState(
    existing?.title ?? ''
  );

  const [note, setNote] = useState(
    existing?.note ?? ''
  );

  const [date, setDate] = useState(
    existing?.transaction_date ?? getTodayLocalDate()
  );

  const [accountId, setAccountId] = useState(
    existing?.account_id ?? accounts[0]?.id ?? ''
  );

  const [categoryId, setCategoryId] = useState(
    existing?.category_id ??
      categories.find(
        item => item.type === initialType
      )?.id ??
      ''
  );

  const [payment, setPayment] = useState<PaymentMethod>(
    existing?.payment_method ?? 'cash'
  );

  const [mood, setMood] = useState<TransactionMood | null>(
    existing?.mood ?? null
  );

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState<string | null>(
    null
  );

  const accountOptions = accounts.map(account => ({
    id: account.id,
    name: account.name,
  }));

  if (
    existing &&
    !accountOptions.some(
      item => item.id === existing.account_id
    )
  ) {
    accountOptions.push({
      id: existing.account_id,
      name: `${existing.account_name} (Archived)`,
    });
  }

  const categoryOptions = categories
    .filter(item => item.type === type)
    .map(item => ({
      id: item.id,
      name: item.name,
    }));

  if (
    existing &&
    existing.type === type &&
    !categoryOptions.some(
      item => item.id === existing.category_id
    )
  ) {
    categoryOptions.push({
      id: existing.category_id,
      name: `${existing.category_name} (Archived)`,
    });
  }

  function changeType(next: TransactionType) {
    if (next === type) {
      return;
    }

    setType(next);

    setCategoryId(
      categories.find(
        item => item.type === next
      )?.id ?? ''
    );
  }

  async function submit() {
    if (saving) {
      return;
    }

    setError(null);

    setSaving(true);

    try {
      if (!title.trim()) {
        throw new Error(
          'Please enter a transaction title.'
        );
      }

      if (!accountId || !categoryId) {
        throw new Error(
          'Please select an account and category.'
        );
      }

      const input: TransactionFormInput = {
        type,
        title: title.trim(),
        amount_minor: parseRupeesToPaise(amount),
        account_id: accountId,
        category_id: categoryId,
        note: note.trim() || null,
        payment_method: payment,
        transaction_date: date.trim(),
        mood,
      };

      await saveTransaction(
        input,
        existing?.id
      );

      onSaved();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : String(saveError)
      );
    } finally {
      setSaving(false);
    }
  }

  const inputStyle = [
    styles.input,
    {
      color: colors.text,
      backgroundColor: colors.surface,
      borderColor: colors.border,
    },
  ];

  const labelStyle = [
    styles.label,
    { color: colors.text },
  ];

  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={() => {
        if (!saving) {
          onClose();
        }
      }}
    >
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: colors.background,
        }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.form}
        >
          <View style={styles.header}>
            <Text
              style={[
                styles.heading,
                { color: colors.text },
              ]}
            >
              {existing
                ? 'Edit transaction'
                : 'Add transaction'}
            </Text>

            <Pressable
              accessibilityLabel="Close form"
              disabled={saving}
              onPress={onClose}
              style={styles.iconButton}
            >
              <Ionicons
                name="close"
                size={25}
                color={colors.text}
              />
            </Pressable>
          </View>

          <View style={styles.choices}>
            <Choice
              label="Expense"
              selected={type === 'expense'}
              onPress={() => changeType('expense')}
            />

            <Choice
              label="Income"
              selected={type === 'income'}
              onPress={() => changeType('income')}
            />
          </View>

          <Text style={labelStyle}>Amount (₹)</Text>

          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            style={[
              inputStyle,
              styles.amountInput,
            ]}
          />

          <Text style={labelStyle}>Title</Text>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Example: Lunch or Salary"
            placeholderTextColor={colors.textMuted}
            maxLength={150}
            style={inputStyle}
          />

          <Text style={labelStyle}>Account</Text>

          <View style={styles.choices}>
            {accountOptions.map(item => (
              <Choice
                key={item.id}
                label={item.name}
                selected={accountId === item.id}
                onPress={() => setAccountId(item.id)}
              />
            ))}
          </View>

          <Text style={labelStyle}>Category</Text>

          <View style={styles.choices}>
            {categoryOptions.map(item => (
              <Choice
                key={item.id}
                label={item.name}
                selected={categoryId === item.id}
                onPress={() => setCategoryId(item.id)}
              />
            ))}
          </View>

          <Text style={labelStyle}>Payment method</Text>

          <View style={styles.choices}>
            {PAYMENT_OPTIONS.map(item => (
              <Choice
                key={item.value}
                label={item.label}
                selected={payment === item.value}
                onPress={() => setPayment(item.value)}
              />
            ))}
          </View>

          <Text style={labelStyle}>Date (YYYY-MM-DD)</Text>

          <TextInput
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.textMuted}
            maxLength={10}
            autoCorrect={false}
            style={inputStyle}
          />

          <Text style={labelStyle}>Mood (optional)</Text>

          <View style={styles.choices}>
            {MOOD_OPTIONS.map(item => (
              <Choice
                key={item.value ?? 'none'}
                label={item.label}
                selected={mood === item.value}
                onPress={() => setMood(item.value)}
              />
            ))}
          </View>

          <Text style={labelStyle}>Note (optional)</Text>

          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Add more details"
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={1000}
            style={[
              inputStyle,
              styles.noteInput,
            ]}
          />

          {error && (
            <Text
              accessibilityRole="alert"
              style={{
                color: colors.error,
                lineHeight: 22,
              }}
            >
              {error}
            </Text>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => {
              void submit();
            }}
            style={[
              styles.primaryButton,
              {
                backgroundColor: colors.primary,
                opacity: saving ? 0.6 : 1,
              },
            ]}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>
                Save transaction
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export default function TransactionsScreen() {
  const { colors } = useAppTheme();

  const [query, setQuery] = useState<TransactionFilters>({
    sort_by: 'date',
    sort_order: 'desc',
    limit: PAGE_SIZE,
    offset: 0,
  });

  const [showFilters, setShowFilters] = useState(false);
  const { quickAdd } = useLocalSearchParams<{ quickAdd?: string }>();
  const [newTransactionType, setNewTransactionType] = useState<TransactionType>('expense');
  const search = query.search ?? '';
  const type = query.type ?? 'all';
  const offset = query.offset ?? 0;
  const filterCount = countAdvancedFilters(query);

  const [items, setItems] = useState<
    TransactionWithDetails[]
  >([]);

  const [total, setTotal] = useState(0);

  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);

  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState<string | null>(
    null
  );

  const [editor, setEditor] = useState<
    TransactionWithDetails | 'new' | null
  >(null);

  useFocusEffect(
    useCallback(() => {
      if (quickAdd !== 'income' && quickAdd !== 'expense') return;
      setNewTransactionType(quickAdd);
      setEditor('new');
      router.setParams({ quickAdd: '' });
    }, [quickAdd])
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setLoading(true);
      setError(null);

      async function load() {
        try {
          const page = await loadTransactions(query);

          if (!active) {
            return;
          }

          setItems(page.items);
          setTotal(page.total);
          setHasMore(page.hasMore);
        } catch (loadError) {
          if (!active) {
            return;
          }

          setError(
            loadError instanceof Error
              ? loadError.message
              : String(loadError)
          );
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      }

      void load();

      return () => {
        active = false;
      };
    }, [query])
  );

  function openNewExpense() {
    setNewTransactionType('expense');
    setEditor('new');
  }

  function afterChange() {
    setEditor(null);
    setQuery(current => ({ ...current, offset: 0 }));

    void refreshTransactionState().catch(() => {
      Alert.alert(
        'Transaction saved',
        'The change was saved, but shared data could not be refreshed. Reopen the app if necessary.'
      );
    });
  }

  async function deleteItem(id: string) {
    if (deleting) {
      return;
    }

    setDeleting(true);

    try {
      await removeTransaction(id);

      afterChange();
    } catch (deleteError) {
      Alert.alert(
        'Unable to delete',
        deleteError instanceof Error
          ? deleteError.message
          : String(deleteError)
      );
    } finally {
      setDeleting(false);
    }
  }

  function showTransactionOptions(
    item: TransactionWithDetails
  ) {
    Alert.alert(
      item.title,
      formatTransactionAmount(item.amount_minor),
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Edit',
          onPress: () => setEditor(item),
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Delete transaction?',
              'This transaction will be permanently removed.',
              [
                {
                  text: 'Cancel',
                  style: 'cancel',
                },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => {
                    void deleteItem(item.id);
                  },
                },
              ]
            );
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={{
        flex: 1,
        backgroundColor: colors.background,
      }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.heading,
                { color: colors.text },
              ]}
            >
              Transactions
            </Text>

            <Text style={{ color: colors.textMuted }}>
              Track your income and expenses
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add transaction"
            onPress={openNewExpense}
            style={[
              styles.addButton,
              { backgroundColor: colors.primary },
            ]}
          >
            <Ionicons
              name="add"
              color="#FFFFFF"
              size={28}
            />
          </Pressable>
        </View>

        <View
          style={[
            styles.search,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Ionicons
            name="search-outline"
            size={21}
            color={colors.textMuted}
          />

          <TextInput
            value={search}
            onChangeText={value => {
              setQuery(current => ({ ...current, search: value, offset: 0 }));
            }}
            placeholder="Search transactions"
            placeholderTextColor={colors.textMuted}
            style={{
              flex: 1,
              color: colors.text,
              fontSize: 15,
            }}
          />

          {search.length > 0 && (
            <Pressable
              accessibilityLabel="Clear search"
              onPress={() => {
                setQuery(current => ({ ...current, search: '', offset: 0 }));
              }}
            >
              <Ionicons
                name="close-circle-outline"
                size={22}
                color={colors.textMuted}
              />
            </Pressable>
          )}
        </View>

        <View style={styles.choices}>
          {(['all', 'income', 'expense'] as const).map(
            value => (
              <Choice
                key={value}
                label={
                  value.charAt(0).toUpperCase() +
                  value.slice(1)
                }
                selected={type === value}
                onPress={() => {
                  setQuery(current => ({
                    ...current,
                    type: value === 'all' ? undefined : value,
                    category_id: current.type === (value === 'all' ? undefined : value)
                      ? current.category_id
                      : undefined,
                    offset: 0,
                  }));
                }}
              />
            )
          )}
        </View>

        <View style={styles.header}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: colors.textMuted }}>
              {loading ? 'Loading transactions...' : error ? 'Unable to load' : total + ' transactions'}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              {describeSort(query)}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filters and sorting"
            onPress={() => setShowFilters(true)}
            style={[
              styles.sortButton,
              {
                borderWidth: 1,
                borderColor: filterCount > 0 ? colors.primary : colors.border,
                backgroundColor: colors.surface,
                borderRadius: 12,
                paddingHorizontal: 12,
              },
            ]}
          >
            <Ionicons name="options-outline" size={21} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '600' }}>
              Filters{filterCount > 0 ? ' (' + filterCount + ')' : ''}
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={{ marginTop: 30 }}
          />
        ) : error ? (
          <View style={styles.empty}>
            <Text style={{ color: colors.error }}>
              {error}
            </Text>

            <Choice
              label="Try again"
              selected={false}
              onPress={() => setQuery(current => ({ ...current }))}
            />
          </View>
        ) : items.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons
              name="receipt-outline"
              size={64}
              color={colors.textMuted}
            />

            <Text
              style={[
                styles.emptyTitle,
                { color: colors.text },
              ]}
            >
              No transactions found
            </Text>

            <Text
              style={{
                color: colors.textMuted,
                textAlign: 'center',
                lineHeight: 22,
              }}
            >
              Add your first transaction or change
              the search filters.
            </Text>
          </View>
        ) : (
          items.map(item => (
            <Pressable
              key={item.id}
              disabled={deleting}
              accessibilityRole="button"
              onPress={() => showTransactionOptions(item)}
              style={[
                styles.transactionCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.categoryIcon,
                  {
                    backgroundColor:
                      `${item.category_color}20`,
                  },
                ]}
              >
                <Ionicons
                  name={
                    Object.prototype.hasOwnProperty.call(
                      Ionicons.glyphMap,
                      item.category_icon
                    )
                      ? item.category_icon as keyof typeof Ionicons.glyphMap
                      : 'pricetag-outline'
                  }
                  size={23}
                  color={item.category_color}
                />
              </View>

              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 16,
                    color: colors.text,
                    fontWeight: '700',
                  }}
                >
                  {item.title}
                </Text>

                <Text
                  numberOfLines={1}
                  style={{ color: colors.textMuted }}
                >
                  {item.category_name} · {item.account_name}
                </Text>

                <Text
                  style={{
                    fontSize: 12,
                    color: colors.textMuted,
                  }}
                >
                  {item.transaction_date}
                </Text>
              </View>

              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text
                  style={{
                    fontWeight: '700',
                    color:
                      item.type === 'income'
                        ? colors.primary
                        : colors.error,
                  }}
                >
                  {item.type === 'income' ? '+' : '-'}
                  {formatTransactionAmount(item.amount_minor)}
                </Text>

                <Ionicons
                  name="ellipsis-horizontal"
                  size={18}
                  color={colors.textMuted}
                />
              </View>
            </Pressable>
          ))
        )}

        {!loading && !error && (
          <View style={styles.choices}>
            {offset > 0 && (
              <Choice
                label="Previous page"
                selected={false}
                onPress={() => {
                  setQuery(current => ({
                    ...current,
                    offset: Math.max(0, (current.offset ?? 0) - PAGE_SIZE),
                  }));
                }}
              />
            )}

            {hasMore && (
              <Choice
                label="Next page"
                selected={false}
                onPress={() => {
                  setQuery(current => ({
                    ...current,
                    offset: (current.offset ?? 0) + PAGE_SIZE,
                  }));
                }}
              />
            )}
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={openNewExpense}
          style={[
            styles.primaryButton,
            { backgroundColor: colors.primary },
          ]}
        >
          <Ionicons
            name="add-circle-outline"
            size={23}
            color="#FFFFFF"
          />

          <Text style={styles.buttonText}>
            Add transaction
          </Text>
        </Pressable>
      </ScrollView>

      {showFilters && (
        <TransactionFilterModal
          filters={query}
          onClose={() => setShowFilters(false)}
          onApply={next => {
            setQuery({ ...next, limit: PAGE_SIZE, offset: 0 });
            setShowFilters(false);
          }}
        />
      )}

      {editor !== null && (
        <TransactionEditor
          key={editor === 'new' ? 'new' : editor.id}
          existing={editor === 'new' ? undefined : editor}
          initialType={newTransactionType}
          onClose={() => setEditor(null)}
          onSaved={afterChange}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 30,
    gap: 16,
  },

  form: {
    padding: 20,
    paddingBottom: 40,
    gap: 14,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },

  heading: {
    fontSize: 27,
    fontWeight: 'bold',
    marginBottom: 4,
  },

  addButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconButton: {
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    fontSize: 16,
  },

  amountInput: {
    fontSize: 30,
    fontWeight: 'bold',
    minHeight: 75,
  },

  noteInput: {
    minHeight: 90,
    textAlignVertical: 'top',
  },

  label: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 5,
  },

  choice: {
    borderWidth: 1,
    borderRadius: 22,
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },

  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    minHeight: 50,
    gap: 10,
  },

  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
  },

  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 52,
    borderRadius: 14,
    padding: 14,
  },

  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },

  empty: {
    minHeight: 240,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 16,
  },

  emptyTitle: {
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
  },

  transactionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    gap: 12,
  },

  categoryIcon: {
    height: 46,
    width: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
