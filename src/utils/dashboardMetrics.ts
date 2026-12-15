import type {
  CategorySpendingSummary,
  FinancialSummary,
  TransactionType,
} from '@/types/finance';

import {
  bigIntToMoneyMinor,
  moneyMinorToBigInt,
} from '@/utils/money';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export interface DashboardMovement {
  transaction_date: string;
  type: TransactionType;
  amount_minor: number;
  category_id: string;
  category_name: string;
  category_icon: string;
  category_color: string;
}

function localDate(date: Date): string {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function getDashboardPeriod(now = new Date()) {
  if (!Number.isFinite(now.getTime())) {
    throw new Error('Invalid dashboard date.');
  }

  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() + index - 5,
      1
    );

    return {
      key: localDate(date).slice(0, 7),
      label: MONTH_NAMES[date.getMonth()] + ' ' + date.getFullYear(),
    };
  });

  return {
    months,
    currentMonth: months[5].key,
    monthLabel: months[5].label,
    startDate: months[0].key + '-01',
    endDate: localDate(new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0
    )),
  };
}

interface Bucket {
  income: bigint;
  expenses: bigint;
  count: number;
}

export function buildDashboardMetrics(
  rows: DashboardMovement[],
  totalBalance: number,
  period: ReturnType<typeof getDashboardPeriod>,
) {
  const buckets = new Map<string, Bucket>();

  for (const month of period.months) {
    buckets.set(month.key, {
      income: BigInt(0),
      expenses: BigInt(0),
      count: 0,
    });
  }

  const spending = new Map<string, {
    row: DashboardMovement;
    total: bigint;
    count: number;
  }>();

  for (const row of rows) {
    const monthKey = row.transaction_date.slice(0, 7);
    const bucket = buckets.get(monthKey);

    if (!bucket) {
      throw new Error('Transaction outside the dashboard period.');
    }

    const amount = moneyMinorToBigInt(row.amount_minor);

    if (amount <= BigInt(0)) {
      throw new Error('Invalid transaction amount.');
    }

    if (row.type === 'income') {
      bucket.income += amount;
    } else if (row.type === 'expense') {
      bucket.expenses += amount;

      if (monthKey === period.currentMonth) {
        const item = spending.get(row.category_id) ?? {
          row,
          total: BigInt(0),
          count: 0,
        };

        item.total += amount;
        item.count += 1;
        spending.set(row.category_id, item);
      }
    } else {
      throw new Error('Invalid transaction type.');
    }

    bucket.count += 1;
  }

  const monthlyTrend = period.months.map(month => {
    const bucket = buckets.get(month.key);

    if (!bucket) {
      throw new Error('Missing month totals.');
    }

    return {
      ...month,
      income_minor: bigIntToMoneyMinor(bucket.income),
      expenses_minor: bigIntToMoneyMinor(bucket.expenses),
      net_minor: bigIntToMoneyMinor(bucket.income - bucket.expenses),
      transaction_count: bucket.count,
    };
  });

  const current = monthlyTrend[5];

  const summary: FinancialSummary = {
    total_balance_minor: bigIntToMoneyMinor(
      moneyMinorToBigInt(totalBalance)
    ),
    total_income_minor: current.income_minor,
    total_expenses_minor: current.expenses_minor,
    net_cash_flow_minor: current.net_minor,
    transaction_count: current.transaction_count,
    currency: 'INR',
  };

  const categorySpending: CategorySpendingSummary[] =
    Array.from(spending.values())
      .map(({ row, total, count }) => {
        const amount = bigIntToMoneyMinor(total);

        return {
          category_id: row.category_id,
          category_name: row.category_name,
          category_icon: row.category_icon,
          category_color: row.category_color,
          total_amount_minor: amount,
          transaction_count: count,
          percentage: summary.total_expenses_minor > 0
            ? amount / summary.total_expenses_minor * 100
            : 0,
        };
      })
      .sort((a, b) =>
        b.total_amount_minor - a.total_amount_minor ||
        a.category_name.localeCompare(b.category_name)
      );

  return { summary, monthlyTrend, categorySpending };
}

export function formatDashboardMoney(value: number): string {
  const amount = moneyMinorToBigInt(value);
  const negative = amount < BigInt(0);
  const absolute = negative ? -amount : amount;

  const rupees = Number(
    absolute / BigInt(100)
  ).toLocaleString('en-IN');

  const paise = (absolute % BigInt(100))
    .toString()
    .padStart(2, '0');

  return (negative ? '-₹' : '₹') + rupees + '.' + paise;
}
