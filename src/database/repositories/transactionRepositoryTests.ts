import { openDatabaseAsync } from 'expo-sqlite';

import type { DatabaseResult } from '@/types/database';

import type { CreateTransactionInput } from '@/types/finance';

import { migration001 } from '../migrations/001_initial_schema';

import { TransactionRepository } from './transactionRepository';

function unwrap<T>(result: DatabaseResult<T>): T {
  if (!result.success) {
    throw new Error(result.error.message);
  }

  return result.data;
}

export async function runTransactionRepositoryTests() {
  const database = await openDatabaseAsync(
    ':memory:',
    { useNewConnection: true }
  );

  const passed: string[] = [];

  function check(condition: boolean, message: string) {
    if (!condition) {
      throw new Error(message);
    }

    passed.push(message);

    console.log(
      `[PASS] ${passed.length} - ${message}`
    );
  }

  try {
    await database.execAsync(
      'PRAGMA foreign_keys = ON;'
    );

    for (const statement of migration001.statements) {
      await database.execAsync(statement);
    }

    const now = Date.now();

    await database.runAsync(
      `INSERT INTO accounts (
        id, name, type, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?)`,
      'test-cash',
      'Cash',
      'cash',
      now,
      now
    );

    await database.runAsync(
      `INSERT INTO categories (
        id, name, type, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?)`,
      'test-food',
      'Food',
      'expense',
      now,
      now
    );

    await database.runAsync(
      `INSERT INTO categories (
        id, name, type, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?)`,
      'test-salary',
      'Salary',
      'income',
      now,
      now
    );

    const repository =
      new TransactionRepository(database);

    const input: CreateTransactionInput = {
      account_id: 'test-cash',
      category_id: 'test-food',
      type: 'expense',
      amount_minor: 15000,
      currency: 'INR',
      title: 'Lunch',
      note: 'College canteen',
      payment_method: 'cash',
      transaction_date: '2026-01-15',
      mood: 'happy',
      recurring_transaction_id: null,
    };

    const expense = unwrap(
      await repository.createTransaction(input)
    );

    check(
      expense.amount_minor === 15000 &&
      expense.type === 'expense',
      'Create an expense accurately'
    );

    const income = unwrap(
      await repository.createTransaction({
        ...input,
        category_id: 'test-salary',
        title: 'Salary',
        note: 'Monthly salary',
        amount_minor: 2500000,
        type: 'income',
      })
    );

    check(
      income.amount_minor === 2500000,
      'Create an income accurately'
    );

    const details = unwrap(
      await repository.getTransactionById(expense.id)
    );

    check(
      details.account_name === 'Cash' &&
      details.category_name === 'Food',
      'Retrieve transaction with related details'
    );

    for (const invalidAmount of [
      0,
      -100,
      1.5,
      Infinity,
      Number.MAX_SAFE_INTEGER + 1,
    ]) {
      const result =
        await repository.createTransaction({
          ...input,
          amount_minor: invalidAmount,
        });

      if (result.success) {
        throw new Error('Invalid amount was accepted.');
      }
    }

    check(
      true,
      'Reject unsafe and invalid amounts'
    );

    const wrongDate =
      await repository.createTransaction({
        ...input,
        transaction_date: '2026-02-30',
      });

    check(
      !wrongDate.success,
      'Reject invalid calendar dates'
    );

    const wrongCategory =
      await repository.createTransaction({
        ...input,
        category_id: 'test-salary',
      });

    check(
      !wrongCategory.success,
      'Reject mismatched category type'
    );

    const missingAccount =
      await repository.createTransaction({
        ...input,
        account_id: 'missing-account',
      });

    check(
      !missingAccount.success,
      'Reject nonexistent accounts'
    );

    const search = unwrap(
      await repository.getTransactions({
        search: 'canteen',
      })
    );

    check(
      search.items.length === 1 &&
      search.items[0].id === expense.id,
      'Search transaction notes'
    );

    const filtered = unwrap(
      await repository.getTransactions({
        type: 'expense',
        category_id: 'test-food',
        mood: 'happy',
        payment_method: 'cash',
        start_date: '2026-01-01',
        end_date: '2026-01-31',
        minimum_amount_minor: 10000,
        maximum_amount_minor: 20000,
      })
    );

    check(
      filtered.items.length === 1 &&
      filtered.items[0].id === expense.id,
      'Combine transaction filters'
    );

    const page = unwrap(
      await repository.getTransactions({
        sort_by: 'amount',
        sort_order: 'desc',
        limit: 1,
      })
    );

    check(
      page.total === 2 &&
      page.hasMore &&
      page.items[0].id === income.id,
      'Sort and paginate transactions'
    );

    const emptyPage = unwrap(
      await repository.getTransactions({
        limit: 1,
        offset: 100,
      })
    );

    check(
      emptyPage.items.length === 0 &&
      emptyPage.total === 2 &&
      !emptyPage.hasMore,
      'Return accurate totals for empty pages'
    );

    const updated = unwrap(
      await repository.updateTransaction(
        expense.id,
        {
          amount_minor: 17500,
          title: 'Updated lunch',
          note: null,
        }
      )
    );

    check(
      updated.amount_minor === 17500 &&
      updated.title === 'Updated lunch' &&
      updated.note === null &&
      updated.created_at === expense.created_at,
      'Update transaction and preserve its identity'
    );

    await database.runAsync(
      `UPDATE categories
       SET is_archived = 1
       WHERE id = ?`,
      'test-food'
    );

    const archivedCategory =
      await repository.createTransaction(input);

    check(
      !archivedCategory.success,
      'Reject new transactions in archived categories'
    );

    const historical = unwrap(
      await repository.updateTransaction(
        expense.id,
        { note: 'Historical expense' }
      )
    );

    check(
      historical.note === 'Historical expense',
      'Allow editing historical transaction details'
    );

    unwrap(
      await repository.deleteTransaction(expense.id)
    );

    const deleted =
      await repository.getTransactionById(expense.id);

    check(
      !deleted.success,
      'Delete transaction successfully'
    );

    const remaining = unwrap(
      await repository.getTransactions()
    );

    check(
      remaining.total === 1 &&
      remaining.items[0].id === income.id,
      'Preserve unrelated transactions'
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
      'Preserve database integrity'
    );

    console.log(
      '===== TRANSACTION REPOSITORY TEST SUMMARY ====='
    );

    console.log(`Passed: ${passed.length}`);
    console.log('Failed: 0');
    console.log('Overall transaction test: PASSED');

    return passed;
  } finally {
    await database.closeAsync();
  }
}
