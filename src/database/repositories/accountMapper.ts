// Budget Tracker - Account Database Row Mapping

import type {
  Account,
  AccountWithBalance,
  Timestamp,
} from '@/types/finance';

import {
  RepositoryError,
  validateEntityId,
  validateMoneyMinor,
  fromSQLiteBoolean,
} from './baseRepository';

import {
  validateAccountName,
  validateAccountType,
  validateOpeningBalance,
  validateAccountCurrency,
  validateAccountIcon,
  validateAccountColor,
} from './accountValidation';

// ==================================================
// SQLITE ACCOUNT ROW TYPES
// ==================================================

export interface AccountRow {
  id: string;
  name: string;
  type: string;
  opening_balance_minor: number;
  currency: string;
  icon: string;
  color: string;
  is_archived: number;
  created_at: number;
  updated_at: number;
}

export interface AccountWithBalanceRow
  extends AccountRow {
  balance_minor: number;
}

// ==================================================
// STORED TIMESTAMP VALIDATION
// ==================================================

function validateStoredTimestamp(
  value: unknown,
  fieldName: string
): Timestamp {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new RepositoryError(
      'QUERY_FAILED',
      `Invalid stored ${fieldName}.`,
      'mapAccountRow'
    );
  }

  return value;
}

// ==================================================
// STORED ROW VALIDATION
// ==================================================

function assertValidRow(
  row: unknown
): void {
  if (
    typeof row !== 'object' ||
    row === null ||
    Array.isArray(row)
  ) {
    throw new RepositoryError(
      'QUERY_FAILED',
      'Invalid account database row.',
      'mapAccountRow'
    );
  }
}

// ==================================================
// MAPPING ERROR NORMALIZATION
// ==================================================

function createMappingError(
  operation: string,
  cause: unknown
): RepositoryError {
  return new RepositoryError(
    'QUERY_FAILED',
    'Stored account data could not be mapped safely.',
    operation,
    cause
  );
}

// ==================================================
// ACCOUNT ROW MAPPING
// ==================================================

export function mapAccountRow(
  row: AccountRow
): Account {
  try {
    assertValidRow(row);

    const createdAt = validateStoredTimestamp(
      row.created_at,
      'creation timestamp'
    );

    const updatedAt = validateStoredTimestamp(
      row.updated_at,
      'update timestamp'
    );

    return {
      id: validateEntityId(
        row.id,
        'Account ID'
      ),

      name: validateAccountName(row.name),

      type: validateAccountType(row.type),

      opening_balance_minor:
        validateOpeningBalance(
          row.opening_balance_minor
        ),

      currency:
        validateAccountCurrency(row.currency),

      icon: validateAccountIcon(row.icon),

      color: validateAccountColor(row.color),

      is_archived:
        fromSQLiteBoolean(row.is_archived),

      created_at: createdAt,

      updated_at: updatedAt,
    };
  } catch (error) {
    throw createMappingError(
      'mapAccountRow',
      error
    );
  }
}

// ==================================================
// MULTIPLE ACCOUNT ROW MAPPING
// ==================================================

export function mapAccountRows(
  rows: readonly AccountRow[]
): Account[] {
  if (!Array.isArray(rows)) {
    throw new RepositoryError(
      'QUERY_FAILED',
      'Invalid account database row collection.',
      'mapAccountRows'
    );
  }

  return rows.map(
    (row) => mapAccountRow(row)
  );
}

// ==================================================
// ACCOUNT WITH BALANCE MAPPING
// ==================================================

export function mapAccountWithBalanceRow(
  row: AccountWithBalanceRow
): AccountWithBalance {
  try {
    const account = mapAccountRow(row);

    const balance = validateMoneyMinor(
      row.balance_minor,
      'Account balance',
      true,
      true
    );

    return {
      ...account,
      balance_minor: balance,
    };
  } catch (error) {
    throw createMappingError(
      'mapAccountWithBalanceRow',
      error
    );
  }
}

// ==================================================
// MULTIPLE ACCOUNT WITH BALANCE ROW MAPPING
// ==================================================

export function mapAccountWithBalanceRows(
  rows: readonly AccountWithBalanceRow[]
): AccountWithBalance[] {
  if (!Array.isArray(rows)) {
    throw new RepositoryError(
      'QUERY_FAILED',
      'Invalid account balance row collection.',
      'mapAccountWithBalanceRows'
    );
  }

  return rows.map(
    (row) => mapAccountWithBalanceRow(row)
  );
}
