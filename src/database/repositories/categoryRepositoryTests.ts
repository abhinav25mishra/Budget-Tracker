import { openDatabaseAsync } from 'expo-sqlite';

import type {
  DatabaseResult,
  DatabaseErrorCode,
} from '@/types/database';

import type {
  CreateCategoryInput,
} from '@/types/finance';

import { migration001 } from '../migrations/001_initial_schema';

import { CategoryRepository } from './categoryRepository';

function unwrap<T>(result: DatabaseResult<T>): T {
  if (!result.success) {
    throw new Error(result.error.message);
  }

  return result.data;
}

function expectFailure<T>(
  result: DatabaseResult<T>,
  code: DatabaseErrorCode
): void {
  if (result.success) {
    throw new Error('Expected operation to fail.');
  }

  if (result.error.code !== code) {
    throw new Error(
      `Expected ${code}, received ${result.error.code}`
    );
  }
}

export async function runCategoryRepositoryTests() {
  const database = await openDatabaseAsync(
    ':memory:',
    { useNewConnection: true }
  );

  const messages: string[] = [];

  function check(
    condition: boolean,
    message: string
  ) {
    if (!condition) {
      throw new Error(message);
    }

    messages.push(message);

    console.log(
      `[PASS] ${messages.length} - ${message}`
    );
  }

  try {
    await database.execAsync(
      'PRAGMA foreign_keys = ON;'
    );

    for (const statement of migration001.statements) {
      await database.execAsync(statement);
    }

    const repository = new CategoryRepository(
      database
    );

    const input: CreateCategoryInput = {
      name: '  Food  ',
      type: 'expense',
      icon: 'restaurant-outline',
      color: '#087f5b',
      is_default: false,
      is_archived: false,
    };

    const food = unwrap(
      await repository.createCategory(input)
    );

    check(
      food.name === 'Food' &&
      food.color === '#087F5B' &&
      !food.is_default,
      'Create and normalize a custom category'
    );

    const stored = unwrap(
      await repository.getCategoryById(food.id)
    );

    check(
      stored.id === food.id,
      'Persist and retrieve a category'
    );

    expectFailure(
      await repository.createCategory({
        ...input,
        name: 'food',
      }),
      'CONSTRAINT_VIOLATION'
    );

    check(
      true,
      'Reject duplicate category names'
    );

    const income = unwrap(
      await repository.createCategory({
        ...input,
        name: 'Food',
        type: 'income',
      })
    );

    check(
      income.type === 'income',
      'Allow matching names across different types'
    );

    const expenses = unwrap(
      await repository.getCategories({
        type: 'expense',
      })
    );

    check(
      expenses.length === 1 &&
      expenses[0].id === food.id,
      'Filter expense categories'
    );

    const updated = unwrap(
      await repository.updateCategory(food.id, {
        name: 'Groceries',
        color: '#123456',
      })
    );

    check(
      updated.name === 'Groceries' &&
      updated.color === '#123456' &&
      updated.type === 'expense',
      'Update editable category fields'
    );

    expectFailure(
      await repository.createCategory({
        ...input,
        name: '   ',
      }),
      'VALIDATION_FAILED'
    );

    expectFailure(
      await repository.createCategory({
        ...input,
        color: 'invalid',
      }),
      'VALIDATION_FAILED'
    );

    expectFailure(
      await repository.createCategory({
        ...input,
        icon: 'invalid-icon-name',
      }),
      'VALIDATION_FAILED'
    );

    check(
      true,
      'Reject invalid name, color and icon'
    );

    expectFailure(
      await repository.createCategory({
        ...input,
        is_default: true,
      }),
      'VALIDATION_FAILED'
    );

    check(
      true,
      'Protect the system-managed default flag'
    );

    unwrap(
      await repository.archiveCategory(food.id)
    );

    const visible = unwrap(
      await repository.getCategories()
    );

    const all = unwrap(
      await repository.getCategories({
        includeArchived: true,
      })
    );

    check(
      !visible.some(item => item.id === food.id) &&
      all.some(
        item =>
          item.id === food.id && item.is_archived
      ),
      'Archive without deleting category records'
    );

    const restored = unwrap(
      await repository.restoreCategory(food.id)
    );

    check(
      !restored.is_archived,
      'Restore archived category'
    );

    const now = Date.now();

    await database.runAsync(
      `INSERT INTO accounts (
        id, name, type, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?)`,
      'test-account',
      'Test Cash',
      'cash',
      now,
      now
    );

    await database.runAsync(
      `INSERT INTO transactions (
        id, account_id, category_id,
        type, amount_minor, title,
        payment_method, transaction_date,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      'test-transaction',
      'test-account',
      food.id,
      'expense',
      15000,
      'Test food expense',
      'cash',
      '2026-01-15',
      now,
      now
    );

    await database.runAsync(
      `INSERT INTO budgets (
        id, category_id, name, limit_minor,
        period_start, period_end,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      'test-budget',
      food.id,
      'Test food budget',
      50000,
      '2026-01-01',
      '2026-01-31',
      now,
      now
    );

    const usage = unwrap(
      await repository.getCategoryUsage(food.id)
    );

    check(
      usage.transactionCount === 1 &&
      usage.budgetCount === 1,
      'Count transaction and budget references'
    );

    expectFailure(
      await repository.deleteCategory(food.id),
      'CONSTRAINT_VIOLATION'
    );

    check(
      true,
      'Protect category containing financial records'
    );

    unwrap(
      await repository.archiveCategory(food.id)
    );

    const retained = unwrap(
      await repository.getCategoryUsage(food.id)
    );

    check(
      retained.transactionCount === 1 &&
      retained.budgetCount === 1,
      'Preserve financial history after archival'
    );

    await database.runAsync(
      'DELETE FROM transactions WHERE id = ?',
      'test-transaction'
    );

    expectFailure(
      await repository.deleteCategory(food.id),
      'CONSTRAINT_VIOLATION'
    );

    check(
      true,
      'Protect category referenced only by a budget'
    );

    await database.runAsync(
      'DELETE FROM budgets WHERE id = ?',
      'test-budget'
    );

    unwrap(
      await repository.deleteCategory(food.id)
    );

    expectFailure(
      await repository.getCategoryById(food.id),
      'RECORD_NOT_FOUND'
    );

    check(
      true,
      'Delete an unused category safely'
    );

    const remaining = unwrap(
      await repository.getCategoryById(income.id)
    );

    check(
      remaining.id === income.id,
      'Preserve unrelated categories'
    );

    const integrity =
      await database.getFirstAsync<{
        integrity_check: string;
      }>('PRAGMA integrity_check;');

    const foreignKeys =
      await database.getAllAsync(
        'PRAGMA foreign_key_check;'
      );

    check(
      integrity?.integrity_check === 'ok' &&
      foreignKeys.length === 0,
      'Database integrity remains healthy'
    );

    console.log(
      '===== CATEGORY REPOSITORY TEST SUMMARY ====='
    );

    console.log(`Passed: ${messages.length}`);
    console.log('Failed: 0');
    console.log('Overall category test: PASSED');

    return messages;
  } finally {
    await database.closeAsync();
  }
}
