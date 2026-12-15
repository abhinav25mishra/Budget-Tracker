// Budget Tracker - Protected Account Deletion Tests

import { SETTING_KEYS } from '@/database/config';
import { generateEntityId } from '@/utils/id';

import {
  assertTestCondition,
  assertTestEqual,
  expectRepositorySuccess,
  expectRepositoryFailure,
  createTestAccount,
  runIsolatedAccountTest,
  createAccountTestReport,
} from './accountRepositoryTestUtils';

import type {
  AccountRepositoryTestContext,
  AccountRepositoryTestResult,
  AccountRepositoryTestReport,
} from './accountRepositoryTestUtils';

// ==================================================
// TEST DATA HELPERS
// ==================================================

async function setDefaultAccount(
  context: AccountRepositoryTestContext,
  accountId: string
): Promise<void> {
  await context.database.runAsync(
    `
      INSERT INTO settings (
        key,
        value,
        value_type,
        updated_at
      )
      VALUES (?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        value_type = excluded.value_type,
        updated_at = excluded.updated_at
    `,
    [
      SETTING_KEYS.DEFAULT_ACCOUNT_ID,
      accountId,
      'string',
      Date.now(),
    ]
  );
}

export async function insertTestTransaction(
  context: AccountRepositoryTestContext,
  accountId: string,
  type: 'income' | 'expense',
  amount: number
): Promise<string> {
  const categoryId = generateEntityId();
  const transactionId = generateEntityId();
  const timestamp = Date.now();

  await context.database.runAsync(
    `
      INSERT INTO categories (
        id,
        name,
        type,
        icon,
        color,
        is_default,
        is_archived,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      categoryId,
      `Test ${type} ${categoryId}`,
      type,
      'pricetag-outline',
      '#087F5B',
      0,
      0,
      timestamp,
      timestamp,
    ]
  );

  await context.database.runAsync(
    `
      INSERT INTO transactions (
        id,
        account_id,
        category_id,
        type,
        amount_minor,
        currency,
        title,
        payment_method,
        transaction_date,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      transactionId,
      accountId,
      categoryId,
      type,
      amount,
      'INR',
      `Test ${type}`,
      'cash',
      '2026-01-01',
      timestamp,
      timestamp,
    ]
  );

  return transactionId;
}

