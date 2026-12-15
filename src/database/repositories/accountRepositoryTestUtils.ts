// Budget Tracker - Account Repository Test Utilities

import * as SQLite from 'expo-sqlite';

import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  Account,
  CreateAccountInput,
} from '@/types/finance';

import type {
  DatabaseResult,
  DatabaseErrorCode,
} from '@/types/database';

import {
  DATABASE_MIGRATIONS,
} from '@/database/migrations';

import { AccountRepository } from './accountRepository';

// ==================================================
// TEST RESULT TYPES
// ==================================================

export interface AccountRepositoryTestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface AccountRepositoryTestReport {
  total: number;
  passed: number;
  failed: number;
  results: AccountRepositoryTestResult[];
}

// ==================================================
// ISOLATED TEST DATABASE
// ==================================================

export interface AccountRepositoryTestContext {
  database: SQLiteDatabase;
  repository: AccountRepository;
}

export async function createAccountTestContext():
  Promise<AccountRepositoryTestContext> {
  if (!__DEV__) {
    throw new Error(
      'Account repository tests are development-only.'
    );
  }

  const database =
    await SQLite.openDatabaseAsync(':memory:');

  try {
    await database.execAsync(
      'PRAGMA foreign_keys = ON;'
    );

    await database.execAsync(
      'PRAGMA busy_timeout = 5000;'
    );

    const foreignKeys =
      await database.getFirstAsync<{
        foreign_keys: number;
      }>(
        'PRAGMA foreign_keys;'
      );

    if (foreignKeys?.foreign_keys !== 1) {
      throw new Error(
        'Test database foreign keys are disabled.'
      );
    }

    // Apply the actual application schema.
    // Do not use the production database connection.

    await database.withTransactionAsync(
      async () => {
        for (const migration of DATABASE_MIGRATIONS) {
          for (const statement of migration.statements) {
            await database.execAsync(statement);
          }

          await database.runAsync(
            `
              INSERT INTO schema_migrations (
                version,
                name,
                applied_at
              )
              VALUES (?, ?, ?)
            `,
            [
              migration.version,
              migration.name,
              Date.now(),
            ]
          );

          if (
            !Number.isSafeInteger(migration.version) ||
            migration.version <= 0
          ) {
            throw new Error(
              'Invalid test migration version.'
            );
          }

          await database.execAsync(
            `PRAGMA user_version = ${migration.version};`
          );
        }
      }
    );

    const repository =
      new AccountRepository(database);

    console.log(
      '[Account Tests] Isolated database initialized.'
    );

    return {
      database,
      repository,
    };
  } catch (error) {
    await database.closeAsync();

    throw error;
  }
}

// ==================================================
// TEST DATABASE CLEANUP
// ==================================================

export async function closeAccountTestContext(
  context: AccountRepositoryTestContext
): Promise<void> {
  await context.database.closeAsync();

  console.log(
    '[Account Tests] Temporary database closed.'
  );
}

// ==================================================
// TEST ASSERTION HELPERS
// ==================================================

export function assertTestCondition(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

export function assertTestEqual<T>(
  actual: T,
  expected: T,
  message: string
): void {
  if (!Object.is(actual, expected)) {
    throw new Error(
      `${message} Expected: ${String(expected)}. ` +
      `Received: ${String(actual)}.`
    );
  }
}

// ==================================================
// SUCCESSFUL REPOSITORY RESULT ASSERTION
// ==================================================

export function expectRepositorySuccess<T>(
  result: DatabaseResult<T>
): T {
  if (!result.success) {
    throw new Error(
      `Expected successful repository operation. ` +
      `Received ${result.error.code}: ` +
      result.error.message
    );
  }

  return result.data;
}

// ==================================================
// FAILED REPOSITORY RESULT ASSERTION
// ==================================================

export function expectRepositoryFailure<T>(
  result: DatabaseResult<T>,
  expectedCode: DatabaseErrorCode
): void {
  if (result.success) {
    throw new Error(
      'Expected repository operation to fail.'
    );
  }

  assertTestEqual(
    result.error.code,
    expectedCode,
    'Unexpected repository error code.'
  );
}

// ==================================================
// DEFAULT TEST ACCOUNT INPUT
// ==================================================

export function createTestAccountInput(
  overrides: Partial<CreateAccountInput> = {}
): CreateAccountInput {
  return {
    name: 'Test Account',
    type: 'cash',
    opening_balance_minor: 0,
    currency: 'INR',
    icon: 'wallet-outline',
    color: '#087F5B',
    is_archived: false,
    ...overrides,
  };
}

// ==================================================
// CREATE TEST ACCOUNT
// ==================================================

export async function createTestAccount(
  context: AccountRepositoryTestContext,
  overrides: Partial<CreateAccountInput> = {}
): Promise<Account> {
  const result =
    await context.repository.createAccount(
      createTestAccountInput(overrides)
    );

  return expectRepositorySuccess(result);
}

// ==================================================
// ISOLATED TEST EXECUTION
// ==================================================

export async function runIsolatedAccountTest(
  name: string,
  operation: (
    context: AccountRepositoryTestContext
  ) => Promise<void>
): Promise<AccountRepositoryTestResult> {
  let context:
    AccountRepositoryTestContext | undefined;

  let failure: string | undefined;

  try {
    context = await createAccountTestContext();

    await operation(context);
  } catch (error) {
    failure =
      error instanceof Error
        ? error.message
        : String(error);
  } finally {
    if (context !== undefined) {
      try {
        await closeAccountTestContext(context);
      } catch (error) {
        const cleanupError =
          error instanceof Error
            ? error.message
            : String(error);

        failure = failure
          ? `${failure}; Cleanup failed: ${cleanupError}`
          : `Cleanup failed: ${cleanupError}`;
      }
    }
  }

  if (failure !== undefined) {
    console.error(
      `[FAIL] ${name}: ${failure}`
    );

    return {
      name,
      passed: false,
      error: failure,
    };
  }

  console.log(`[PASS] ${name}`);

  return {
    name,
    passed: true,
  };
}

// ==================================================
// TEST REPORT GENERATION
// ==================================================

export function createAccountTestReport(
  results: AccountRepositoryTestResult[]
): AccountRepositoryTestReport {
  const passed = results.filter(
    (result) => result.passed
  ).length;

  const failed = results.filter(
    (result) => !result.passed
  ).length;

  return {
    total: results.length,
    passed,
    failed,
    results,
  };
}
