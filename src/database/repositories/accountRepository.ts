// Budget Tracker - Account Repository

import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  Account,
  AccountWithBalance,
  CreateAccountInput,
  UpdateAccountInput,
  EntityId,
  MoneyMinor,
} from '@/types/finance';

import type {
  DatabaseResult,
} from '@/types/database';

import { generateEntityId } from '@/utils/id';

import {
  MoneyArithmeticError,
  moneyMinorToBigInt,
  bigIntToMoneyMinor,
} from '@/utils/money';

import { SETTING_KEYS } from '@/database/config';

import {
  RepositoryError,
  executeRepositoryOperation,
  validateEntityId,
  toSQLiteBoolean,
  requireRecord,
} from './baseRepository';

import {
  validateCreateAccountInput,
  validateUpdateAccountInput,
} from './accountValidation';

import {
  mapAccountRow,
  mapAccountRows,
} from './accountMapper';

import type {
  AccountRow,
} from './accountMapper';

// ==================================================
// ACCOUNT REPOSITORY OPTIONS
// ==================================================

export interface GetAccountsOptions {
  includeArchived?: boolean;
}

// ==================================================
// ACCOUNT DATABASE COLUMNS
// ==================================================

const ACCOUNT_COLUMNS = `
  id,
  name,
  type,
  opening_balance_minor,
  currency,
  icon,
  color,
  is_archived,
  created_at,
  updated_at
`;

// ==================================================
// ACCOUNT REPOSITORY
// ==================================================

export class AccountRepository {
  constructor(
    private readonly database: SQLiteDatabase
  ) {}

  // ================================================
  // INTERNAL ACCOUNT RETRIEVAL
  // ================================================

  private async findAccountRow(
    id: EntityId
  ): Promise<AccountRow | null> {
    return this.database.getFirstAsync<AccountRow>(
      `
        SELECT ${ACCOUNT_COLUMNS}
        FROM accounts
        WHERE id = ?
      `,
      [id]
    );
  }

  // ================================================
  // CREATE ACCOUNT
  // ================================================

