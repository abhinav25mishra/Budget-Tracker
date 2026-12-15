import type { SQLiteDatabase } from 'expo-sqlite';

import { getDatabase } from '@/database/connection';
import { readSafeToSpend } from '@/services/budgetService';
import { AccountRepository } from '@/database/repositories/accountRepository';
import { TransactionRepository } from '@/database/repositories/transactionRepository';

import type { DatabaseResult } from '@/types/database';

import {
  buildDashboardMetrics,
  getDashboardPeriod,
} from '@/utils/dashboardMetrics';

import type {
  DashboardMovement,
} from '@/utils/dashboardMetrics';

function unwrap<T>(result: DatabaseResult<T>): T {
  if (!result.success) {
    throw new Error(result.error.message);
  }
  return result.data;
}

async function readSnapshot(database: SQLiteDatabase, now: Date) {
  const period = getDashboardPeriod(now);

  const totalBalance = unwrap(
    await new AccountRepository(database)
      .getTotalBalance({ includeArchived: true })
  );

  const rows = await database.getAllAsync<DashboardMovement>(
    `SELECT
      t.transaction_date,
      t.type,
      t.amount_minor,
      t.category_id,
      c.name AS category_name,
      c.icon AS category_icon,
      c.color AS category_color
    FROM transactions t
    INNER JOIN categories c ON c.id = t.category_id
    WHERE t.transaction_date BETWEEN ? AND ?`,
    [period.startDate, period.endDate]
  );

  const recent = unwrap(
    await new TransactionRepository(database).getTransactions({
      sort_by: 'date',
      sort_order: 'desc',
      limit: 5,
      offset: 0,
    })
  );

  const metrics = buildDashboardMetrics(rows, totalBalance, period);

  const safeToSpend = await readSafeToSpend(
    database, now, metrics.summary.total_expenses_minor
  );

  return {
    ...metrics,
    safeToSpend,
    monthLabel: period.monthLabel,
    recentTransactions: recent.items,
  };
}

export type DashboardSnapshot =
  Awaited<ReturnType<typeof readSnapshot>>;

export async function loadDashboardSnapshot(): Promise<DashboardSnapshot> {
  const database = await getDatabase();
  const now = new Date();

  let snapshot: DashboardSnapshot | undefined;

  // Consistent, read-only financial snapshot.
  await database.withExclusiveTransactionAsync(async transaction => {
    snapshot = await readSnapshot(transaction, now);
  });

  if (!snapshot) {
    throw new Error('Dashboard snapshot could not be loaded.');
  }

  return snapshot;
}
