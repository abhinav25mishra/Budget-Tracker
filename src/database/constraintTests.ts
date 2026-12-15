// Budget Tracker - Financial Database Constraint Tests

import * as SQLite from 'expo-sqlite';

import { migration001 } from './migrations/001_initial_schema';

// ==================================================
// TEST RESULT MODELS
// ==================================================

interface ConstraintTestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface ConstraintTestReport {
  total: number;
  passed: number;
  failed: number;
  cleanupPassed: boolean;
  results: ConstraintTestResult[];
}

// ==================================================
// TEST EXECUTION ENGINE
// ==================================================

export async function runConstraintTests():
  Promise<ConstraintTestReport> {
  if (!__DEV__) {
    throw new Error(
      'Constraint tests are available only in development mode.'
    );
  }

  const database = await SQLite.openDatabaseAsync(
    ':memory:',
    {
      useNewConnection: true,
    }
  );

  const results: ConstraintTestResult[] = [];

  const now = Date.now();

  const rollbackSignal = new Error(
    'Intentional constraint test rollback'
  );

  let cleanupPassed = false;

  // ================================================
  // TEST HELPERS
  // ================================================

  async function runTest(
    name: string,
    operation: () => Promise<unknown>,
    expectedError?: RegExp
  ): Promise<void> {
    try {
      await operation();

      if (expectedError) {
        throw new Error(
          'Invalid operation was unexpectedly accepted.'
        );
      }

      results.push({
        name,
        passed: true,
      });

      console.log(`[PASS] ${name}`);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      if (
        expectedError &&
        expectedError.test(message)
      ) {
        results.push({
          name,
          passed: true,
        });

        console.log(`[PASS] ${name}`);
      } else {
        results.push({
          name,
          passed: false,
          error: message,
        });

        console.error(
          `[FAIL] ${name}: ${message}`
        );
      }
    }
  }

  const checkError = /CHECK constraint failed/i;

  const foreignKeyError =
    /FOREIGN KEY constraint failed/i;

  const uniqueError =
    /UNIQUE constraint failed/i;

  // ================================================
  // FINANCIAL RECORD HELPERS
  // ================================================

  async function insertAccount(
    id: string,
    name: string
  ): Promise<void> {
    await database.runAsync(
      `
      INSERT INTO accounts (
        id,
        name,
        type,
        opening_balance_minor,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?);
      `,
      id,
      name,
      'cash',
      100000,
      now,
      now
    );
  }

  async function insertCategory(
    id: string,
    name: string,
    type: string
  ): Promise<void> {
    await database.runAsync(
      `
      INSERT INTO categories (
        id,
        name,
        type,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?);
      `,
      id,
      name,
      type,
      now,
      now
    );
  }

  async function insertTransaction(
    id: string,
    amount: number = 50000,
    accountId: string = 'test-account-1',
    categoryId: string = 'test-expense',
    type: string = 'expense',
    paymentMethod: string = 'cash',
    transactionDate: string = '2026-12-01',
    currency: string = 'INR'
  ): Promise<void> {
    await database.runAsync(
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
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `,
      id,
      accountId,
      categoryId,
      type,
      amount,
      currency,
      'Temporary test transaction',
      paymentMethod,
      transactionDate,
      now,
      now
    );
  }

  async function insertTransfer(
    id: string,
    fromAccountId: string,
    toAccountId: string
  ): Promise<void> {
    await database.runAsync(
      `
      INSERT INTO transfers (
        id,
        from_account_id,
        to_account_id,
        amount_minor,
        transfer_date,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?);
      `,
      id,
      fromAccountId,
      toAccountId,
      25000,
      '2026-12-01',
      now,
      now
    );
  }

  async function insertBudget(
    id: string,
    categoryId: string | null,
    threshold: number = 80,
    periodStart: string = '2026-12-01',
    periodEnd: string = '2026-12-31'
  ): Promise<void> {
    await database.runAsync(
      `
      INSERT INTO budgets (
        id,
        category_id,
        name,
        limit_minor,
        period_start,
        period_end,
        alert_threshold,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
      `,
      id,
      categoryId,
      'Temporary test budget',
      500000,
      periodStart,
      periodEnd,
      threshold,
      now,
      now
    );
  }

  // ================================================
  // INITIALIZE TEMPORARY DATABASE
  // ================================================

  try {
    console.log(
      '===== FINANCIAL DATABASE CONSTRAINT TESTS ====='
    );

    await database.execAsync(
      'PRAGMA foreign_keys = ON;'
    );

    const foreignKeys =
      await database.getFirstAsync<{
        foreign_keys: number;
      }>('PRAGMA foreign_keys;');

    if (foreignKeys?.foreign_keys !== 1) {
      throw new Error(
        'Test database foreign keys are not enabled.'
      );
    }

    // Create the same schema as the actual database.

    await database.withTransactionAsync(
      async () => {
        for (const statement of migration001.statements) {
          await database.execAsync(statement);
        }
      }
    );

    console.log(
      '[Constraint Tests] Temporary schema created.'
    );

    // ==============================================
    // EXECUTE FINANCIAL TESTS
    // ==============================================

    try {
      await database.withTransactionAsync(
        async () => {
          // TEST 01 - Valid accounts

          await runTest(
            '01 - Valid account creation',
            async () => {
              await insertAccount(
                'test-account-1',
                'Test Cash'
              );

              await insertAccount(
                'test-account-2',
                'Test Wallet'
              );
            }
          );

          // TEST 02 - Valid income category

          await runTest(
            '02 - Valid income category',
            () => insertCategory(
              'test-income',
              'Test Salary',
              'income'
            )
          );

          // TEST 03 - Valid expense category

          await runTest(
            '03 - Valid expense category',
            () => insertCategory(
              'test-expense',
              'Test Food',
              'expense'
            )
          );

          // TEST 04 - Valid income transaction

          await runTest(
            '04 - Valid income transaction',
            () => insertTransaction(
              'test-income-transaction',
              200000,
              'test-account-1',
              'test-income',
              'income'
            )
          );

          // TEST 05 - Valid expense transaction

          await runTest(
            '05 - Valid expense transaction',
            () => insertTransaction(
              'test-expense-transaction'
            )
          );

          // TEST 06 - Zero transaction amount

          await runTest(
            '06 - Reject zero transaction amount',
            () => insertTransaction(
              'test-zero',
              0
            ),
            checkError
          );

          // TEST 07 - Negative transaction amount

          await runTest(
            '07 - Reject negative transaction amount',
            () => insertTransaction(
              'test-negative',
              -500
            ),
            checkError
          );

          // TEST 08 - Fractional paise

          await runTest(
            '08 - Reject fractional paise',
            () => insertTransaction(
              'test-fraction',
              100.5
            ),
            checkError
          );

          // TEST 09 - Nonexistent account

          await runTest(
            '09 - Reject nonexistent account',
            () => insertTransaction(
              'test-invalid-account',
              50000,
              'missing-account'
            ),
            foreignKeyError
          );

          // TEST 10 - Nonexistent category

          await runTest(
            '10 - Reject nonexistent category',
            () => insertTransaction(
              'test-invalid-category',
              50000,
              'test-account-1',
              'missing-category'
            ),
            foreignKeyError
          );

          // TEST 11 - Incorrect category type

          await runTest(
            '11 - Reject incorrect category type',
            () => insertTransaction(
              'test-category-mismatch',
              50000,
              'test-account-1',
              'test-income',
              'expense'
            ),
            foreignKeyError
          );

          // TEST 12 - Invalid payment method

          await runTest(
            '12 - Reject invalid payment method',
            () => insertTransaction(
              'test-invalid-payment',
              50000,
              'test-account-1',
              'test-expense',
              'expense',
              'invalid-payment'
            ),
            checkError
          );

          // TEST 13 - Invalid calendar date

          await runTest(
            '13 - Reject invalid calendar date',
            () => insertTransaction(
              'test-invalid-date',
              50000,
              'test-account-1',
              'test-expense',
              'expense',
              'cash',
              '2026-02-30'
            ),
            checkError
          );

          // TEST 14 - Unsupported currency

          await runTest(
            '14 - Reject unsupported currency',
            () => insertTransaction(
              'test-invalid-currency',
              50000,
              'test-account-1',
              'test-expense',
              'expense',
              'cash',
              '2026-12-01',
              'USD'
            ),
            checkError
          );

          // TEST 15 - Valid transfer

          await runTest(
            '15 - Valid account transfer',
            () => insertTransfer(
              'test-transfer',
              'test-account-1',
              'test-account-2'
            )
          );

          // TEST 16 - Same-account transfer

          await runTest(
            '16 - Reject same-account transfer',
            () => insertTransfer(
              'test-invalid-transfer',
              'test-account-1',
              'test-account-1'
            ),
            checkError
          );

          // TEST 17 - Valid overall budget

          await runTest(
            '17 - Valid overall budget',
            () => insertBudget(
              'test-overall-budget',
              null
            )
          );

          // TEST 18 - Valid category budget

          await runTest(
            '18 - Valid category budget',
            () => insertBudget(
              'test-category-budget',
              'test-expense'
            )
          );

          // TEST 19 - Duplicate overall budget

          await runTest(
            '19 - Reject duplicate overall budget',
            () => insertBudget(
              'test-duplicate-overall',
              null
            ),
            uniqueError
          );

          // TEST 20 - Duplicate category budget

          await runTest(
            '20 - Reject duplicate category budget',
            () => insertBudget(
              'test-duplicate-category',
              'test-expense'
            ),
            uniqueError
          );

          // TEST 21 - Income category budget

          await runTest(
            '21 - Reject income category budget',
            () => insertBudget(
              'test-income-budget',
              'test-income'
            ),
            /Budget category must be an expense category/i
          );

          // TEST 22 - Invalid budget threshold

          await runTest(
            '22 - Reject invalid budget threshold',
            () => insertBudget(
              'test-invalid-threshold',
              null,
              101,
              '2027-01-01',
              '2027-01-31'
            ),
            checkError
          );

          // TEST 23 - Invalid budget period

          await runTest(
            '23 - Reject invalid budget period',
            () => insertBudget(
              'test-invalid-period',
              null,
              80,
              '2027-01-31',
              '2027-01-01'
            ),
            checkError
          );

          // TEST 24 - Referenced account deletion

          await runTest(
            '24 - Reject referenced account deletion',
            () => database.runAsync(
              'DELETE FROM accounts WHERE id = ?;',
              'test-account-1'
            ),
            foreignKeyError
          );

          // TEST 25 - Category type modification

          await runTest(
            '25 - Reject category type modification',
            () => database.runAsync(
              `
              UPDATE categories
              SET type = ?
              WHERE id = ?;
              `,
              'income',
              'test-expense'
            ),
            /Category type cannot be changed/i
          );

          // Verify that test records actually exist
          // before attempting the rollback.

          const records =
            await database.getFirstAsync<{
              total: number;
            }>(
              `
              SELECT COUNT(*) AS total
              FROM accounts;
              `
            );

          if (!records || records.total === 0) {
            throw new Error(
              'Rollback test requires inserted records.'
            );
          }

          // Deliberately throw an error to roll back
          // all temporary financial records.

          throw rollbackSignal;
        }
      );
    } catch (error) {
      if (error !== rollbackSignal) {
        throw error;
      }
    }

    // ==============================================
    // TEST 26 - VERIFY TRANSACTION ROLLBACK
    // ==============================================

    await runTest(
      '26 - Transaction rollback',
      async () => {
        const counts =
          await database.getFirstAsync<{
            accounts: number;
            categories: number;
            transactions: number;
            transfers: number;
            budgets: number;
            settings: number;
            migrations: number;
          }>(
            `
            SELECT
              (SELECT COUNT(*) FROM accounts)
                AS accounts,
              (SELECT COUNT(*) FROM categories)
                AS categories,
              (SELECT COUNT(*) FROM transactions)
                AS transactions,
              (SELECT COUNT(*) FROM transfers)
                AS transfers,
              (SELECT COUNT(*) FROM budgets)
                AS budgets,
              (SELECT COUNT(*) FROM settings)
                AS settings,
              (SELECT COUNT(*) FROM schema_migrations)
                AS migrations;
            `
          );

        if (
          !counts ||
          Object.values(counts).some(
            (count) => count !== 0
          )
        ) {
          throw new Error(
            'Temporary records remain after rollback.'
          );
        }

        cleanupPassed = true;

        console.log(
          '[Constraint Tests] All test records rolled back.'
        );
      }
    );
  } finally {
    // Always close the isolated test database.

    await database.closeAsync();

    console.log(
      '[Constraint Tests] Temporary database closed.'
    );
  }

  // ================================================
  // FINAL TEST REPORT
  // ================================================

  const passed = results.filter(
    (result) => result.passed
  ).length;

  const failed = results.filter(
    (result) => !result.passed
  ).length;

  const report: ConstraintTestReport = {
    total: results.length,
    passed,
    failed,
    cleanupPassed,
    results,
  };

  console.log(
    '===== CONSTRAINT TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);

  console.log('Passed:', report.passed);

  console.log('Failed:', report.failed);

  console.log(
    'Rollback cleanup:',
    report.cleanupPassed ? 'PASSED' : 'FAILED'
  );

  console.log(
    'Overall constraint test:',
    report.total === 26 &&
    report.failed === 0 &&
    report.cleanupPassed
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '==================================='
  );

  return report;
}