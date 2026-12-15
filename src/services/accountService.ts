import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';

import { getDatabase } from '@/database/connection';
import { AccountRepository } from '@/database/repositories/accountRepository';
import { useFinanceStore } from '@/store/useFinanceStore';

import type { DatabaseResult } from '@/types/database';
import type {
  AccountWithBalance,
  AccountType,
  Transfer,
} from '@/types/finance';

import {
  moneyMinorToBigInt,
  bigIntToMoneyMinor,
} from '@/utils/money';

import {
  getTodayLocalDate,
} from '@/utils/transactionFormat';

export interface AccountForm {
  name: string;
  type: AccountType;
  opening_balance_minor: number;
}

export interface TransferForm {
  from_account_id: string;
  to_account_id: string;
  amount_minor: number;
  transfer_date: string;
  note: string | null;
}

export type TransferDetails = Transfer & {
  from_name: string;
  to_name: string;
};

export const ACCOUNT_TYPES: {
  value: AccountType;
  label: string;
  icon: string;
  color: string;
}[] = [
  {
    value: 'cash',
    label: 'Cash',
    icon: 'cash-outline',
    color: '#16A34A',
  },
  {
    value: 'bank',
    label: 'Bank account',
    icon: 'business-outline',
    color: '#2563EB',
  },
  {
    value: 'wallet',
    label: 'Digital wallet',
    icon: 'wallet-outline',
    color: '#7C3AED',
  },
  {
    value: 'credit_card',
    label: 'Credit card',
    icon: 'wallet-outline',
    color: '#DC2626',
  },
  {
    value: 'other',
    label: 'Other account',
    icon: 'wallet-outline',
    color: '#64748B',
  },
];

function unwrap<T>(result: DatabaseResult<T>): T {
  if (!result.success) {
    throw new Error(result.error.message);
  }

  return result.data;
}

export function parseOpeningBalance(input: string): number {
  const value = input.trim();

  if (!/^-?\d+(?:\.\d{1,2})?$/.test(value) || value.length > 21) {
    throw new Error('Enter a valid balance with up to two decimal places.');
  }

  const negative = value.startsWith('-');
  const [whole, fraction = ''] = value.replace(/^-/, '').split('.');

  const amount =
    BigInt(whole) * BigInt(100) +
    BigInt(fraction.padEnd(2, '0'));

  return bigIntToMoneyMinor(negative ? -amount : amount);
}

async function readWorkspace(database: SQLiteDatabase) {
  const repository = new AccountRepository(database);

  const accounts = unwrap(
    await repository.getAccountsWithBalances({
      includeArchived: true,
    })
  );

  const total = unwrap(
    await repository.getTotalBalance({
      includeArchived: true,
    })
  );

  const setting = await database.getFirstAsync<{ value: string }>(
    `SELECT value FROM settings
     WHERE key = 'default_account_id'
     AND value_type = 'string'`
  );

  const defaultAccountId = setting?.value ?? null;

  const transfers = await database.getAllAsync<TransferDetails>(
    `SELECT t.*,
            a.name AS from_name,
            b.name AS to_name
     FROM transfers t
     JOIN accounts a ON a.id = t.from_account_id
     JOIN accounts b ON b.id = t.to_account_id
     ORDER BY t.transfer_date DESC, t.created_at DESC, t.id DESC`
  );

  return {
    accounts,
    total,
    defaultAccountId,
    transfers,
  };
}

export type AccountWorkspace = Awaited<
  ReturnType<typeof readWorkspace>
>;

export async function loadAccountWorkspace(): Promise<AccountWorkspace> {
  const database = await getDatabase();

  let result: AccountWorkspace | undefined;

  await database.withExclusiveTransactionAsync(async transaction => {
    result = await readWorkspace(transaction);
  });

  if (!result) {
    throw new Error('Could not load accounts.');
  }

  const active = result.accounts
    .filter(account => !account.is_archived)
    .sort((a, b) =>
      Number(b.id === result?.defaultAccountId) -
      Number(a.id === result?.defaultAccountId)
    );

  useFinanceStore.setState({ accounts: active });

  return result;
}

export async function saveAccount(input: AccountForm, id?: string) {
  const selected = ACCOUNT_TYPES.find(
    item => item.value === input.type
  );

  if (!selected) {
    throw new Error('Select a valid account type.');
  }

  const database = await getDatabase();
  const repository = new AccountRepository(database);

  if (id) {
    const previous = unwrap(
      await repository.getAccountById(id)
    );

    const balance = unwrap(
      await repository.getAccountBalance(id)
    );

    bigIntToMoneyMinor(
      moneyMinorToBigInt(balance) -
      moneyMinorToBigInt(previous.opening_balance_minor) +
      moneyMinorToBigInt(input.opening_balance_minor)
    );

    unwrap(await repository.updateAccount(id, {
      ...input,
      icon: previous.type === input.type
        ? previous.icon : selected.icon,
      color: previous.type === input.type
        ? previous.color : selected.color,
    }));

    return;
  }

  unwrap(await repository.createAccount({
    ...input,
    currency: 'INR',
    icon: selected.icon,
    color: selected.color,
    is_archived: false,
  }));
}

export async function changeAccountArchive(
  id: string,
  archived: boolean
) {
  const database = await getDatabase();

  const repository = new AccountRepository(database);

  if (archived) {
    unwrap(await repository.archiveAccount(id));
  } else {
    unwrap(await repository.restoreAccount(id));
  }
}

export async function removeAccount(id: string) {
  const database = await getDatabase();

  unwrap(
    await new AccountRepository(database).deleteAccount(id)
  );
}

