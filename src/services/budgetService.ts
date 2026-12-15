import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { getDatabase } from '@/database/connection';
import type { BudgetWithUsage, Budget } from '@/types/finance';
import {
  bigIntToMoneyMinor,
  moneyMinorToBigInt,
} from '@/utils/money';

import {
  calculateAvailableCash,
  calculateBudgetUsage,
  calculateSafeSpend,
  localBudgetDate,
  monthBounds,
} from '@/utils/budgetMath';

import type { AccountMovement } from '@/utils/budgetMath';

type BudgetRow = Omit<Budget, 'is_active'> & {
  is_active: number;
  category_name: string | null;
};

export type BudgetDetails = BudgetWithUsage & {
  category_name: string | null;
};

export interface BudgetForm {
  name: string;
  month: string;
  category_id: string | null;
  limit_minor: number;
  alert_threshold: number;
}

async function readBudgetMonth(
  database: SQLiteDatabase,
  month: string
) {
  const period = monthBounds(month);

  const rows = await database.getAllAsync<BudgetRow>(
    `SELECT b.*, c.name AS category_name
     FROM budgets b
     LEFT JOIN categories c ON c.id = b.category_id
     WHERE b.period_start = ? AND b.period_end = ?
     ORDER BY b.category_id IS NOT NULL, b.name COLLATE NOCASE`,
    [period.start, period.end]
  );

  const expenses = await database.getAllAsync<{
    category_id: string;
    amount_minor: number;
  }>(
    `SELECT category_id, amount_minor
     FROM transactions
     WHERE type = 'expense'
     AND transaction_date BETWEEN ? AND ?`,
    [period.start, period.end]
  );

  let total = BigInt(0);
  const byCategory = new Map<string, bigint>();

  for (const expense of expenses) {
    const amount = moneyMinorToBigInt(expense.amount_minor);

    if (amount <= BigInt(0)) {
      throw new Error('Invalid expense amount.');
    }

    total += amount;

    byCategory.set(
      expense.category_id,
      (byCategory.get(expense.category_id) ?? BigInt(0)) + amount
    );
  }

  const budgets: BudgetDetails[] = rows.map(row => {
    const spent = bigIntToMoneyMinor(
      row.category_id === null
        ? total
        : byCategory.get(row.category_id) ?? BigInt(0)
    );

    return {
      ...row,
      is_active: row.is_active === 1,
      ...calculateBudgetUsage(
        row.limit_minor,
        spent,
        row.alert_threshold
      ),
    };
  });

  const categories = await database.getAllAsync<{
    id: string;
    name: string;
  }>(
    `SELECT id, name
     FROM categories
     WHERE type = 'expense' AND is_archived = 0
     ORDER BY name COLLATE NOCASE`
  );

  return {
    month: period.key,
    budgets,
    categories,
    totalSpent: bigIntToMoneyMinor(total),
  };
}

export type BudgetMonthSnapshot = Awaited<
  ReturnType<typeof readBudgetMonth>
>;

export async function loadBudgetMonth(
  month: string
): Promise<BudgetMonthSnapshot> {
  const database = await getDatabase();

  let result: BudgetMonthSnapshot | undefined;

  await database.withExclusiveTransactionAsync(async transaction => {
    result = await readBudgetMonth(transaction, month);
  });

  if (!result) {
    throw new Error('Could not read budgets.');
  }

  return result;
}

