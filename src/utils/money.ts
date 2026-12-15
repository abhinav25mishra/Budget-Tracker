// Budget Tracker - Safe Financial Arithmetic

import type { MoneyMinor } from '@/types/finance';

// ==================================================
// SAFE FINANCIAL LIMITS
// ==================================================

export const MAX_SAFE_MONEY_MINOR =
  Number.MAX_SAFE_INTEGER;

export const MIN_SAFE_MONEY_MINOR =
  Number.MIN_SAFE_INTEGER;

const MAX_SAFE_MONEY_BIGINT =
  BigInt(MAX_SAFE_MONEY_MINOR);

const MIN_SAFE_MONEY_BIGINT =
  BigInt(MIN_SAFE_MONEY_MINOR);

// ==================================================
// FINANCIAL ARITHMETIC ERROR
// ==================================================

export class MoneyArithmeticError extends Error {
  constructor(message: string) {
    super(message);

    this.name = 'MoneyArithmeticError';
  }
}

// ==================================================
// SAFE MONEY VALIDATION
// ==================================================

export function isSafeMoneyMinor(
  value: unknown
): value is MoneyMinor {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value)
  );
}

export function assertSafeMoneyMinor(
  value: unknown,
  fieldName: string = 'Financial amount'
): MoneyMinor {
  if (!isSafeMoneyMinor(value)) {
    throw new MoneyArithmeticError(
      `${fieldName} must be a safe integer in paise.`
    );
  }

  return value;
}

// ==================================================
// EXACT INTEGER CONVERSION
// ==================================================

export function moneyMinorToBigInt(
  value: unknown
): bigint {
  const amount = assertSafeMoneyMinor(value);

  return BigInt(amount);
}

export function bigIntToMoneyMinor(
  value: bigint
): MoneyMinor {
  if (typeof value !== 'bigint') {
    throw new MoneyArithmeticError(
      'Expected an exact integer financial amount.'
    );
  }

  if (
    value > MAX_SAFE_MONEY_BIGINT ||
    value < MIN_SAFE_MONEY_BIGINT
  ) {
    throw new MoneyArithmeticError(
      'Financial result exceeds the supported safe integer range.'
    );
  }

  return Number(value);
}

// ==================================================
// SAFE MONEY ADDITION
// ==================================================

export function addMoneyMinor(
  first: MoneyMinor,
  second: MoneyMinor
): MoneyMinor {
  const result =
    moneyMinorToBigInt(first) +
    moneyMinorToBigInt(second);

  return bigIntToMoneyMinor(result);
}

// ==================================================
// SAFE MONEY SUBTRACTION
// ==================================================

export function subtractMoneyMinor(
  first: MoneyMinor,
  second: MoneyMinor
): MoneyMinor {
  const result =
    moneyMinorToBigInt(first) -
    moneyMinorToBigInt(second);

  return bigIntToMoneyMinor(result);
}

// ==================================================
// SAFE MONEY SUMMATION
// ==================================================

export function sumMoneyMinor(
  amounts: readonly MoneyMinor[]
): MoneyMinor {
  if (!Array.isArray(amounts)) {
    throw new MoneyArithmeticError(
      'Financial amounts must be provided as an array.'
    );
  }

  let total = BigInt(0);

  for (const amount of amounts) {
    total += moneyMinorToBigInt(amount);
  }

  return bigIntToMoneyMinor(total);
}

// ==================================================
// ACCOUNT BALANCE COMPONENTS
// ==================================================

export interface AccountBalanceComponents {
  opening_balance_minor: MoneyMinor;
  income_minor: MoneyMinor;
  expenses_minor: MoneyMinor;
  incoming_transfers_minor: MoneyMinor;
  outgoing_transfers_minor: MoneyMinor;
}

// ==================================================
// NONNEGATIVE FINANCIAL COMPONENT VALIDATION
// ==================================================

function nonNegativeMoneyToBigInt(
  value: unknown,
  fieldName: string
): bigint {
  const amount = assertSafeMoneyMinor(
    value,
    fieldName
  );

  if (amount < 0) {
    throw new MoneyArithmeticError(
      `${fieldName} cannot be negative.`
    );
  }

  return BigInt(amount);
}

// ==================================================
// EXACT ACCOUNT BALANCE CALCULATION
// ==================================================

export function calculateAccountBalanceMinor(
  components: AccountBalanceComponents
): MoneyMinor {
  if (
    typeof components !== 'object' ||
    components === null ||
    Array.isArray(components)
  ) {
    throw new MoneyArithmeticError(
      'Invalid account balance components.'
    );
  }

  const openingBalance = moneyMinorToBigInt(
    components.opening_balance_minor
  );

  const income = nonNegativeMoneyToBigInt(
    components.income_minor,
    'Total income'
  );

  const expenses = nonNegativeMoneyToBigInt(
    components.expenses_minor,
    'Total expenses'
  );

  const incomingTransfers = nonNegativeMoneyToBigInt(
    components.incoming_transfers_minor,
    'Incoming transfers'
  );

  const outgoingTransfers = nonNegativeMoneyToBigInt(
    components.outgoing_transfers_minor,
    'Outgoing transfers'
  );

  const balance =
    openingBalance +
    income -
    expenses +
    incomingTransfers -
    outgoingTransfers;

  return bigIntToMoneyMinor(balance);
}
