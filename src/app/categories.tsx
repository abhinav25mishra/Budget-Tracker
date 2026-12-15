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
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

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
  loadCategories,
  saveCategory,
  changeCategoryArchive,
  removeCategory,
} from '@/services/categoryService';

import type {
  Category,
  TransactionType,
} from '@/types/finance';

const COLORS = [
  '#087F5B',
  '#16A34A',
  '#2563EB',
  '#7C3AED',
  '#EA580C',
  '#DC2626',
  '#DB2777',
  '#64748B',
];

function CategoryEditor({
  existing,
  initialType,
  onClose,
  onSaved,
}: {
  existing?: Category;
  initialType: TransactionType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors } = useAppTheme();

  const [name, setName] = useState(existing?.name ?? '');
  const [type, setType] = useState(existing?.type ?? initialType);
  const [color, setColor] = useState(existing?.color ?? COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lock = useRef(false);

  async function submit() {
    if (lock.current) return;

    lock.current = true;
    setSaving(true);
    setError(null);

    try {
      await saveCategory({ name, type, color }, existing);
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
            {existing ? 'Edit category' : 'New category'}
          </AppText>

          <FinanceField
            label="Category name"
            value={name}
            onChange={setName}
            disabled={saving}
          />

          <AppText variant="subtitle">Category type</AppText>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <FinanceButton
              label="Expense"
              primary={type === 'expense'}
              disabled={saving || !!existing}
              onPress={() => setType('expense')}
            />

            <FinanceButton
              label="Income"
              primary={type === 'income'}
              disabled={saving || !!existing}
              onPress={() => setType('income')}
            />
          </View>

          <AppText variant="subtitle">Category color</AppText>

          <View style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 12,
          }}>
            {COLORS.map(item => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityLabel={'Color ' + item}
                accessibilityState={{ selected: color === item }}
                disabled={saving}
                onPress={() => setColor(item)}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: item,
                  borderWidth: color === item ? 4 : 1,
                  borderColor: color === item
                    ? colors.text
                    : colors.border,
                }}
              />
            ))}
          </View>

          {existing && (
            <AppText variant="caption" color="textSecondary">
              The category type cannot change because it may
              be referenced by existing financial records.
            </AppText>
          )}

          {error && <AppText color="expense">{error}</AppText>}

          <FinanceButton
            label={saving ? 'Saving...' : 'Save category'}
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

export default function CategoriesScreen() {
  const { colors, spacing } = useAppTheme();

  const [items, setItems] = useState<Category[]>([]);
  const [type, setType] = useState<TransactionType>('expense');
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editor, setEditor] = useState<Category | 'new' | null>(null);

  const request = useRef(0);
  const lock = useRef(false);

  const refresh = useCallback(() => {
    const id = ++request.current;

    setLoading(true);
    setError(null);

    void loadCategories()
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

  async function mutate(operation: () => Promise<void>) {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);

    try {
      await operation();
      refresh();
    } catch (cause) {
      Alert.alert('Unable to update category', errorMessage(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const visibleItems = items.filter(item =>
    item.type === type && (showArchived || !item.is_archived)
  );

  return (
    <ScreenContainer contentContainerStyle={{ gap: spacing.md }}>
      <FinanceBack />

      <AppText variant="heading">Categories</AppText>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <FinanceButton
            label="Expenses"
            primary={type === 'expense'}
            disabled={busy}
            onPress={() => setType('expense')}
          />
        </View>

        <View style={{ flex: 1 }}>
          <FinanceButton
            label="Income"
            primary={type === 'income'}
            disabled={busy}
            onPress={() => setType('income')}
          />
        </View>
      </View>

      <FinanceButton
        label="+ Create category"
        primary
        disabled={busy || loading}
        onPress={() => setEditor('new')}
      />

      <FinanceButton
        label={showArchived ? 'Hide archived' : 'Show archived'}
        disabled={busy}
        onPress={() => setShowArchived(value => !value)}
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
          {visibleItems.length === 0 && (
            <AppCard variant="outlined">
              <AppText color="textSecondary">
                No categories to display.
              </AppText>
            </AppCard>
          )}

          {visibleItems.map(item => (
            <AppCard
              key={item.id}
              variant="outlined"
              style={{ gap: spacing.sm }}
            >
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}>
                <View style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  backgroundColor: item.color,
                }} />

                <AppText variant="subtitle" style={{ flex: 1 }}>
                  {item.name}
                </AppText>

                {item.is_archived && (
                  <AppText variant="caption" color="textMuted">
                    Archived
                  </AppText>
                )}
              </View>

              <View style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 8,
              }}>
                <FinanceButton
                  label="Edit"
                  disabled={busy}
                  onPress={() => setEditor(item)}
                />

                <FinanceButton
                  label={item.is_archived ? 'Restore' : 'Archive'}
                  disabled={busy}
                  onPress={() => {
                    void mutate(() =>
                      changeCategoryArchive(item.id, !item.is_archived)
                    );
                  }}
                />

                <FinanceButton
                  label="Delete"
                  danger
                  disabled={busy}
                  onPress={() => {
                    Alert.alert(
                      'Delete category?',
                      'Categories referenced by financial records are protected.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () => {
                            void mutate(() => removeCategory(item.id));
                          },
                        },
                      ]
                    );
                  }}
                />
              </View>
            </AppCard>
          ))}
        </>
      )}

      {editor !== null && (
        <CategoryEditor
          key={editor === 'new' ? 'new' : editor.id}
          existing={editor === 'new' ? undefined : editor}
          initialType={type}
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