  async createAccount(
    input: CreateAccountInput
  ): Promise<DatabaseResult<Account>> {
    return executeRepositoryOperation(
      'createAccount',
      async () => {
        const data =
          validateCreateAccountInput(input);

        const id = generateEntityId();

        const timestamp = Date.now();

        const row: AccountRow = {
          id,
          name: data.name,
          type: data.type,
          opening_balance_minor:
            data.opening_balance_minor,
          currency: data.currency,
          icon: data.icon,
          color: data.color,
          is_archived:
            toSQLiteBoolean(data.is_archived),
          created_at: timestamp,
          updated_at: timestamp,
        };

        const account = mapAccountRow(row);

        const result = await this.database.runAsync(
          `
            INSERT INTO accounts (
              ${ACCOUNT_COLUMNS}
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            row.id,
            row.name,
            row.type,
            row.opening_balance_minor,
            row.currency,
            row.icon,
            row.color,
            row.is_archived,
            row.created_at,
            row.updated_at,
          ]
        );

        if (result.changes !== 1) {
          throw new RepositoryError(
            'INSERT_FAILED',
            'Account could not be created.',
            'createAccount'
          );
        }

        return account;
      },
      'INSERT_FAILED'
    );
  }

  // ================================================
  // GET ACCOUNT BY ID
  // ================================================

  async getAccountById(
    id: EntityId
  ): Promise<DatabaseResult<Account>> {
    return executeRepositoryOperation(
      'getAccountById',
      async () => {
        const accountId = validateEntityId(
          id,
          'Account ID'
        );

        const row = await this.findAccountRow(
          accountId
        );

        return mapAccountRow(
          requireRecord(row, 'Account')
        );
      },
      'QUERY_FAILED'
    );
  }

  // ================================================
  // GET ACCOUNTS
  // ================================================

  async getAccounts(
    options: GetAccountsOptions = {}
  ): Promise<DatabaseResult<Account[]>> {
    return executeRepositoryOperation(
      'getAccounts',
      async () => {
        if (
          typeof options !== 'object' ||
          options === null ||
          Array.isArray(options)
        ) {
          throw new RepositoryError(
            'VALIDATION_FAILED',
            'Invalid account retrieval options.',
            'getAccounts'
          );
        }

        const includeArchived =
          options.includeArchived === undefined
            ? false
            : options.includeArchived;

        if (typeof includeArchived !== 'boolean') {
          throw new RepositoryError(
            'VALIDATION_FAILED',
            'Include archived must be a boolean.',
            'getAccounts'
          );
        }

        const rows =
          await this.database.getAllAsync<AccountRow>(
            `
              SELECT ${ACCOUNT_COLUMNS}
              FROM accounts
              WHERE (? = 1 OR is_archived = 0)
              ORDER BY
                is_archived ASC,
                name COLLATE NOCASE ASC,
                id ASC
            `,
            [toSQLiteBoolean(includeArchived)]
          );

        return mapAccountRows(rows);
      },
      'QUERY_FAILED'
    );
  }

  // ================================================
  // UPDATE ACCOUNT
  // ================================================

  async updateAccount(
    id: EntityId,
    input: UpdateAccountInput
  ): Promise<DatabaseResult<Account>> {
    return executeRepositoryOperation(
      'updateAccount',
      async () => {
        const accountId = validateEntityId(
          id,
          'Account ID'
        );

        const data =
          validateUpdateAccountInput(input);

        // Archival requires separate protected operations.

        if (data.is_archived !== undefined) {
          throw new RepositoryError(
            'VALIDATION_FAILED',
            'Use archiveAccount or restoreAccount to change archived status.',
            'updateAccount'
          );
        }

        const assignments: string[] = [];

        const values: (string | number)[] = [];

        if (data.name !== undefined) {
          assignments.push('name = ?');
          values.push(data.name);
        }

        if (data.type !== undefined) {
          assignments.push('type = ?');
          values.push(data.type);
        }

        if (data.opening_balance_minor !== undefined) {
          assignments.push('opening_balance_minor = ?');
          values.push(data.opening_balance_minor);
        }

        if (data.icon !== undefined) {
          assignments.push('icon = ?');
          values.push(data.icon);
        }

        if (data.color !== undefined) {
          assignments.push('color = ?');
          values.push(data.color);
        }

        assignments.push('updated_at = ?');

        values.push(Date.now());

        values.push(accountId);

        const row =
          await this.database.getFirstAsync<AccountRow>(
            `
              UPDATE accounts
              SET ${assignments.join(', ')}
              WHERE id = ?
              RETURNING ${ACCOUNT_COLUMNS}
            `,
            values
          );

        return mapAccountRow(
          requireRecord(row, 'Account')
        );
      },
      'UPDATE_FAILED'
    );
  }

  // ================================================
  // ARCHIVE ACCOUNT
  // ================================================

  async archiveAccount(
    id: EntityId
  ): Promise<DatabaseResult<Account>> {
    return executeRepositoryOperation(
      'archiveAccount',
      async () => {
        const accountId = validateEntityId(
          id,
          'Account ID'
        );

        // Protect the default account within
        // the same SQL statement as the update.

        const row =
          await this.database.getFirstAsync<AccountRow>(
            `
              UPDATE accounts
              SET
                is_archived = 1,
                updated_at = ?
              WHERE id = ?
                AND is_archived = 0
                AND NOT EXISTS (
                  SELECT 1
                  FROM settings
                  WHERE key = ?
                    AND value = accounts.id
                )
              RETURNING ${ACCOUNT_COLUMNS}
            `,
            [
              Date.now(),
              accountId,
              SETTING_KEYS.DEFAULT_ACCOUNT_ID,
            ]
          );

        if (row !== null) {
          return mapAccountRow(row);
        }

        // Determine why no account was updated.

        const existingRow =
          await this.findAccountRow(accountId);

        const existingAccount = mapAccountRow(
          requireRecord(existingRow, 'Account')
        );

        // Repeated archival is safe.

        if (existingAccount.is_archived) {
          return existingAccount;
        }

        const defaultAccount =
          await this.database.getFirstAsync<{
            value: string;
          }>(
            `
              SELECT value
              FROM settings
              WHERE key = ?
            `,
            [SETTING_KEYS.DEFAULT_ACCOUNT_ID]
          );

        if (defaultAccount?.value === accountId) {
          throw new RepositoryError(
            'VALIDATION_FAILED',
            'Select another default account before archiving this account.',
            'archiveAccount'
          );
        }

        throw new RepositoryError(
          'UPDATE_FAILED',
          'Account could not be archived. Please try again.',
          'archiveAccount'
        );
      },
      'UPDATE_FAILED'
    );
  }

  // ================================================
  // RESTORE ACCOUNT
  // ================================================

  async restoreAccount(
    id: EntityId
  ): Promise<DatabaseResult<Account>> {
    return executeRepositoryOperation(
      'restoreAccount',
      async () => {
        const accountId = validateEntityId(
          id,
          'Account ID'
        );

        const row =
          await this.database.getFirstAsync<AccountRow>(
            `
              UPDATE accounts
              SET
                is_archived = 0,
                updated_at = ?
              WHERE id = ?
                AND is_archived = 1
              RETURNING ${ACCOUNT_COLUMNS}
            `,
            [
              Date.now(),
              accountId,
            ]
          );

        if (row !== null) {
          return mapAccountRow(row);
        }

        const existingRow =
          await this.findAccountRow(accountId);

        const existingAccount = mapAccountRow(
          requireRecord(existingRow, 'Account')
        );

        // Repeated restoration is safe.

        if (!existingAccount.is_archived) {
          return existingAccount;
        }

        throw new RepositoryError(
          'UPDATE_FAILED',
          'Account could not be restored. Please try again.',
          'restoreAccount'
        );
      },
      'UPDATE_FAILED'
    );
  }

  // ================================================
  // DELETE ACCOUNT
  // ================================================

  async deleteAccount(
    id: EntityId
  ): Promise<DatabaseResult<boolean>> {
    return executeRepositoryOperation(
      'deleteAccount',
      async () => {
        const accountId = validateEntityId(
          id,
          'Account ID'
        );

        // All deletion protections are evaluated
        // within the same SQL statement.

        const result = await this.database.runAsync(
          `
            DELETE FROM accounts
            WHERE id = ?
              AND opening_balance_minor = 0
              AND NOT EXISTS (
                SELECT 1
                FROM settings
                WHERE key = ?
                  AND value = accounts.id
              )
              AND NOT EXISTS (
                SELECT 1
                FROM transactions
                WHERE account_id = accounts.id
              )
              AND NOT EXISTS (
                SELECT 1
                FROM transfers
                WHERE from_account_id = accounts.id
                   OR to_account_id = accounts.id
              )
          `,
          [
            accountId,
            SETTING_KEYS.DEFAULT_ACCOUNT_ID,
          ]
        );

        if (result.changes === 1) {
          return true;
        }

        // Determine why deletion was rejected.

        const existingRow =
          await this.findAccountRow(accountId);

        const existingAccount = mapAccountRow(
          requireRecord(existingRow, 'Account')
        );

        const defaultAccount =
          await this.database.getFirstAsync<{
            value: string;
          }>(
            `
              SELECT value
              FROM settings
              WHERE key = ?
            `,
            [SETTING_KEYS.DEFAULT_ACCOUNT_ID]
          );

        if (defaultAccount?.value === accountId) {
          throw new RepositoryError(
            'VALIDATION_FAILED',
            'Select another default account before deleting this account.',
            'deleteAccount'
          );
        }

        const transactionReference =
          await this.database.getFirstAsync<{
            found: number;
          }>(
            `
              SELECT 1 AS found
              FROM transactions
              WHERE account_id = ?
              LIMIT 1
            `,
            [accountId]
          );

        if (transactionReference !== null) {
          throw new RepositoryError(
            'CONSTRAINT_VIOLATION',
            'This account contains transactions. Archive it instead.',
            'deleteAccount'
          );
        }

        const transferReference =
          await this.database.getFirstAsync<{
            found: number;
          }>(
            `
              SELECT 1 AS found
              FROM transfers
              WHERE from_account_id = ?
                 OR to_account_id = ?
              LIMIT 1
            `,
            [
              accountId,
              accountId,
            ]
          );

        if (transferReference !== null) {
          throw new RepositoryError(
            'CONSTRAINT_VIOLATION',
            'This account contains transfers. Archive it instead.',
            'deleteAccount'
          );
        }

        if (
          existingAccount.opening_balance_minor !== 0
        ) {
          throw new RepositoryError(
            'VALIDATION_FAILED',
            'An account with a nonzero opening balance cannot be deleted. Archive it instead.',
            'deleteAccount'
          );
        }

        throw new RepositoryError(
          'DELETE_FAILED',
          'Account could not be deleted. Please try again.',
          'deleteAccount'
        );
      },
      'DELETE_FAILED'
    );
  }

  // ================================================
  // GET ACCOUNT BALANCE
  // ================================================

  async getAccountBalance(
    id: EntityId
  ): Promise<DatabaseResult<MoneyMinor>> {
    return executeRepositoryOperation(
      'getAccountBalance',
      async () => {
        const accountId = validateEntityId(
          id,
          'Account ID'
        );

        // Retrieve every financial movement using
        // one consistent SQLite read statement.

        const rows =
          await this.database.getAllAsync<{
            amount_minor: number;
            movement_type: string;
          }>(
            `
              WITH selected_account AS (
                SELECT id, opening_balance_minor
                FROM accounts
                WHERE id = ?
              )

              SELECT
                opening_balance_minor AS amount_minor,
                'opening' AS movement_type
              FROM selected_account

              UNION ALL

              SELECT
                transactions.amount_minor,
                transactions.type AS movement_type
              FROM transactions
              INNER JOIN selected_account
                ON transactions.account_id =
                   selected_account.id

              UNION ALL

              SELECT
                transfers.amount_minor,
                'incoming_transfer' AS movement_type
              FROM transfers
              INNER JOIN selected_account
                ON transfers.to_account_id =
                   selected_account.id

              UNION ALL

              SELECT
                transfers.amount_minor,
                'outgoing_transfer' AS movement_type
              FROM transfers
              INNER JOIN selected_account
                ON transfers.from_account_id =
                   selected_account.id
            `,
            [accountId]
          );

        if (rows.length === 0) {
          throw new RepositoryError(
            'RECORD_NOT_FOUND',
            'Account not found.',
            'getAccountBalance'
          );
        }

        let balance = BigInt(0);

        let openingBalanceCount = 0;

        try {
          for (const row of rows) {
            const amount = moneyMinorToBigInt(
              row.amount_minor
            );

            if (row.movement_type === 'opening') {
              openingBalanceCount += 1;

              balance += amount;

              continue;
            }

            if (amount <= BigInt(0)) {
              throw new MoneyArithmeticError(
                'Stored financial movement must be positive.'
              );
            }

            switch (row.movement_type) {
              case 'income':
              case 'incoming_transfer':
                balance += amount;
                break;

              case 'expense':
              case 'outgoing_transfer':
                balance -= amount;
                break;

              default:
                throw new MoneyArithmeticError(
                  'Invalid financial movement type.'
                );
            }
          }

          if (openingBalanceCount !== 1) {
            throw new MoneyArithmeticError(
              'Invalid account opening balance record.'
            );
          }

          return bigIntToMoneyMinor(balance);
        } catch (error) {
          if (error instanceof MoneyArithmeticError) {
            throw new RepositoryError(
              'QUERY_FAILED',
              error.message,
              'getAccountBalance',
              error
            );
          }

          throw error;
        }
      },
      'QUERY_FAILED'
    );
  }

  // ================================================
  // INTERNAL MULTIPLE ACCOUNT BALANCE CALCULATION
  // ================================================

  private async readAccountBalances(
    options: GetAccountsOptions
  ): Promise<{
    account: Account;
    balance: bigint;
  }[]> {
    if (
      typeof options !== 'object' ||
      options === null ||
      Array.isArray(options)
    ) {
      throw new RepositoryError(
        'VALIDATION_FAILED',
        'Invalid account balance options.'
      );
    }

    const includeArchived =
      options.includeArchived === undefined
        ? false
        : options.includeArchived;

    if (typeof includeArchived !== 'boolean') {
      throw new RepositoryError(
        'VALIDATION_FAILED',
        'Include archived must be a boolean.'
      );
    }

    interface BalanceMovementRow extends AccountRow {
      movement_amount_minor: number;
      movement_type: string;
    }

    const rows =
      await this.database.getAllAsync<BalanceMovementRow>(
        `
          WITH selected_accounts AS (
            SELECT ${ACCOUNT_COLUMNS}
            FROM accounts
            WHERE (? = 1 OR is_archived = 0)
          ),

          movements AS (
            SELECT
              id AS account_id,
              opening_balance_minor AS amount_minor,
              'opening' AS movement_type
            FROM selected_accounts

            UNION ALL

            SELECT
              t.account_id,
              t.amount_minor,
              t.type AS movement_type
            FROM transactions t
            INNER JOIN selected_accounts a
              ON t.account_id = a.id

            UNION ALL

            SELECT
              t.to_account_id AS account_id,
              t.amount_minor,
              'incoming_transfer' AS movement_type
            FROM transfers t
            INNER JOIN selected_accounts a
              ON t.to_account_id = a.id

            UNION ALL

            SELECT
              t.from_account_id AS account_id,
              t.amount_minor,
              'outgoing_transfer' AS movement_type
            FROM transfers t
            INNER JOIN selected_accounts a
              ON t.from_account_id = a.id
          )

          SELECT
            a.*,
            m.amount_minor AS movement_amount_minor,
            m.movement_type
          FROM selected_accounts a
          INNER JOIN movements m
            ON a.id = m.account_id
          ORDER BY
            a.is_archived ASC,
            a.name COLLATE NOCASE ASC,
            a.id ASC
        `,
        [toSQLiteBoolean(includeArchived)]
      );

    const accounts = new Map<
      string,
      {
        account: Account;
        balance: bigint;
        openingCount: number;
      }
    >();

    for (const row of rows) {
      let entry = accounts.get(row.id);

      if (entry === undefined) {
        entry = {
          account: mapAccountRow(row),
          balance: BigInt(0),
          openingCount: 0,
        };

        accounts.set(row.id, entry);
      }

      const amount = moneyMinorToBigInt(
        row.movement_amount_minor
      );

      if (row.movement_type === 'opening') {
        entry.openingCount += 1;
        entry.balance += amount;
        continue;
      }

      if (amount <= BigInt(0)) {
        throw new MoneyArithmeticError(
          'Stored financial movement must be positive.'
        );
      }

      switch (row.movement_type) {
        case 'income':
        case 'incoming_transfer':
          entry.balance += amount;
          break;

        case 'expense':
        case 'outgoing_transfer':
          entry.balance -= amount;
          break;

        default:
          throw new MoneyArithmeticError(
            'Invalid financial movement type.'
          );
      }
    }

    return Array.from(accounts.values()).map(
      (entry) => {
        if (entry.openingCount !== 1) {
          throw new MoneyArithmeticError(
            'Invalid account opening balance record.'
          );
        }

        return {
          account: entry.account,
          balance: entry.balance,
        };
      }
    );
  }

  // ================================================
  // GET ACCOUNTS WITH CALCULATED BALANCES
  // ================================================

  async getAccountsWithBalances(
    options: GetAccountsOptions = {}
  ): Promise<DatabaseResult<AccountWithBalance[]>> {
    return executeRepositoryOperation(
      'getAccountsWithBalances',
      async () => {
        try {
          const entries =
            await this.readAccountBalances(options);

          return entries.map((entry) => ({
            ...entry.account,
            balance_minor: bigIntToMoneyMinor(
              entry.balance
            ),
          }));
        } catch (error) {
          if (error instanceof MoneyArithmeticError) {
            throw new RepositoryError(
              'QUERY_FAILED',
              error.message,
              'getAccountsWithBalances',
              error
            );
          }

          throw error;
        }
      },
      'QUERY_FAILED'
    );
  }

  // ================================================
  // GET COMBINED ACCOUNT BALANCE
  // ================================================

  async getTotalBalance(
    options: GetAccountsOptions = {
      includeArchived: true,
    }
  ): Promise<DatabaseResult<MoneyMinor>> {
    return executeRepositoryOperation(
      'getTotalBalance',
      async () => {
        try {
          if (
            typeof options !== 'object' ||
            options === null ||
            Array.isArray(options)
          ) {
            throw new RepositoryError(
              'VALIDATION_FAILED',
              'Invalid total balance options.'
            );
          }

          const entries =
            await this.readAccountBalances({
              includeArchived:
                options.includeArchived === undefined
                  ? true
                  : options.includeArchived,
            });

          let total = BigInt(0);

          for (const entry of entries) {
            total += entry.balance;
          }

          return bigIntToMoneyMinor(total);
        } catch (error) {
          if (error instanceof MoneyArithmeticError) {
            throw new RepositoryError(
              'QUERY_FAILED',
              error.message,
              'getTotalBalance',
              error
            );
          }

          throw error;
        }
      },
      'QUERY_FAILED'
    );
  }
}