export async function setDefaultAccount(id: string) {
  const database = await getDatabase();

  await database.withExclusiveTransactionAsync(async transaction => {
    const account = await transaction.getFirstAsync<{ id: string }>(
      `SELECT id FROM accounts
       WHERE id = ? AND is_archived = 0`,
      [id]
    );

    if (!account) {
      throw new Error('Select an active account.');
    }

    await transaction.runAsync(
      `INSERT INTO settings (
         key, value, value_type, updated_at
       )
       VALUES ('default_account_id', ?, 'string', ?)
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         value_type = excluded.value_type,
         updated_at = excluded.updated_at`,
      [id, Date.now()]
    );
  });
}

function validateTransfer(input: TransferForm) {
  if (
    !input.from_account_id ||
    !input.to_account_id ||
    input.from_account_id === input.to_account_id
  ) {
    throw new Error('Choose two different accounts.');
  }

  if (
    !Number.isSafeInteger(input.amount_minor) ||
    input.amount_minor <= 0
  ) {
    throw new Error('Enter a valid positive transfer amount.');
  }

  const date = input.transfer_date;

  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Use the date format YYYY-MM-DD.');
  }

  const parsed = new Date(date + 'T00:00:00Z');

  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error('Enter a valid calendar date.');
  }

  if (date > getTodayLocalDate()) {
    throw new Error('Transfers cannot be dated in the future.');
  }

  if (input.note && input.note.length > 500) {
    throw new Error('Transfer notes cannot exceed 500 characters.');
  }
}

function verifyBalanceChanges(
  accounts: AccountWithBalance[],
  previous: Transfer | null,
  next: TransferForm | null
) {
  const changes = new Map<string, bigint>();

  function add(id: string, amount: bigint) {
    changes.set(id, (changes.get(id) ?? BigInt(0)) + amount);
  }

  if (previous) {
    const value = moneyMinorToBigInt(previous.amount_minor);

    add(previous.from_account_id, value);
    add(previous.to_account_id, -value);
  }

  if (next) {
    const value = moneyMinorToBigInt(next.amount_minor);

    add(next.from_account_id, -value);
    add(next.to_account_id, value);
  }

  for (const [id, change] of changes.entries()) {
    const account = accounts.find(item => item.id === id);

    if (!account) {
      throw new Error('A transfer account no longer exists.');
    }

    bigIntToMoneyMinor(
      moneyMinorToBigInt(account.balance_minor) + change
    );
  }
}

export async function saveTransfer(
  input: TransferForm,
  id?: string
) {
  validateTransfer(input);

  const database = await getDatabase();

  await database.withExclusiveTransactionAsync(async transaction => {
    const repository = new AccountRepository(transaction);

    const accounts = unwrap(
      await repository.getAccountsWithBalances({
        includeArchived: true,
      })
    );

    const previous = id
      ? await transaction.getFirstAsync<Transfer>(
          'SELECT * FROM transfers WHERE id = ?',
          [id]
        )
      : null;

    if (id && !previous) {
      throw new Error('Transfer no longer exists.');
    }

    const from = accounts.find(
      item => item.id === input.from_account_id
    );

    const to = accounts.find(
      item => item.id === input.to_account_id
    );

    if (!from || !to) {
      throw new Error('Select existing accounts.');
    }

    if (
      (from.is_archived && previous?.from_account_id !== from.id) ||
      (to.is_archived && previous?.to_account_id !== to.id)
    ) {
      throw new Error('New transfers require active accounts.');
    }

    if (from.currency !== 'INR' || to.currency !== 'INR') {
      throw new Error('Transfer accounts must use INR.');
    }

    verifyBalanceChanges(accounts, previous, input);

    const now = Date.now();
    const note = input.note?.trim() || null;

    if (id) {
      const result = await transaction.runAsync(
        `UPDATE transfers
         SET from_account_id = ?,
             to_account_id = ?,
             amount_minor = ?,
             transfer_date = ?,
             note = ?,
             updated_at = ?
         WHERE id = ?`,
        [
          input.from_account_id,
          input.to_account_id,
          input.amount_minor,
          input.transfer_date,
          note,
          now,
          id,
        ]
      );

      if (result.changes !== 1) {
        throw new Error('Transfer could not be updated.');
      }

      return;
    }

    await transaction.runAsync(
      `INSERT INTO transfers (
         id, from_account_id, to_account_id,
         amount_minor, currency, note, transfer_date,
         created_at, updated_at
       )
       VALUES (?, ?, ?, ?, 'INR', ?, ?, ?, ?)`,
      [
        randomUUID(),
        input.from_account_id,
        input.to_account_id,
        input.amount_minor,
        note,
        input.transfer_date,
        now,
        now,
      ]
    );
  });
}

export async function removeTransfer(id: string) {
  const database = await getDatabase();

  await database.withExclusiveTransactionAsync(async transaction => {
    const previous = await transaction.getFirstAsync<Transfer>(
      'SELECT * FROM transfers WHERE id = ?',
      [id]
    );

    if (!previous) {
      throw new Error('Transfer no longer exists.');
    }

    const accounts = unwrap(
      await new AccountRepository(transaction)
        .getAccountsWithBalances({ includeArchived: true })
    );

    verifyBalanceChanges(accounts, previous, null);

    const result = await transaction.runAsync(
      'DELETE FROM transfers WHERE id = ?',
      [id]
    );

    if (result.changes !== 1) {
      throw new Error('Transfer could not be deleted.');
    }
  });
}