export async function insertTestTransfer(
  context: AccountRepositoryTestContext,
  fromAccountId: string,
  toAccountId: string,
  amount: number
): Promise<string> {
  const transferId = generateEntityId();
  const timestamp = Date.now();

  await context.database.runAsync(
    `
      INSERT INTO transfers (
        id,
        from_account_id,
        to_account_id,
        amount_minor,
        currency,
        transfer_date,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      transferId,
      fromAccountId,
      toAccountId,
      amount,
      'INR',
      '2026-01-01',
      timestamp,
      timestamp,
    ]
  );

  return transferId;
}

async function assertAccountExists(
  context: AccountRepositoryTestContext,
  accountId: string
): Promise<void> {
  const account = expectRepositorySuccess(
    await context.repository.getAccountById(
      accountId
    )
  );

  assertTestEqual(
    account.id,
    accountId,
    'Protected account was not preserved.'
  );
}

// ==================================================
// TEST EXECUTION
// ==================================================

export async function runAccountDeletionTests():
  Promise<AccountRepositoryTestReport> {
  if (!__DEV__) {
    throw new Error(
      'Account deletion tests are development-only.'
    );
  }

  const results: AccountRepositoryTestResult[] = [];

  async function runTest(
    name: string,
    operation: (
      context: AccountRepositoryTestContext
    ) => Promise<void>
  ): Promise<void> {
    results.push(
      await runIsolatedAccountTest(
        name,
        operation
      )
    );
  }

  console.log(
    '===== PROTECTED ACCOUNT DELETION TESTS ====='
  );

  // ================================================
  // SUCCESSFUL DELETION
  // ================================================

  await runTest(
    '01 - Delete empty active account',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      const deleted = expectRepositorySuccess(
        await context.repository.deleteAccount(
          account.id
        )
      );

      assertTestEqual(
        deleted,
        true,
        'Account deletion failed.'
      );

      expectRepositoryFailure(
        await context.repository.getAccountById(
          account.id
        ),
        'RECORD_NOT_FOUND'
      );
    }
  );

  await runTest(
    '02 - Delete empty archived account',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      expectRepositorySuccess(
        await context.repository.archiveAccount(
          account.id
        )
      );

      const deleted = expectRepositorySuccess(
        await context.repository.deleteAccount(
          account.id
        )
      );

      assertTestEqual(
        deleted,
        true,
        'Archived account deletion failed.'
      );

      expectRepositoryFailure(
        await context.repository.getAccountById(
          account.id
        ),
        'RECORD_NOT_FOUND'
      );
    }
  );

  await runTest(
    '03 - Delete only the selected account',
    async (context) => {
      const first = await createTestAccount(
        context,
        {
          name: 'First Account',
        }
      );

      const second = await createTestAccount(
        context,
        {
          name: 'Second Account',
        }
      );

      expectRepositorySuccess(
        await context.repository.deleteAccount(
          first.id
        )
      );

      const accounts = expectRepositorySuccess(
        await context.repository.getAccounts({
          includeArchived: true,
        })
      );

      assertTestEqual(
        accounts.length,
        1,
        'Deletion affected unrelated accounts.'
      );

      assertTestEqual(
        accounts[0]?.id,
        second.id,
        'Incorrect account remained after deletion.'
      );
    }
  );

  // ================================================
  // INVALID DELETION REQUESTS
  // ================================================

  await runTest(
    '04 - Reject nonexistent account deletion',
    async ({ repository }) => {
      expectRepositoryFailure(
        await repository.deleteAccount(
          'missing-account'
        ),
        'RECORD_NOT_FOUND'
      );
    }
  );

  await runTest(
    '05 - Reject invalid account identifiers',
    async ({ repository }) => {
      for (const id of ['', '   ']) {
        expectRepositoryFailure(
          await repository.deleteAccount(id),
          'VALIDATION_FAILED'
        );
      }
    }
  );

  // ================================================
  // DEFAULT ACCOUNT PROTECTION
  // ================================================

  await runTest(
    '06 - Protect current default account',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      await setDefaultAccount(
        context,
        account.id
      );

      expectRepositoryFailure(
        await context.repository.deleteAccount(
          account.id
        ),
        'VALIDATION_FAILED'
      );

      await assertAccountExists(
        context,
        account.id
      );

      const setting =
        await context.database.getFirstAsync<{
          value: string;
        }>(
          'SELECT value FROM settings WHERE key = ?',
          [SETTING_KEYS.DEFAULT_ACCOUNT_ID]
        );

      assertTestEqual(
        setting?.value,
        account.id,
        'Default account setting was modified.'
      );
    }
  );

  await runTest(
    '07 - Allow deletion after changing default account',
    async (context) => {
      const first = await createTestAccount(
        context
      );

      const second = await createTestAccount(
        context
      );

      await setDefaultAccount(
        context,
        first.id
      );

      expectRepositoryFailure(
        await context.repository.deleteAccount(
          first.id
        ),
        'VALIDATION_FAILED'
      );

      await setDefaultAccount(
        context,
        second.id
      );

      assertTestEqual(
        expectRepositorySuccess(
          await context.repository.deleteAccount(
            first.id
          )
        ),
        true,
        'Previous default account could not be deleted.'
      );

      expectRepositoryFailure(
        await context.repository.getAccountById(
          first.id
        ),
        'RECORD_NOT_FOUND'
      );

      await assertAccountExists(
        context,
        second.id
      );
    }
  );

  // ================================================
  // OPENING BALANCE PROTECTION
  // ================================================

  await runTest(
    '08 - Protect positive opening balance',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      expectRepositoryFailure(
        await context.repository.deleteAccount(
          account.id
        ),
        'VALIDATION_FAILED'
      );

      const stored = expectRepositorySuccess(
        await context.repository.getAccountById(
          account.id
        )
      );

      assertTestEqual(
        stored.opening_balance_minor,
        100000,
        'Positive opening balance was modified.'
      );
    }
  );

  await runTest(
    '09 - Protect negative opening balance',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: -50000,
        }
      );

      expectRepositoryFailure(
        await context.repository.deleteAccount(
          account.id
        ),
        'VALIDATION_FAILED'
      );

      const stored = expectRepositorySuccess(
        await context.repository.getAccountById(
          account.id
        )
      );

      assertTestEqual(
        stored.opening_balance_minor,
        -50000,
        'Negative opening balance was modified.'
      );
    }
  );

  // ================================================
  // TRANSACTION HISTORY PROTECTION
  // ================================================

  await runTest(
    '10 - Protect account containing income',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      const transactionId =
        await insertTestTransaction(
          context,
          account.id,
          'income',
          100000
        );

      expectRepositoryFailure(
        await context.repository.deleteAccount(
          account.id
        ),
        'CONSTRAINT_VIOLATION'
      );

      await assertAccountExists(
        context,
        account.id
      );

      const transaction =
        await context.database.getFirstAsync<{
          id: string;
          amount_minor: number;
        }>(
          `
            SELECT id, amount_minor
            FROM transactions
            WHERE id = ?
          `,
          [transactionId]
        );

      assertTestEqual(
        transaction?.amount_minor,
        100000,
        'Income transaction was not preserved.'
      );
    }
  );

  await runTest(
    '11 - Protect account containing expenses',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      const transactionId =
        await insertTestTransaction(
          context,
          account.id,
          'expense',
          25000
        );

      expectRepositoryFailure(
        await context.repository.deleteAccount(
          account.id
        ),
        'CONSTRAINT_VIOLATION'
      );

      await assertAccountExists(
        context,
        account.id
      );

      const transaction =
        await context.database.getFirstAsync<{
          id: string;
          amount_minor: number;
        }>(
          `
            SELECT id, amount_minor
            FROM transactions
            WHERE id = ?
          `,
          [transactionId]
        );

      assertTestEqual(
        transaction?.amount_minor,
        25000,
        'Expense transaction was not preserved.'
      );
    }
  );

  await runTest(
    '12 - Protect zero balance account with history',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      await insertTestTransaction(
        context,
        account.id,
        'income',
        50000
      );

      await insertTestTransaction(
        context,
        account.id,
        'expense',
        50000
      );

      const balance = expectRepositorySuccess(
        await context.repository.getAccountBalance(
          account.id
        )
      );

      assertTestEqual(
        balance,
        0,
        'Test account should have zero balance.'
      );

      expectRepositoryFailure(
        await context.repository.deleteAccount(
          account.id
        ),
        'CONSTRAINT_VIOLATION'
      );

      await assertAccountExists(
        context,
        account.id
      );

      const row =
        await context.database.getFirstAsync<{
          count: number;
        }>(
          `
            SELECT COUNT(*) AS count
            FROM transactions
            WHERE account_id = ?
          `,
          [account.id]
        );

      assertTestEqual(
        row?.count,
        2,
        'Financial history was not preserved.'
      );
    }
  );

  // ================================================
  // TRANSFER HISTORY PROTECTION
  // ================================================

  await runTest(
    '13 - Protect account with outgoing transfer',
    async (context) => {
      const source = await createTestAccount(
        context
      );

      const destination = await createTestAccount(
        context
      );

      const transferId =
        await insertTestTransfer(
          context,
          source.id,
          destination.id,
          25000
        );

      expectRepositoryFailure(
        await context.repository.deleteAccount(
          source.id
        ),
        'CONSTRAINT_VIOLATION'
      );

      await assertAccountExists(
        context,
        source.id
      );

      await assertAccountExists(
        context,
        destination.id
      );

      const transfer =
        await context.database.getFirstAsync<{
          id: string;
        }>(
          'SELECT id FROM transfers WHERE id = ?',
          [transferId]
        );

      assertTestEqual(
        transfer?.id,
        transferId,
        'Outgoing transfer was not preserved.'
      );
    }
  );

  await runTest(
    '14 - Protect account with incoming transfer',
    async (context) => {
      const source = await createTestAccount(
        context
      );

      const destination = await createTestAccount(
        context
      );

      const transferId =
        await insertTestTransfer(
          context,
          source.id,
          destination.id,
          25000
        );

      expectRepositoryFailure(
        await context.repository.deleteAccount(
          destination.id
        ),
        'CONSTRAINT_VIOLATION'
      );

      await assertAccountExists(
        context,
        source.id
      );

      await assertAccountExists(
        context,
        destination.id
      );

      const transfer =
        await context.database.getFirstAsync<{
          id: string;
        }>(
          'SELECT id FROM transfers WHERE id = ?',
          [transferId]
        );

      assertTestEqual(
        transfer?.id,
        transferId,
        'Incoming transfer was not preserved.'
      );
    }
  );

  // ================================================
  // DATABASE INTEGRITY
  // ================================================

  await runTest(
    '15 - Preserve database integrity after deletion attempts',
    async (context) => {
      const protectedAccount =
        await createTestAccount(context);

      const emptyAccount =
        await createTestAccount(context);

      await insertTestTransaction(
        context,
        protectedAccount.id,
        'income',
        100000
      );

      expectRepositorySuccess(
        await context.repository.archiveAccount(
          protectedAccount.id
        )
      );

      expectRepositoryFailure(
        await context.repository.deleteAccount(
          protectedAccount.id
        ),
        'CONSTRAINT_VIOLATION'
      );

      expectRepositorySuccess(
        await context.repository.deleteAccount(
          emptyAccount.id
        )
      );

      const integrity =
        await context.database.getFirstAsync<{
          integrity_check: string;
        }>(
          'PRAGMA integrity_check;'
        );

      assertTestEqual(
        integrity?.integrity_check,
        'ok',
        'Database integrity check failed.'
      );

      const violations =
        await context.database.getAllAsync(
          'PRAGMA foreign_key_check;'
        );

      assertTestEqual(
        violations.length,
        0,
        'Foreign key violations detected.'
      );

      await assertAccountExists(
        context,
        protectedAccount.id
      );

      const accounts = expectRepositorySuccess(
        await context.repository.getAccounts({
          includeArchived: true,
        })
      );

      assertTestEqual(
        accounts.length,
        1,
        'Unexpected remaining account count.'
      );

      assertTestCondition(
        accounts[0]?.is_archived === true,
        'Protected archived account was modified.'
      );

      const balance = expectRepositorySuccess(
        await context.repository.getTotalBalance()
      );

      assertTestEqual(
        balance,
        100000,
        'Deletion changed the protected balance.'
      );
    }
  );

  // ================================================
  // FINAL TEST REPORT
  // ================================================

  const report = createAccountTestReport(results);

  console.log(
    '===== ACCOUNT DELETION TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);
  console.log('Passed:', report.passed);
  console.log('Failed:', report.failed);

  console.log(
    'Overall account deletion test:',
    report.total === 15 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '========================================='
  );

  return report;
}
