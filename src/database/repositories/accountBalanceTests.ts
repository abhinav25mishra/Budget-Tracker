// Budget Tracker - Account Balance Tests

import {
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

import {
  insertTestTransaction,
  insertTestTransfer,
} from './accountDeletionTests';

import type {
  GetAccountsOptions,
} from './accountRepository';

// ==================================================
// BALANCE ASSERTION HELPERS
// ==================================================

async function assertAccountBalance(
  context: AccountRepositoryTestContext,
  accountId: string,
  expectedBalance: number
): Promise<void> {
  const balance = expectRepositorySuccess(
    await context.repository.getAccountBalance(
      accountId
    )
  );

  assertTestEqual(
    balance,
    expectedBalance,
    'Incorrect individual account balance.'
  );
}

async function assertTotalBalance(
  context: AccountRepositoryTestContext,
  expectedBalance: number,
  options?: GetAccountsOptions
): Promise<void> {
  const balance = expectRepositorySuccess(
    await context.repository.getTotalBalance(
      options
    )
  );

  assertTestEqual(
    balance,
    expectedBalance,
    'Incorrect combined account balance.'
  );
}

// ==================================================
// TEST EXECUTION
// ==================================================

export async function runAccountBalanceTests():
  Promise<AccountRepositoryTestReport> {
  if (!__DEV__) {
    throw new Error(
      'Account balance tests are development-only.'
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
    '===== ACCOUNT BALANCE TESTS ====='
  );

  // ================================================
  // OPENING BALANCES
  // ================================================

  await runTest(
    '01 - Calculate zero opening balance',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      await assertAccountBalance(
        context,
        account.id,
        0
      );
    }
  );

  await runTest(
    '02 - Calculate positive opening balance',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: 1000000,
        }
      );

      await assertAccountBalance(
        context,
        account.id,
        1000000
      );
    }
  );

  await runTest(
    '03 - Calculate negative opening balance',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          type: 'credit_card',
          opening_balance_minor: -500000,
        }
      );

      await assertAccountBalance(
        context,
        account.id,
        -500000
      );
    }
  );

  // ================================================
  // INCOME AND EXPENSES
  // ================================================

  await runTest(
    '04 - Income increases account balance',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'income',
        250000
      );

      await assertAccountBalance(
        context,
        account.id,
        350000
      );
    }
  );

  await runTest(
    '05 - Expenses decrease account balance',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'expense',
        35000
      );

      await assertAccountBalance(
        context,
        account.id,
        65000
      );
    }
  );

  await runTest(
    '06 - Expenses can produce negative balances',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: 20000,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'expense',
        50000
      );

      await assertAccountBalance(
        context,
        account.id,
        -30000
      );
    }
  );

  await runTest(
    '07 - Include duplicate monetary amounts',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      for (let index = 0; index < 3; index++) {
        await insertTestTransaction(
          context,
          account.id,
          'income',
          25000
        );
      }

      for (let index = 0; index < 2; index++) {
        await insertTestTransaction(
          context,
          account.id,
          'expense',
          10000
        );
      }

      await assertAccountBalance(
        context,
        account.id,
        155000
      );
    }
  );

  // ================================================
  // ACCOUNT TRANSFERS
  // ================================================

  await runTest(
    '08 - Outgoing transfer decreases source balance',
    async (context) => {
      const source = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      const destination = await createTestAccount(
        context
      );

      await insertTestTransfer(
        context,
        source.id,
        destination.id,
        30000
      );

      await assertAccountBalance(
        context,
        source.id,
        70000
      );
    }
  );

  await runTest(
    '09 - Incoming transfer increases destination balance',
    async (context) => {
      const source = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      const destination = await createTestAccount(
        context,
        {
          opening_balance_minor: 50000,
        }
      );

      await insertTestTransfer(
        context,
        source.id,
        destination.id,
        30000
      );

      await assertAccountBalance(
        context,
        destination.id,
        80000
      );
    }
  );

  await runTest(
    '10 - Internal transfers preserve combined balance',
    async (context) => {
      const source = await createTestAccount(
        context,
        {
          opening_balance_minor: 1000000,
        }
      );

      const destination = await createTestAccount(
        context,
        {
          opening_balance_minor: 500000,
        }
      );

      await assertTotalBalance(
        context,
        1500000
      );

      await insertTestTransfer(
        context,
        source.id,
        destination.id,
        250000
      );

      await assertAccountBalance(
        context,
        source.id,
        750000
      );

      await assertAccountBalance(
        context,
        destination.id,
        750000
      );

      await assertTotalBalance(
        context,
        1500000
      );
    }
  );

  await runTest(
    '11 - Calculate complete financial movement history',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: 1000000,
        }
      );

      const otherAccount = await createTestAccount(
        context,
        {
          opening_balance_minor: 1000000,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'income',
        2500000
      );

      await insertTestTransaction(
        context,
        account.id,
        'expense',
        800000
      );

      await insertTestTransfer(
        context,
        otherAccount.id,
        account.id,
        300000
      );

      await insertTestTransfer(
        context,
        account.id,
        otherAccount.id,
        500000
      );

      await assertAccountBalance(
        context,
        account.id,
        2500000
      );

      await assertAccountBalance(
        context,
        otherAccount.id,
        1200000
      );

      await assertTotalBalance(
        context,
        3700000
      );
    }
  );

  // ================================================
  // ARCHIVED ACCOUNTS
  // ================================================

  await runTest(
    '12 - Preserve archived account balance',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      await insertTestTransaction(
        context,
        account.id,
        'income',
        50000
      );

      expectRepositorySuccess(
        await context.repository.archiveAccount(
          account.id
        )
      );

      await assertAccountBalance(
        context,
        account.id,
        150000
      );
    }
  );

  await runTest(
    '13 - Include archived balances in default total',
    async (context) => {
      await createTestAccount(
        context,
        {
          opening_balance_minor: 200000,
        }
      );

      const archived = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      expectRepositorySuccess(
        await context.repository.archiveAccount(
          archived.id
        )
      );

      await assertTotalBalance(
        context,
        300000
      );

      await assertTotalBalance(
        context,
        300000,
        {}
      );

      await assertTotalBalance(
        context,
        200000,
        {
          includeArchived: false,
        }
      );
    }
  );

  await runTest(
    '14 - Preserve balances across archival and restoration',
    async (context) => {
      const active = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      const archived = await createTestAccount(
        context,
        {
          opening_balance_minor: 50000,
        }
      );

      await insertTestTransfer(
        context,
        active.id,
        archived.id,
        25000
      );

      expectRepositorySuccess(
        await context.repository.archiveAccount(
          archived.id
        )
      );

      const activeAccounts =
        expectRepositorySuccess(
          await context.repository
            .getAccountsWithBalances()
        );

      assertTestEqual(
        activeAccounts.length,
        1,
        'Archived account appeared in active list.'
      );

      assertTestEqual(
        activeAccounts[0]?.balance_minor,
        75000,
        'Active account transfer was not included.'
      );

      await assertTotalBalance(
        context,
        75000,
        {
          includeArchived: false,
        }
      );

      await assertTotalBalance(
        context,
        150000
      );

      expectRepositorySuccess(
        await context.repository.restoreAccount(
          archived.id
        )
      );

      const restoredAccounts =
        expectRepositorySuccess(
          await context.repository
            .getAccountsWithBalances()
        );

      assertTestEqual(
        restoredAccounts.length,
        2,
        'Restored account was excluded.'
      );

      await assertTotalBalance(
        context,
        150000
      );
    }
  );

  // ================================================
  // MULTIPLE ACCOUNTS AND COMBINED BALANCES
  // ================================================

  await runTest(
    '15 - Return zero balance for empty database',
    async (context) => {
      const accounts = expectRepositorySuccess(
        await context.repository
          .getAccountsWithBalances()
      );

      assertTestEqual(
        accounts.length,
        0,
        'Empty database returned accounts.'
      );

      await assertTotalBalance(
        context,
        0
      );
    }
  );

  await runTest(
    '16 - Calculate combined positive and negative balances',
    async (context) => {
      await createTestAccount(
        context,
        {
          name: 'Cash',
          opening_balance_minor: 100000,
        }
      );

      await createTestAccount(
        context,
        {
          name: 'Bank',
          opening_balance_minor: 500000,
        }
      );

      await createTestAccount(
        context,
        {
          name: 'Credit Card',
          type: 'credit_card',
          opening_balance_minor: -150000,
        }
      );

      await assertTotalBalance(
        context,
        450000
      );
    }
  );

  await runTest(
    '17 - Retrieve sorted accounts with correct balances',
    async (context) => {
      const zebra = await createTestAccount(
        context,
        {
          name: 'Zebra Account',
          opening_balance_minor: 200000,
        }
      );

      const alpha = await createTestAccount(
        context,
        {
          name: 'Alpha Account',
          opening_balance_minor: 100000,
        }
      );

      const archived = await createTestAccount(
        context,
        {
          name: 'Archived Account',
          opening_balance_minor: 300000,
        }
      );

      await insertTestTransaction(
        context,
        alpha.id,
        'income',
        50000
      );

      expectRepositorySuccess(
        await context.repository.archiveAccount(
          archived.id
        )
      );

      const accounts = expectRepositorySuccess(
        await context.repository
          .getAccountsWithBalances({
            includeArchived: true,
          })
      );

      assertTestEqual(
        accounts.length,
        3,
        'Incorrect account count.'
      );

      const expected = [
        {
          id: alpha.id,
          balance: 150000,
        },
        {
          id: zebra.id,
          balance: 200000,
        },
        {
          id: archived.id,
          balance: 300000,
        },
      ];

      for (
        let index = 0;
        index < expected.length;
        index++
      ) {
        assertTestEqual(
          accounts[index]?.id,
          expected[index].id,
          'Incorrect account sorting.'
        );

        assertTestEqual(
          accounts[index]?.balance_minor,
          expected[index].balance,
          'Incorrect listed account balance.'
        );
      }
    }
  );

  await runTest(
    '18 - Keep all balance retrieval methods consistent',
    async (context) => {
      const first = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      const second = await createTestAccount(
        context,
        {
          opening_balance_minor: 200000,
        }
      );

      await insertTestTransaction(
        context,
        first.id,
        'income',
        50000
      );

      await insertTestTransaction(
        context,
        second.id,
        'expense',
        25000
      );

      await insertTestTransfer(
        context,
        first.id,
        second.id,
        10000
      );

      const accounts = expectRepositorySuccess(
        await context.repository
          .getAccountsWithBalances({
            includeArchived: true,
          })
      );

      assertTestEqual(
        accounts.length,
        2,
        'Incorrect account count.'
      );

      let total = BigInt(0);

      for (const account of accounts) {
        await assertAccountBalance(
          context,
          account.id,
          account.balance_minor
        );

        total += BigInt(account.balance_minor);
      }

      assertTestEqual(
        total,
        BigInt(325000),
        'Listed balances have an incorrect total.'
      );

      await assertTotalBalance(
        context,
        325000
      );
    }
  );

  // ================================================
  // INVALID REQUESTS
  // ================================================

  await runTest(
    '19 - Reject missing or invalid account identifiers',
    async ({ repository }) => {
      expectRepositoryFailure(
        await repository.getAccountBalance(
          'missing-account'
        ),
        'RECORD_NOT_FOUND'
      );

      for (const id of ['', '   ']) {
        expectRepositoryFailure(
          await repository.getAccountBalance(id),
          'VALIDATION_FAILED'
        );
      }
    }
  );

  await runTest(
    '20 - Reject invalid balance retrieval options',
    async ({ repository }) => {
      const invalidOptions = [
        null,
        [],
        'invalid',
        { includeArchived: 'true' },
        { includeArchived: 1 },
      ];

      for (const options of invalidOptions) {
        const input =
          options as unknown as GetAccountsOptions;

        expectRepositoryFailure(
          await repository
            .getAccountsWithBalances(input),
          'VALIDATION_FAILED'
        );

        expectRepositoryFailure(
          await repository.getTotalBalance(input),
          'VALIDATION_FAILED'
        );
      }
    }
  );

  // ================================================
  // FINAL TEST REPORT
  // ================================================

  const report = createAccountTestReport(results);

  console.log(
    '===== ACCOUNT BALANCE TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);
  console.log('Passed:', report.passed);
  console.log('Failed:', report.failed);

  console.log(
    'Overall account balance test:',
    report.total === 20 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '========================================'
  );

  return report;
}
