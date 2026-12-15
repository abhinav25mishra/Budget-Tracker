import { getDatabase } from '@/database/connection';

import {
  buildMonthlyStatistics,
} from '@/utils/statisticsMath';

import type {
  StatisticsRow,
} from '@/utils/statisticsMath';

import {
  monthBounds,
  shiftBudgetMonth,
} from '@/utils/budgetMath';

export async function loadMonthlyStatistics(month: string) {
  const period = monthBounds(month);

  const previous = monthBounds(
    shiftBudgetMonth(month, -1)
  );

  const database = await getDatabase();

  const rows = await database.getAllAsync<StatisticsRow>(
    `SELECT
       t.transaction_date,
       t.type,
       t.amount_minor,
       t.category_id,
       c.name AS category_name,
       t.payment_method
     FROM transactions t
     JOIN categories c ON c.id = t.category_id
     WHERE t.transaction_date BETWEEN ? AND ?`,
    [previous.start, period.end]
  );

  return buildMonthlyStatistics(
    rows,
    period.key,
    previous.key,
    period.days
  );
}

export type MonthlyStatistics = Awaited<
  ReturnType<typeof loadMonthlyStatistics>
>;
