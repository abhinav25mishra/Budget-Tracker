// Budget Tracker - Account Financial Boundary Tests

import {
  MAX_SAFE_MONEY_MINOR,
  MIN_SAFE_MONEY_MINOR,
} from '@/utils/money';

import {
  assertTestEqual,
  expectRepositorySuccess,
  expectRepositoryFailure,
  createTestAccountInput,
  createTestAccount,
  runIsolatedAccountTest,
  createAccountTestReport,
} from './accountRepositoryTestUtils';

import type {
  AccountRepositoryTestContext,
  AccountRepositoryTestResult,
  AccountRepositoryTestReport,
} from './accountRepositoryTestUtils';

import {
  insertTestTransaction,
  insertTestTransfer,
} from './accountDeletionTests';

// ==================================================
// FINANCIAL BOUNDARY CONSTANTS
// ==================================================

const MAX = MAX_SAFE_MONEY_MINOR;
const MIN = MIN_SAFE_MONEY_MINOR;

// ==================================================
// BALANCE ASSERTION HELPERS
// ==================================================

async function assertBalance(
  context: AccountRepositoryTestContext,
  accountId: string,
  expected: number
): Promise<void> {
  const balance = expectRepositorySuccess(
    await context.repository.getAccountBalance(
      accountId
    )
  );

  assertTestEqual(
    balance,
    expected,
    'Incorrect financial boundary balance.'
  );
}

async function assertTotal(
  context: AccountRepositoryTestContext,
  expected: number
): Promise<void> {
  const total = expectRepositorySuccess(
    await context.repository.getTotalBalance()
  );

  assertTestEqual(
    total,
    expected,
    'Incorrect combined financial boundary balance.'
  );
}

// ==================================================
// TEST EXECUTION
// ==================================================

