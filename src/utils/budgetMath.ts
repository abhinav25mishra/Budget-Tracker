import type { BudgetStatus } from '@/types/finance';
import {
  bigIntToMoneyMinor,
  moneyMinorToBigInt,
} from '@/utils/money';

export function localBudgetDate(date = new Date()): string {
  if (!Number.isFinite(date.getTime())) {
    throw new Error('Invalid date.');
  }

  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function monthBounds(key: string) {
  if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(key)) {
    throw new Error('Invalid budget month.');
  }

  const [year, month] = key.split('-').map(Number);
  const days = new Date(year, month, 0).getDate();

  return {
    key,
    start: key + '-01',
    end: key + '-' + String(days).padStart(2, '0'),
    label: new Date(year, month - 1, 1).toLocaleDateString(
      'en-IN',
      { month: 'long', year: 'numeric' }
    ),
    days,
  };
}

export function shiftBudgetMonth(key: string, delta: number): string {
  monthBounds(key);
  const [year, month] = key.split('-').map(Number);

  return localBudgetDate(
    new Date(year, month - 1 + delta, 1)
  ).slice(0, 7);
}

export function calculateBudgetUsage(
  limit: number,
  spent: number,
  threshold: number,
) {
  const cap = moneyMinorToBigInt(limit);
  const used = moneyMinorToBigInt(spent);

  if (
    cap <= BigInt(0) ||
    used < BigInt(0) ||
    !Number.isInteger(threshold) ||
    threshold < 1 ||
    threshold > 100
  ) {
    throw new Error('Invalid budget calculation input.');
  }

  const status: BudgetStatus =
    used > cap ? 'exceeded'
    : used === cap ? 'limit_reached'
    : used * BigInt(100) >= cap * BigInt(threshold)
      ? 'warning'
      : 'safe';

  return {
    spent_minor: spent,
    remaining_minor: bigIntToMoneyMinor(cap - used),
    usage_percentage: spent / limit * 100,
    status,
  };
}

export function calculateSafeSpend(
  limit: number,
  spent: number,
  available: number,
  daysRemaining: number,
) {
  const remaining =
    moneyMinorToBigInt(limit) - moneyMinorToBigInt(spent);

  const cash = moneyMinorToBigInt(available);

  if (
    limit <= 0 ||
    spent < 0 ||
    !Number.isSafeInteger(daysRemaining) ||
    daysRemaining < 1
  ) {
    throw new Error('Invalid daily budget calculation input.');
  }

  const smaller = remaining < cash ? remaining : cash;
  const pool = smaller > BigInt(0) ? smaller : BigInt(0);

  return {
    daily_minor: bigIntToMoneyMinor(pool / BigInt(daysRemaining)),
    remaining_budget_minor: bigIntToMoneyMinor(remaining),
    available_minor: available > 0 ? available : 0,
    days_remaining: daysRemaining,
  };
}

export interface AccountMovement {
  id: string;
  type: string;
  is_archived: number;
  delta: number;
}

export function calculateAvailableCash(
  rows: AccountMovement[]
): number {
  const accounts = new Map<
    string,
    { total: bigint; liquid: boolean }
  >();

  for (const row of rows) {
    const account = accounts.get(row.id) ?? {
      total: BigInt(0),
      liquid:
        row.is_archived === 0 &&
        ['cash', 'bank', 'wallet'].includes(row.type),
    };

    account.total += moneyMinorToBigInt(row.delta);
    accounts.set(row.id, account);
  }

  let available = BigInt(0);

  for (const account of accounts.values()) {
    if (account.liquid || account.total < BigInt(0)) {
      available += account.total;
    }
  }

  return bigIntToMoneyMinor(
    available > BigInt(0) ? available : BigInt(0)
  );
}
