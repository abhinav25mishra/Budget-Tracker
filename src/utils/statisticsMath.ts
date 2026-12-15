import {
  bigIntToMoneyMinor,
  moneyMinorToBigInt,
} from '@/utils/money';

export interface StatisticsRow {
  transaction_date: string;
  type: 'income' | 'expense';
  amount_minor: number;
  category_id: string;
  category_name: string;
  payment_method: string;
}

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  debit_card: 'Debit card',
  credit_card: 'Credit card',
  bank_transfer: 'Bank transfer',
  wallet: 'Digital wallet',
  cheque: 'Cheque',
  other: 'Other',
};

export function buildMonthlyStatistics(
  rows: StatisticsRow[],
  month: string,
  previousMonth: string,
  days: number,
) {
  if (!Number.isInteger(days) || days < 28 || days > 31) {
    throw new Error('Invalid month length.');
  }

  const zero = BigInt(0);

  let income = zero;
  let expenses = zero;
  let previousIncome = zero;
  let previousExpenses = zero;
  let count = 0;
  let expenseCount = 0;

  const categories = new Map<
    string,
    { label: string; amount: bigint }
  >();

  const methods = new Map<
    string,
    { label: string; amount: bigint }
  >();

  const weeks = Array.from(
    { length: Math.ceil(days / 7) },
    () => zero
  );

  function accumulate(
    map: Map<string, { label: string; amount: bigint }>,
    key: string,
    label: string,
    amount: bigint,
  ) {
    map.set(key, {
      label,
      amount: (map.get(key)?.amount ?? zero) + amount,
    });
  }

  for (const row of rows) {
    const value = moneyMinorToBigInt(row.amount_minor);

    if (
      value <= zero ||
      (row.type !== 'income' && row.type !== 'expense')
    ) {
      throw new Error('Invalid transaction data.');
    }

    const key = row.transaction_date.slice(0, 7);

    if (key === previousMonth) {
      if (row.type === 'income') {
        previousIncome += value;
      } else {
        previousExpenses += value;
      }

      continue;
    }

    if (key !== month) continue;

    count += 1;

    if (row.type === 'income') {
      income += value;
      continue;
    }

    expenses += value;
    expenseCount += 1;

    const day = Number(row.transaction_date.slice(8, 10));

    if (!Number.isInteger(day) || day < 1 || day > days) {
      throw new Error('Invalid expense date.');
    }

    weeks[Math.floor((day - 1) / 7)] += value;

    accumulate(
      categories,
      row.category_id,
      row.category_name,
      value
    );

    accumulate(
      methods,
      row.payment_method,
      PAYMENT_LABELS[row.payment_method] ?? 'Other',
      value
    );
  }

  function breakdown(
    map: Map<string, { label: string; amount: bigint }>
  ) {
    return Array.from(map.entries())
      .map(([id, item]) => ({
        id,
        label: item.label,
        amount: bigIntToMoneyMinor(item.amount),
      }))
      .sort(
        (a, b) =>
          b.amount - a.amount ||
          a.label.localeCompare(b.label)
      );
  }

  return {
    month,
    previousMonth,
    income: bigIntToMoneyMinor(income),
    expenses: bigIntToMoneyMinor(expenses),
    net: bigIntToMoneyMinor(income - expenses),
    previousIncome: bigIntToMoneyMinor(previousIncome),
    previousExpenses: bigIntToMoneyMinor(previousExpenses),
    expenseChange: bigIntToMoneyMinor(expenses - previousExpenses),
    averageDaily: bigIntToMoneyMinor(expenses / BigInt(days)),
    count,
    expenseCount,
    categories: breakdown(categories),
    paymentMethods: breakdown(methods),
    weeks: weeks.map((amount, index) => ({
      id: String(index),
      label: (index * 7 + 1) + '–' + Math.min((index + 1) * 7, days),
      amount: bigIntToMoneyMinor(amount),
    })),
  };
}