export async function saveBudget(
  input: BudgetForm,
  id?: string
) {
  const period = monthBounds(input.month);
  const name = input.name.trim();

  if (!name || name.length > 100) {
    throw new Error('Enter a name of up to 100 characters.');
  }

  calculateBudgetUsage(
    input.limit_minor,
    0,
    input.alert_threshold
  );

  const database = await getDatabase();
  const now = Date.now();

  await database.withExclusiveTransactionAsync(async transaction => {
    if (id) {
      const update = await transaction.runAsync(
        `UPDATE budgets
         SET name = ?,
             limit_minor = ?,
             alert_threshold = ?,
             updated_at = ?
         WHERE id = ?
         AND period_start = ?
         AND period_end = ?`,
        [
          name,
          input.limit_minor,
          input.alert_threshold,
          now,
          id,
          period.start,
          period.end,
        ]
      );

      if (update.changes !== 1) {
        throw new Error('Budget no longer exists.');
      }

      return;
    }

    if (input.category_id !== null) {
      const category = await transaction.getFirstAsync<{
        id: string;
      }>(
        `SELECT id FROM categories
         WHERE id = ?
         AND type = 'expense'
         AND is_archived = 0`,
        [input.category_id]
      );

      if (!category) {
        throw new Error('Select an active expense category.');
      }
    }

    const duplicate = await transaction.getFirstAsync<{
      id: string;
    }>(
      `SELECT id FROM budgets
       WHERE period_start = ?
       AND period_end = ?
       AND category_id IS ?
       AND currency = 'INR'`,
      [period.start, period.end, input.category_id]
    );

    if (duplicate) {
      throw new Error(
        'A budget already exists for this month and category. ' +
        'Edit or resume it instead.'
      );
    }

    await transaction.runAsync(
      `INSERT INTO budgets (
        id, category_id, name, limit_minor, currency,
        period_start, period_end, alert_threshold,
        is_active, created_at, updated_at
       )
       VALUES (?, ?, ?, ?, 'INR', ?, ?, ?, 1, ?, ?)`,
      [
        randomUUID(),
        input.category_id,
        name,
        input.limit_minor,
        period.start,
        period.end,
        input.alert_threshold,
        now,
        now,
      ]
    );
  });
}

export async function setBudgetActive(
  id: string,
  active: boolean
) {
  const database = await getDatabase();

  const result = await database.runAsync(
    `UPDATE budgets
     SET is_active = ?, updated_at = ?
     WHERE id = ?`,
    [active ? 1 : 0, Date.now(), id]
  );

  if (result.changes !== 1) {
    throw new Error('Budget no longer exists.');
  }
}

export async function deleteBudget(id: string) {
  const database = await getDatabase();

  const result = await database.runAsync(
    'DELETE FROM budgets WHERE id = ?',
    [id]
  );

  if (result.changes !== 1) {
    throw new Error('Budget no longer exists.');
  }
}

export async function readSafeToSpend(
  database: SQLiteDatabase,
  now: Date,
  spent: number
) {
  const today = localBudgetDate(now);
  const period = monthBounds(today.slice(0, 7));

  const overall = await database.getFirstAsync<{
    limit_minor: number;
  }>(
    `SELECT limit_minor FROM budgets
     WHERE category_id IS NULL
     AND is_active = 1
     AND period_start = ?
     AND period_end = ?`,
    [period.start, period.end]
  );

  if (!overall) {
    return null;
  }

  const movements = await database.getAllAsync<AccountMovement>(
    `WITH movements AS (
       SELECT id AS account_id,
              opening_balance_minor AS delta
       FROM accounts

       UNION ALL

       SELECT account_id,
              CASE WHEN type = 'income'
                   THEN amount_minor
                   ELSE -amount_minor END
       FROM transactions
       WHERE transaction_date <= ?

       UNION ALL

       SELECT from_account_id, -amount_minor
       FROM transfers
       WHERE transfer_date <= ?

       UNION ALL

       SELECT to_account_id, amount_minor
       FROM transfers
       WHERE transfer_date <= ?
     )
     SELECT a.id, a.type, a.is_archived, m.delta
     FROM movements m
     JOIN accounts a ON a.id = m.account_id`,
    [today, today, today]
  );

  return calculateSafeSpend(
    overall.limit_minor,
    spent,
    calculateAvailableCash(movements),
    period.days - now.getDate() + 1
  );
}