export async function runAccountBoundaryTests():
  Promise<AccountRepositoryTestReport> {
  if (!__DEV__) {
    throw new Error(
      'Account boundary tests are development-only.'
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
    '===== ACCOUNT FINANCIAL BOUNDARY TESTS ====='
  );

  // ================================================
  // MAXIMUM AND MINIMUM SUPPORTED BALANCES
  // ================================================

  await runTest(
    '01 - Preserve maximum safe opening balance',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: MAX,
        }
      );

      await assertBalance(
        context,
        account.id,
        MAX
      );

      await assertTotal(
        context,
        MAX
      );
    }
  );

  await runTest(
    '02 - Preserve minimum safe opening balance',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: MIN,
        }
      );

      await assertBalance(
        context,
        account.id,
        MIN
      );

      await assertTotal(
        context,
        MIN
      );
    }
  );

  // ================================================
  // INVALID OPENING BALANCES
  // ================================================

  await runTest(
    '03 - Reject opening balance above safe maximum',
    async ({ repository }) => {
      expectRepositoryFailure(
        await repository.createAccount(
          createTestAccountInput({
            opening_balance_minor: MAX + 1,
          })
        ),
        'VALIDATION_FAILED'
      );

      const accounts = expectRepositorySuccess(
        await repository.getAccounts()
      );

      assertTestEqual(
        accounts.length,
        0,
        'Unsafe opening balance created an account.'
      );
    }
  );

  await runTest(
    '04 - Reject opening balance below safe minimum',
    async ({ repository }) => {
      expectRepositoryFailure(
        await repository.createAccount(
          createTestAccountInput({
            opening_balance_minor: MIN - 1,
          })
        ),
        'VALIDATION_FAILED'
      );

      const accounts = expectRepositorySuccess(
        await repository.getAccounts()
      );

      assertTestEqual(
        accounts.length,
        0,
        'Unsafe negative balance created an account.'
      );
    }
  );

  // ================================================
  // INDIVIDUAL BALANCE OVERFLOW AND UNDERFLOW
  // ================================================

  await runTest(
    '05 - Reject individual balance overflow',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: MAX,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'income',
        1
      );

      expectRepositoryFailure(
        await context.repository.getAccountBalance(
          account.id
        ),
        'QUERY_FAILED'
      );
    }
  );

  await runTest(
    '06 - Reject individual balance underflow',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: MIN,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'expense',
        1
      );

      expectRepositoryFailure(
        await context.repository.getAccountBalance(
          account.id
        ),
        'QUERY_FAILED'
      );
    }
  );

  // ================================================
  // EXACT INTERMEDIATE CANCELLATION
  // ================================================

  await runTest(
    '07 - Preserve precision after positive overflow cancellation',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: MAX,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'income',
        MAX
      );

      await insertTestTransaction(
        context,
        account.id,
        'expense',
        MAX
      );

      await assertBalance(
        context,
        account.id,
        MAX
      );

      await assertTotal(
        context,
        MAX
      );
    }
  );

  await runTest(
    '08 - Preserve precision after negative underflow cancellation',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: MIN,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'expense',
        MAX
      );

      await insertTestTransaction(
        context,
        account.id,
        'income',
        MAX
      );

      await assertBalance(
        context,
        account.id,
        MIN
      );

      await assertTotal(
        context,
        MIN
      );
    }
  );

  // ================================================
  // MULTIPLE ACCOUNT BALANCE SAFETY
  // ================================================

  await runTest(
    '09 - Reject unsafe positive balance in account list',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: MAX,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'income',
        1
      );

      expectRepositoryFailure(
        await context.repository
          .getAccountsWithBalances(),
        'QUERY_FAILED'
      );
    }
  );

  await runTest(
    '10 - Reject unsafe negative balance in account list',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: MIN,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'expense',
        1
      );

      expectRepositoryFailure(
        await context.repository
          .getAccountsWithBalances(),
        'QUERY_FAILED'
      );
    }
  );

  // ================================================
  // COMBINED BALANCE OVERFLOW AND UNDERFLOW
  // ================================================

  await runTest(
    '11 - Reject combined balance overflow',
    async (context) => {
      await createTestAccount(
        context,
        {
          opening_balance_minor: MAX,
        }
      );

      await createTestAccount(
        context,
        {
          opening_balance_minor: 1,
        }
      );

      expectRepositoryFailure(
        await context.repository.getTotalBalance(),
        'QUERY_FAILED'
      );

      const accounts = expectRepositorySuccess(
        await context.repository
          .getAccountsWithBalances()
      );

      assertTestEqual(
        accounts.length,
        2,
        'Valid individual balances were rejected.'
      );
    }
  );

  await runTest(
    '12 - Reject combined balance underflow',
    async (context) => {
      await createTestAccount(
        context,
        {
          opening_balance_minor: MIN,
        }
      );

      await createTestAccount(
        context,
        {
          opening_balance_minor: -1,
        }
      );

      expectRepositoryFailure(
        await context.repository.getTotalBalance(),
        'QUERY_FAILED'
      );

      const accounts = expectRepositorySuccess(
        await context.repository
          .getAccountsWithBalances()
      );

      assertTestEqual(
        accounts.length,
        2,
        'Valid individual balances were rejected.'
      );
    }
  );

  // ================================================
  // COMBINED BALANCE PRECISION
  // ================================================

  await runTest(
    '13 - Preserve exact combined balance after cancellation',
    async (context) => {
      await createTestAccount(
        context,
        {
          name: 'A - Positive',
          opening_balance_minor: MAX,
        }
      );

      await createTestAccount(
        context,
        {
          name: 'B - Small Positive',
          opening_balance_minor: 2,
        }
      );

      await createTestAccount(
        context,
        {
          name: 'C - Negative',
          opening_balance_minor: MIN,
        }
      );

      await assertTotal(
        context,
        2
      );
    }
  );

  await runTest(
    '14 - Calculate safe combined total from unsafe individual balance',
    async (context) => {
      const positive = await createTestAccount(
        context,
        {
          opening_balance_minor: MAX,
        }
      );

      await createTestAccount(
        context,
        {
          opening_balance_minor: MIN,
        }
      );

      await insertTestTransaction(
        context,
        positive.id,
        'income',
        2
      );

      expectRepositoryFailure(
        await context.repository.getAccountBalance(
          positive.id
        ),
        'QUERY_FAILED'
      );

      expectRepositoryFailure(
        await context.repository
          .getAccountsWithBalances(),
        'QUERY_FAILED'
      );

      await assertTotal(
        context,
        2
      );
    }
  );

  // ================================================
  // LARGE INTERNAL TRANSFER
  // ================================================

  await runTest(
    '15 - Preserve exact balance after maximum safe transfer',
    async (context) => {
      const source = await createTestAccount(
        context,
        {
          opening_balance_minor: MAX,
        }
      );

      const destination = await createTestAccount(
        context,
        {
          opening_balance_minor: 0,
        }
      );

      await assertTotal(
        context,
        MAX
      );

      await insertTestTransfer(
        context,
        source.id,
        destination.id,
        MAX
      );

      await assertBalance(
        context,
        source.id,
        0
      );

      await assertBalance(
        context,
        destination.id,
        MAX
      );

      await assertTotal(
        context,
        MAX
      );

      const accounts = expectRepositorySuccess(
        await context.repository
          .getAccountsWithBalances()
      );

      assertTestEqual(
        accounts.length,
        2,
        'Incorrect account count after large transfer.'
      );

      for (const account of accounts) {
        const expected =
          account.id === source.id
            ? 0
            : MAX;

        assertTestEqual(
          account.balance_minor,
          expected,
          'Incorrect listed balance after large transfer.'
        );
      }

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
    }
  );

  // ================================================
  // FINAL TEST REPORT
  // ================================================

  const report = createAccountTestReport(results);

  console.log(
    '===== ACCOUNT BOUNDARY TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);
  console.log('Passed:', report.passed);
  console.log('Failed:', report.failed);

  console.log(
    'Overall account boundary test:',
    report.total === 15 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '========================================='
  );

  return report;
}
