// Budget Tracker - Database Seeding Rollback Tests

import * as SQLite from 'expo-sqlite';

import { migration001 } from './migrations/001_initial_schema';

import {
  DEFAULT_SEED_VERSION,
  DEFAULT_SEED_VERSION_KEY,
  getCurrentSeedVersion,
  seedDatabaseConnection,
} from './seed';

// ==================================================
// TEST RESULT TYPES
// ==================================================

interface SeedRollbackTestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface SeedRollbackTestReport {
  total: number;
  passed: number;
  failed: number;
  results: SeedRollbackTestResult[];
}

interface SeedDatabaseCounts {
  accounts: number;
  categories: number;
  settings: number;
  transactions: number;
  budgets: number;
  transfers: number;
  migrations: number;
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
// ROLLBACK TEST ENGINE
// ==================================================

export async function runSeedRollbackTests():
  Promise<SeedRollbackTestReport> {
  if (!__DEV__) {
    throw new Error(
      'Seed rollback tests are available only in development mode.'
    );
  }

  const database = await SQLite.openDatabaseAsync(
    ':memory:',
    {
      useNewConnection: true,
    }
  );

  const results: SeedRollbackTestResult[] = [];

  const failureMessage =
    'Intentional seed marker insertion failure';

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
  // DATABASE COUNT HELPER
  // ================================================

  async function getCounts():
    Promise<SeedDatabaseCounts> {
    const counts =
      await database.getFirstAsync<SeedDatabaseCounts>(
        `
        SELECT
          (SELECT COUNT(*) FROM accounts)
            AS accounts,

          (SELECT COUNT(*) FROM categories)
            AS categories,

          (SELECT COUNT(*) FROM settings)
            AS settings,

          (SELECT COUNT(*) FROM transactions)
            AS transactions,

          (SELECT COUNT(*) FROM budgets)
            AS budgets,

          (SELECT COUNT(*) FROM transfers)
            AS transfers,

          (SELECT COUNT(*) FROM schema_migrations)
            AS migrations;
        `
      );

    assertCondition(
      counts !== null,
      'Unable to read database record counts.'
    );

    return counts;
  }

  // ================================================
  // DATABASE INTEGRITY HELPER
  // ================================================

  async function verifyIntegrity(): Promise<void> {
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

  // ================================================
  // INITIALIZE TEMPORARY DATABASE
  // ================================================

  try {
    console.log(
      '===== SEED ROLLBACK TESTS ====='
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
          Date.now()
        );

        await database.execAsync(
          `PRAGMA user_version = ${migration001.version};`
        );
      }
    );

    console.log(
      '[Seed Rollback Tests] Isolated database initialized.'
    );

    const originalHistory =
      await database.getAllAsync(
        'SELECT * FROM schema_migrations ORDER BY version;'
      );

    // ==============================================
    // TEST 01 - EMPTY INITIAL DATABASE
    // ==============================================

    await runTest(
      '01 - Initial database is unseeded',
      async () => {
        const counts = await getCounts();

        const version =
          await getCurrentSeedVersion(database);

        assertCondition(
          counts.accounts === 0 &&
          counts.categories === 0 &&
          counts.settings === 0 &&
          counts.transactions === 0 &&
          counts.budgets === 0 &&
          counts.transfers === 0 &&
          counts.migrations === 1 &&
          version === 0,
          'Temporary database is not in its initial state.'
        );
      }
    );

    assertCondition(
      results[0]?.passed,
      'Cannot continue without an unseeded database.'
    );

    // ==============================================
    // INSTALL INTENTIONAL FAILURE TRIGGER
    // ==============================================

    await database.execAsync(`
      CREATE TEMP TRIGGER test_reject_seed_marker
      BEFORE INSERT ON settings

      WHEN NEW.key = '${DEFAULT_SEED_VERSION_KEY}'

      BEGIN

        SELECT CASE
          WHEN
            (SELECT COUNT(*) FROM accounts) <> 3
            OR
            (SELECT COUNT(*) FROM categories) <> 28
            OR
            (SELECT COUNT(*) FROM settings) <> 13

          THEN RAISE(
            ABORT,
            'Seed failure occurred before expected writes'
          )
        END;

        SELECT RAISE(
          ABORT,
          '${failureMessage}'
        );

      END;
    `);

    console.log(
      '[Seed Rollback Tests] Intentional failure trigger installed.'
    );

    // ==============================================
    // TEST 02 - INTENTIONAL SEEDING FAILURE
    // ==============================================

    await runTest(
      '02 - Seeding fails after 44 pending inserts',
      async () => {
        let expectedFailureDetected = false;

        try {
          await seedDatabaseConnection(database);
        } catch (error) {
          const message = error instanceof Error
            ? error.message
            : String(error);

          assertCondition(
            message.includes(failureMessage),
            `Unexpected seeding error: ${message}`
          );

          expectedFailureDetected = true;

          console.log(
            '[Seed Rollback Tests] Expected failure detected.'
          );
        }

        assertCondition(
          expectedFailureDetected,
          'Seeding unexpectedly succeeded.'
        );
      }
    );

    // ==============================================
    // TEST 03 - ACCOUNT ROLLBACK
    // ==============================================

    await runTest(
      '03 - All seeded accounts rolled back',
      async () => {
        const counts = await getCounts();

        assertCondition(
          counts.accounts === 0,
          'Seeded accounts remain after failure.'
        );
      }
    );

    // ==============================================
    // TEST 04 - CATEGORY ROLLBACK
    // ==============================================

    await runTest(
      '04 - All seeded categories rolled back',
      async () => {
        const counts = await getCounts();

        assertCondition(
          counts.categories === 0,
          'Seeded categories remain after failure.'
        );
      }
    );

    // ==============================================
    // TEST 05 - SETTINGS ROLLBACK
    // ==============================================

    await runTest(
      '05 - All seeded settings rolled back',
      async () => {
        const counts = await getCounts();

        assertCondition(
          counts.settings === 0,
          'Seeded settings remain after failure.'
        );
      }
    );

    // ==============================================
    // TEST 06 - SEED MARKER ROLLBACK
    // ==============================================

    await runTest(
      '06 - Seed version remains zero',
      async () => {
        const version =
          await getCurrentSeedVersion(database);

        assertCondition(
          version === 0,
          'Seed marker exists after failed seeding.'
        );
      }
    );

    // ==============================================
    // TEST 07 - MIGRATION HISTORY PRESERVATION
    // ==============================================

    await runTest(
      '07 - Migration history preserved',
      async () => {
        const history =
          await database.getAllAsync(
            'SELECT * FROM schema_migrations ORDER BY version;'
          );

        const version =
          await database.getFirstAsync<{
            user_version: number;
          }>('PRAGMA user_version;');

        assertCondition(
          JSON.stringify(history) ===
            JSON.stringify(originalHistory) &&
          version?.user_version === migration001.version,
          'Migration state changed during seeding rollback.'
        );
      }
    );

    // ==============================================
    // TEST 08 - POST-ROLLBACK INTEGRITY
    // ==============================================

    await runTest(
      '08 - Database integrity after rollback',
      async () => {
        await verifyIntegrity();
      }
    );

    assertCondition(
      results.every((result) => result.passed),
      'Rollback verification failed. Recovery test stopped.'
    );

    // ==============================================
    // REMOVE INTENTIONAL FAILURE TRIGGER
    // ==============================================

    await database.execAsync(
      'DROP TRIGGER temp.test_reject_seed_marker;'
    );

    console.log(
      '[Seed Rollback Tests] Failure trigger removed.'
    );

    // ==============================================
    // TEST 09 - SUCCESSFUL RECOVERY
    // ==============================================

    await runTest(
      '09 - Seeding retry succeeds',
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
          result.totalInserted === 45 &&
          result.totalSkipped === 0,
          'Seeding recovery result is incorrect.'
        );
      }
    );

    // ==============================================
    // TEST 10 - RECOVERED DATABASE CONTENTS
    // ==============================================

    await runTest(
      '10 - All 45 default records recovered',
      async () => {
        const counts = await getCounts();

        const version =
          await getCurrentSeedVersion(database);

        assertCondition(
          counts.accounts === 3 &&
          counts.categories === 28 &&
          counts.settings === 14 &&
          counts.transactions === 0 &&
          counts.budgets === 0 &&
          counts.transfers === 0 &&
          counts.migrations === 1 &&
          version === DEFAULT_SEED_VERSION,
          'Recovered database contains incorrect records.'
        );
      }
    );

    // ==============================================
    // TEST 11 - DUPLICATE PREVENTION AFTER RECOVERY
    // ==============================================

    await runTest(
      '11 - Repeated seeding after recovery is safe',
      async () => {
        const before = await getCounts();

        const result =
          await seedDatabaseConnection(database);

        const after = await getCounts();

        assertCondition(
          result.alreadySeeded &&
          result.previousVersion === DEFAULT_SEED_VERSION &&
          result.currentVersion === DEFAULT_SEED_VERSION &&
          result.totalInserted === 0 &&
          result.totalSkipped === 0 &&
          !result.markerInserted &&
          JSON.stringify(before) === JSON.stringify(after),
          'Repeated seeding changed recovered record counts.'
        );
      }
    );

    // ==============================================
    // TEST 12 - FINAL DATABASE INTEGRITY
    // ==============================================

    await runTest(
      '12 - Final recovered database integrity',
      async () => {
        await verifyIntegrity();
      }
    );

  } finally {
    await database.closeAsync();

    console.log(
      '[Seed Rollback Tests] Temporary database closed.'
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

  const report: SeedRollbackTestReport = {
    total: results.length,
    passed,
    failed,
    results,
  };

  console.log(
    '===== SEED ROLLBACK TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);

  console.log('Passed:', report.passed);

  console.log('Failed:', report.failed);

  console.log(
    'Overall seed rollback test:',
    report.total === 12 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '======================================'
  );

  return report;
}
