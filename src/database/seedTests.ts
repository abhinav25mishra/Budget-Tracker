// Budget Tracker - Database Seeding Preservation Tests

import * as SQLite from 'expo-sqlite';

import { SETTING_KEYS } from './config';

import { DEFAULT_ACCOUNT_IDS } from './defaults';

import { migration001 } from './migrations/001_initial_schema';

import {
  DEFAULT_SEED_VERSION,
  getCurrentSeedVersion,
  seedDatabaseConnection,
} from './seed';

// ==================================================
// TEST RESULT TYPES
// ==================================================

interface SeedTestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface SeedTestReport {
  total: number;
  passed: number;
  failed: number;
  results: SeedTestResult[];
}

// ==================================================
// ASSERTION HELPER
// ==================================================

function assertCondition(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

// ==================================================
// TEST EXECUTION ENGINE
// ==================================================

export async function runSeedPreservationTests():
  Promise<SeedTestReport> {
  if (!__DEV__) {
    throw new Error(
      'Seed tests are available only in development mode.'
    );
  }

  const database = await SQLite.openDatabaseAsync(
    ':memory:',
    {
      useNewConnection: true,
    }
  );

  const results: SeedTestResult[] = [];

  const now = Date.now();

  const renamedCategoryId = 'default-expense-food';

  const archivedCategoryId = 'default-expense-shopping';

  const deletedCategoryId = 'default-expense-entertainment';

  const customCategoryId = 'test-custom-expense';

  // ================================================
  // TEST RUNNER
  // ================================================

  async function runTest(
    name: string,
    operation: () => Promise<void>
  ): Promise<void> {
    try {
      await operation();

      results.push({
        name,
        passed: true,
      });

      console.log(`[PASS] ${name}`);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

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

  // ================================================
  // DATABASE SNAPSHOT HELPER
  // ================================================

  async function captureSnapshot(): Promise<string> {
    const accounts = await database.getAllAsync(
      'SELECT * FROM accounts ORDER BY id;'
    );

    const categories = await database.getAllAsync(
      'SELECT * FROM categories ORDER BY id;'
    );

    const settings = await database.getAllAsync(
      'SELECT * FROM settings ORDER BY key;'
    );

    const transactions = await database.getAllAsync(
      'SELECT * FROM transactions ORDER BY id;'
    );

    const budgets = await database.getAllAsync(
      'SELECT * FROM budgets ORDER BY id;'
    );

    const transfers = await database.getAllAsync(
      'SELECT * FROM transfers ORDER BY id;'
    );

    const migrations = await database.getAllAsync(
      'SELECT * FROM schema_migrations ORDER BY version;'
    );

    return JSON.stringify({
      accounts,
      categories,
      settings,
      transactions,
      budgets,
      transfers,
      migrations,
    });
  }

  // ================================================
  // INITIALIZE ISOLATED DATABASE
  // ================================================

  try {
    console.log(
      '===== SEED PRESERVATION TESTS ====='
    );

    await database.execAsync(
      'PRAGMA foreign_keys = ON;'
    );

    await database.withTransactionAsync(
      async () => {
        for (
          const statement of migration001.statements
        ) {
          await database.execAsync(statement);
        }

        await database.runAsync(
          `
          INSERT INTO schema_migrations (
            version,
            name,
            applied_at
          )
          VALUES (?, ?, ?);
          `,
          migration001.version,
          migration001.name,
          now
        );

        await database.execAsync(
          `PRAGMA user_version = ${migration001.version};`
        );
      }
    );

    console.log(
      '[Seed Tests] Isolated database initialized.'
    );

    // ==============================================
    // TEST 01 - INITIAL SEEDING
    // ==============================================

    await runTest(
      '01 - Initial database seeding',
      async () => {
        const result =
          await seedDatabaseConnection(database);

        assertCondition(
          result.previousVersion === 0 &&
          result.currentVersion === DEFAULT_SEED_VERSION &&
          !result.alreadySeeded &&
          result.accounts.inserted === 3 &&
          result.categories.inserted === 28 &&
          result.settings.inserted === 13 &&
          result.markerInserted &&
          result.totalInserted === 45,
          'Initial seed result is incorrect.'
        );
      }
    );

    assertCondition(
      results[0]?.passed,
      'Cannot continue without successful initial seeding.'
    );

    // ==============================================
    // APPLY SIMULATED USER CUSTOMIZATIONS
    // ==============================================

    await database.withTransactionAsync(
      async () => {
        const cashUpdate = await database.runAsync(
          `
          UPDATE accounts
          SET
            name = ?,
            opening_balance_minor = ?,
            updated_at = ?
          WHERE id = ?;
          `,
          'My Personal Cash',
          250000,
          now,
          DEFAULT_ACCOUNT_IDS.CASH
        );

        assertCondition(
          cashUpdate.changes === 1,
          'Cash customization failed.'
        );

        const walletUpdate = await database.runAsync(
          `
          UPDATE accounts
          SET is_archived = 1, updated_at = ?
          WHERE id = ?;
          `,
          now,
          DEFAULT_ACCOUNT_IDS.WALLET
        );

        assertCondition(
          walletUpdate.changes === 1,
          'Wallet archival failed.'
        );

        const categoryRename = await database.runAsync(
          `
          UPDATE categories
          SET name = ?, updated_at = ?
          WHERE id = ?;
          `,
          'My Food Expenses',
          now,
          renamedCategoryId
        );

        assertCondition(
          categoryRename.changes === 1,
          'Category rename failed.'
        );

        const categoryArchive = await database.runAsync(
          `
          UPDATE categories
          SET is_archived = 1, updated_at = ?
          WHERE id = ?;
          `,
          now,
          archivedCategoryId
        );

        assertCondition(
          categoryArchive.changes === 1,
          'Category archival failed.'
        );

        const categoryDelete = await database.runAsync(
          'DELETE FROM categories WHERE id = ?;',
          deletedCategoryId
        );

        assertCondition(
          categoryDelete.changes === 1,
          'Category deletion failed.'
        );

        const categoryInsert = await database.runAsync(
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
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
          `,
          customCategoryId,
          'My Custom Expenses',
          'expense',
          'pricetag-outline',
          '#2563EB',
          0,
          0,
          now,
          now
        );

        assertCondition(
          categoryInsert.changes === 1,
          'Custom category creation failed.'
        );

        const themeUpdate = await database.runAsync(
          `
          UPDATE settings
          SET value = ?, updated_at = ?
          WHERE key = ?;
          `,
          'dark',
          now,
          SETTING_KEYS.THEME_MODE
        );

        assertCondition(
          themeUpdate.changes === 1,
          'Theme customization failed.'
        );
      }
    );

    console.log(
      '[Seed Tests] User customizations applied.'
    );

    const beforeSnapshot = await captureSnapshot();

    // Execute the actual seeding engine again.

    const repeatedSeed =
      await seedDatabaseConnection(database);

    const afterSnapshot = await captureSnapshot();

    // ==============================================
    // TEST 02 - ACCOUNT NAME PRESERVATION
    // ==============================================

    await runTest(
      '02 - Custom account name preserved',
      async () => {
        const account = await database.getFirstAsync<{
          name: string;
        }>(
          'SELECT name FROM accounts WHERE id = ?;',
          DEFAULT_ACCOUNT_IDS.CASH
        );

        assertCondition(
          account?.name === 'My Personal Cash',
          'Customized account name was overwritten.'
        );
      }
    );

    // ==============================================
    // TEST 03 - OPENING BALANCE PRESERVATION
    // ==============================================

    await runTest(
      '03 - Opening balance preserved',
      async () => {
        const account = await database.getFirstAsync<{
          opening_balance_minor: number;
        }>(
          `
          SELECT opening_balance_minor
          FROM accounts
          WHERE id = ?;
          `,
          DEFAULT_ACCOUNT_IDS.CASH
        );

        assertCondition(
          account?.opening_balance_minor === 250000,
          'Customized opening balance was overwritten.'
        );
      }
    );

    // ==============================================
    // TEST 04 - ARCHIVED ACCOUNT PRESERVATION
    // ==============================================

    await runTest(
      '04 - Archived account preserved',
      async () => {
        const account = await database.getFirstAsync<{
          is_archived: number;
        }>(
          `
          SELECT is_archived
          FROM accounts
          WHERE id = ?;
          `,
          DEFAULT_ACCOUNT_IDS.WALLET
        );

        assertCondition(
          account?.is_archived === 1,
          'Archived account was reactivated.'
        );
      }
    );

    // ==============================================
    // TEST 05 - CATEGORY NAME PRESERVATION
    // ==============================================

    await runTest(
      '05 - Custom category name preserved',
      async () => {
        const category = await database.getFirstAsync<{
          name: string;
        }>(
          'SELECT name FROM categories WHERE id = ?;',
          renamedCategoryId
        );

        assertCondition(
          category?.name === 'My Food Expenses',
          'Customized category name was overwritten.'
        );
      }
    );

    // ==============================================
    // TEST 06 - ARCHIVED CATEGORY PRESERVATION
    // ==============================================

    await runTest(
      '06 - Archived category preserved',
      async () => {
        const category = await database.getFirstAsync<{
          is_archived: number;
        }>(
          `
          SELECT is_archived
          FROM categories
          WHERE id = ?;
          `,
          archivedCategoryId
        );

        assertCondition(
          category?.is_archived === 1,
          'Archived category was reactivated.'
        );
      }
    );

    // ==============================================
    // TEST 07 - DELETED CATEGORY PRESERVATION
    // ==============================================

    await runTest(
      '07 - Deleted category not recreated',
      async () => {
        const category = await database.getFirstAsync(
          'SELECT id FROM categories WHERE id = ?;',
          deletedCategoryId
        );

        assertCondition(
          category === null,
          'Deleted default category was recreated.'
        );
      }
    );

    // ==============================================
    // TEST 08 - CUSTOM CATEGORY PRESERVATION
    // ==============================================

    await runTest(
      '08 - Custom category preserved',
      async () => {
        const category = await database.getFirstAsync<{
          name: string;
          type: string;
          is_default: number;
        }>(
          `
          SELECT name, type, is_default
          FROM categories
          WHERE id = ?;
          `,
          customCategoryId
        );

        assertCondition(
          category?.name === 'My Custom Expenses' &&
          category.type === 'expense' &&
          category.is_default === 0,
          'Custom category was modified or deleted.'
        );
      }
    );

    // ==============================================
    // TEST 09 - THEME PREFERENCE PRESERVATION
    // ==============================================

    await runTest(
      '09 - Theme preference preserved',
      async () => {
        const setting = await database.getFirstAsync<{
          value: string;
        }>(
          'SELECT value FROM settings WHERE key = ?;',
          SETTING_KEYS.THEME_MODE
        );

        assertCondition(
          setting?.value === 'dark',
          'Customized theme preference was overwritten.'
        );
      }
    );

    // ==============================================
    // TEST 10 - REPEATED SEEDING
    // ==============================================

    await runTest(
      '10 - Repeated seeding inserts zero records',
      async () => {
        const version =
          await getCurrentSeedVersion(database);

        assertCondition(
          repeatedSeed.alreadySeeded &&
          repeatedSeed.previousVersion ===
            DEFAULT_SEED_VERSION &&
          repeatedSeed.currentVersion ===
            DEFAULT_SEED_VERSION &&
          repeatedSeed.accounts.inserted === 0 &&
          repeatedSeed.categories.inserted === 0 &&
          repeatedSeed.settings.inserted === 0 &&
          repeatedSeed.totalInserted === 0 &&
          !repeatedSeed.markerInserted &&
          version === DEFAULT_SEED_VERSION,
          'Repeated seeding modified initialization state.'
        );
      }
    );

    // ==============================================
    // TEST 11 - COMPLETE SNAPSHOT COMPARISON
    // ==============================================

    await runTest(
      '11 - Complete database snapshot unchanged',
      async () => {
        assertCondition(
          beforeSnapshot === afterSnapshot,
          'Database records changed during repeated seeding.'
        );
      }
    );

    // ==============================================
    // TEST 12 - DATABASE INTEGRITY
    // ==============================================

    await runTest(
      '12 - Database integrity preserved',
      async () => {
        const integrity =
          await database.getAllAsync<{
            integrity_check: string;
          }>('PRAGMA integrity_check;');

        const violations =
          await database.getAllAsync(
            'PRAGMA foreign_key_check;'
          );

        const foreignKeys =
          await database.getFirstAsync<{
            foreign_keys: number;
          }>('PRAGMA foreign_keys;');

        assertCondition(
          integrity.length === 1 &&
          integrity[0].integrity_check === 'ok' &&
          violations.length === 0 &&
          foreignKeys?.foreign_keys === 1,
          'Database integrity verification failed.'
        );
      }
    );

  } finally {
    await database.closeAsync();

    console.log(
      '[Seed Tests] Temporary database closed.'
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

  const report: SeedTestReport = {
    total: results.length,
    passed,
    failed,
    results,
  };

  console.log(
    '===== SEED PRESERVATION TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);

  console.log('Passed:', report.passed);

  console.log('Failed:', report.failed);

  console.log(
    'Overall seed preservation test:',
    report.total === 12 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '=========================================='
  );

  return report;
}
