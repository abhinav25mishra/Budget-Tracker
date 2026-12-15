// Budget Tracker - Database Seeding Engine

import type { SQLiteDatabase } from 'expo-sqlite';

import {
    DATABASE_CONFIG,
    SETTING_KEYS,
} from './config';

import { getDatabase } from './connection';

import {
    DEFAULT_ACCOUNT_IDS,
    DEFAULT_ACCOUNTS,
    DEFAULT_CATEGORIES,
    DEFAULT_SETTINGS,
} from './defaults';

import {
    assertValidDefaultData,
} from './defaultValidation';

import {
    getCurrentSchemaVersion,
    runDatabaseMigrations,
} from './migrationRunner';

// ==================================================
// SEEDING CONFIGURATION
// ==================================================

export const DEFAULT_SEED_VERSION = 1;

export const DEFAULT_SEED_VERSION_KEY =
  'default_seed_version';

// ==================================================
// SEEDING RESULT TYPES
// ==================================================

export interface SeedRecordResult {
  inserted: number;
  skipped: number;
}

export interface DatabaseSeedResult {
  previousVersion: number;

  currentVersion: number;

  alreadySeeded: boolean;

  accounts: SeedRecordResult;

  categories: SeedRecordResult;

  settings: SeedRecordResult;

  markerInserted: boolean;

  totalInserted: number;

  totalSkipped: number;
}

// ==================================================
// SEEDING EXECUTION LOCK
// ==================================================

let seedPromise:
  | Promise<DatabaseSeedResult>
  | null = null;

// ==================================================
// RESULT HELPERS
// ==================================================

function createRecordResult(): SeedRecordResult {
  return {
    inserted: 0,
    skipped: 0,
  };
}

function createSeedResult(
  previousVersion: number
): DatabaseSeedResult {
  return {
    previousVersion,

    currentVersion: previousVersion,

    alreadySeeded: false,

    accounts: createRecordResult(),

    categories: createRecordResult(),

    settings: createRecordResult(),

    markerInserted: false,

    totalInserted: 0,

    totalSkipped: 0,
  };
}

function recordInsertion(
  result: SeedRecordResult,
  changes: number
): void {
  if (changes === 1) {
    result.inserted += 1;
  } else if (changes === 0) {
    result.skipped += 1;
  } else {
    throw new Error(
      `Unexpected insertion change count: ${changes}`
    );
  }
}

// ==================================================
// READ CURRENT SEED VERSION
// ==================================================

export async function getCurrentSeedVersion(
  database?: SQLiteDatabase
): Promise<number> {
  const db = database ?? await getDatabase();

  const setting = await db.getFirstAsync<{
    value: string;
    value_type: string;
  }>(
    `
    SELECT
      value,
      value_type
    FROM settings
    WHERE key = ?;
    `,
    DEFAULT_SEED_VERSION_KEY
  );

  // Missing marker means seeding has not run.

  if (!setting) {
    return 0;
  }

  if (
    setting.value_type !== 'number' ||
    !/^[1-9][0-9]*$/.test(setting.value)
  ) {
    throw new Error(
      'Invalid database seeding version marker.'
    );
  }

  const version = Number(setting.value);

  if (
    !Number.isSafeInteger(version) ||
    version < 1
  ) {
    throw new Error(
      'Invalid database seeding version.'
    );
  }

  return version;
}

// ==================================================
// VERIFY DATABASE READINESS
// ==================================================

async function verifyDatabaseReadiness(
  database: SQLiteDatabase
): Promise<void> {
  const schemaVersion =
    await getCurrentSchemaVersion(database);

  if (
    schemaVersion !== DATABASE_CONFIG.version
  ) {
    throw new Error(
      `Database schema is not ready. ` +
      `Expected ${DATABASE_CONFIG.version}, ` +
      `received ${schemaVersion}.`
    );
  }

  const foreignKeys =
    await database.getFirstAsync<{
      foreign_keys: number;
    }>('PRAGMA foreign_keys;');

  if (foreignKeys?.foreign_keys !== 1) {
    throw new Error(
      'Database seeding requires foreign key enforcement.'
    );
  }
}

// ==================================================
// SEED DEFAULT ACCOUNTS
// ==================================================

async function seedAccounts(
  database: SQLiteDatabase,
  timestamp: number
): Promise<SeedRecordResult> {
  const result = createRecordResult();

  for (const account of DEFAULT_ACCOUNTS) {
    const insertion = await database.runAsync(
      `
      INSERT INTO accounts (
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
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING;
      `,
      account.id,
      account.name,
      account.type,
      account.opening_balance_minor,
      account.currency,
      account.icon,
      account.color,
      account.is_archived ? 1 : 0,
      timestamp,
      timestamp
    );

    recordInsertion(
      result,
      insertion.changes
    );
  }

  return result;
}

// ==================================================
// SEED DEFAULT CATEGORIES
// ==================================================

async function seedCategories(
  database: SQLiteDatabase,
  timestamp: number
): Promise<SeedRecordResult> {
  const result = createRecordResult();

  for (const category of DEFAULT_CATEGORIES) {
    const insertion = await database.runAsync(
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
      ON CONFLICT DO NOTHING;
      `,
      category.id,
      category.name,
      category.type,
      category.icon,
      category.color,
      category.is_default ? 1 : 0,
      category.is_archived ? 1 : 0,
      timestamp,
      timestamp
    );

    recordInsertion(
      result,
      insertion.changes
    );
  }

  return result;
}

// ==================================================
// RESOLVE DEFAULT ACCOUNT
// ==================================================

async function resolveDefaultAccountId(
  database: SQLiteDatabase
): Promise<string> {
  // Prefer the default Cash account if available.

  const cashAccount =
    await database.getFirstAsync<{
      id: string;
    }>(
      `
      SELECT id
      FROM accounts
      WHERE id = ?
        AND is_archived = 0;
      `,
      DEFAULT_ACCOUNT_IDS.CASH
    );

  if (cashAccount) {
    return cashAccount.id;
  }

  // Otherwise use the oldest active account.

  const activeAccount =
    await database.getFirstAsync<{
      id: string;
    }>(
      `
      SELECT id
      FROM accounts
      WHERE is_archived = 0
      ORDER BY created_at ASC, id ASC
      LIMIT 1;
      `
    );

  if (!activeAccount) {
    throw new Error(
      'No active account is available for default settings.'
    );
  }

  return activeAccount.id;
}

// ==================================================
// SEED DEFAULT SETTINGS
// ==================================================

async function seedSettings(
  database: SQLiteDatabase,
  timestamp: number
): Promise<SeedRecordResult> {
  const result = createRecordResult();

  for (const setting of DEFAULT_SETTINGS) {
    let value = setting.value;

    if (
      setting.key === SETTING_KEYS.DEFAULT_ACCOUNT_ID
    ) {
      const existingSetting =
        await database.getFirstAsync<{
          key: string;
        }>(
          `
          SELECT key
          FROM settings
          WHERE key = ?;
          `,
          setting.key
        );

      if (existingSetting) {
        result.skipped += 1;

        continue;
      }

      value = await resolveDefaultAccountId(
        database
      );
    }

    const insertion = await database.runAsync(
      `
      INSERT INTO settings (
        key,
        value,
        value_type,
        updated_at
      )
      VALUES (?, ?, ?, ?)
      ON CONFLICT(key) DO NOTHING;
      `,
      setting.key,
      value,
      setting.value_type,
      timestamp
    );

    recordInsertion(
      result,
      insertion.changes
    );
  }

  return result;
}

// ==================================================
// SAVE SEED VERSION MARKER
// ==================================================

async function saveSeedVersion(
  database: SQLiteDatabase,
  timestamp: number
): Promise<void> {
  const insertion = await database.runAsync(
    `
    INSERT INTO settings (
      key,
      value,
      value_type,
      updated_at
    )
    VALUES (?, ?, ?, ?);
    `,
    DEFAULT_SEED_VERSION_KEY,
    String(DEFAULT_SEED_VERSION),
    'number',
    timestamp
  );

  if (insertion.changes !== 1) {
    throw new Error(
      'Failed to save database seeding version.'
    );
  }
}

// ==================================================
// VERIFY FOREIGN KEY INTEGRITY
// ==================================================

async function verifySeedIntegrity(
  database: SQLiteDatabase
): Promise<void> {
  const violations =
    await database.getAllAsync<{
      table: string;
      rowid: number | null;
      parent: string;
      fkid: number;
    }>('PRAGMA foreign_key_check;');

  if (violations.length > 0) {
    throw new Error(
      `Database contains ${violations.length} ` +
      `foreign key violation(s).`
    );
  }
}

// ==================================================
// DEVELOPMENT SEEDING REPORT
// ==================================================

function logSeedResult(
  result: DatabaseSeedResult
): void {
  if (!__DEV__) {
    return;
  }

  console.log(
    '===== DATABASE SEEDING SUMMARY ====='
  );

  console.log(
    'Previous seed version:',
    result.previousVersion
  );

  console.log(
    'Current seed version:',
    result.currentVersion
  );

  console.log(
    'Already seeded:',
    result.alreadySeeded
  );

  console.log(
    'Accounts inserted:',
    result.accounts.inserted
  );

  console.log(
    'Accounts skipped:',
    result.accounts.skipped
  );

  console.log(
    'Categories inserted:',
    result.categories.inserted
  );

  console.log(
    'Categories skipped:',
    result.categories.skipped
  );

  console.log(
    'Settings inserted:',
    result.settings.inserted
  );

  console.log(
    'Settings skipped:',
    result.settings.skipped
  );

  console.log(
    'Seed marker inserted:',
    result.markerInserted
  );

  console.log(
    'Total records inserted:',
    result.totalInserted
  );

  console.log(
    'Total records skipped:',
    result.totalSkipped
  );

  console.log(
    'Overall database seeding:',
    'PASSED'
  );

  console.log(
    '===================================='
  );
}

// ==================================================
// EXECUTE DATABASE SEEDING
// ==================================================

export async function seedDatabaseConnection(
  database: SQLiteDatabase
): Promise<DatabaseSeedResult> {
  // Validate predefined data before database writes.

  assertValidDefaultData();

  // The caller must provide an initialized database.

  await verifyDatabaseReadiness(database);

  const result = createSeedResult(0);

  if (__DEV__) {
    console.log(
      '[Budget Tracker] Starting database seeding...'
    );
  }

  // All seeding writes occur inside one transaction.

  await database.withTransactionAsync(
    async () => {
      const previousVersion =
        await getCurrentSeedVersion(database);

      result.previousVersion = previousVersion;

      result.currentVersion = previousVersion;

      // Reject unsupported newer seed versions.

      if (
        previousVersion > DEFAULT_SEED_VERSION
      ) {
        throw new Error(
          `Database seed version ${previousVersion} ` +
          `is newer than supported version ` +
          `${DEFAULT_SEED_VERSION}.`
        );
      }

      // Do not recreate defaults after initialization.

      if (
        previousVersion === DEFAULT_SEED_VERSION
      ) {
        result.alreadySeeded = true;

        return;
      }

      // Only initial seeding is currently supported.

      if (previousVersion !== 0) {
        throw new Error(
          `Unsupported seed upgrade from version ` +
          `${previousVersion}.`
        );
      }

      const timestamp = Date.now();

      // Insert accounts first.

      result.accounts = await seedAccounts(
        database,
        timestamp
      );

      // Insert categories.

      result.categories = await seedCategories(
        database,
        timestamp
      );

      // Insert application settings.

      result.settings = await seedSettings(
        database,
        timestamp
      );

      // Check relational integrity before saving
      // the completion marker.

      await verifySeedIntegrity(database);

      await saveSeedVersion(
        database,
        timestamp
      );

      const savedVersion =
        await getCurrentSeedVersion(database);

      if (
        savedVersion !== DEFAULT_SEED_VERSION
      ) {
        throw new Error(
          'Database seeding version verification failed.'
        );
      }

      result.markerInserted = true;

      result.currentVersion = savedVersion;

      result.totalInserted =
        result.accounts.inserted +
        result.categories.inserted +
        result.settings.inserted +
        1;

      result.totalSkipped =
        result.accounts.skipped +
        result.categories.skipped +
        result.settings.skipped;
    }
  );

  // Reaching this point means the transaction
  // completed successfully.

  logSeedResult(result);

  return result;
}

// ==================================================
// PUBLIC DATABASE SEEDING ENTRY POINT
// ==================================================

async function executeDatabaseSeeding():
  Promise<DatabaseSeedResult> {
  // Complete migrations before production seeding.

  await runDatabaseMigrations();

  const database = await getDatabase();

  return seedDatabaseConnection(database);
}

export async function seedDatabase():
  Promise<DatabaseSeedResult> {
  // Reuse an existing seeding operation.

  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = executeDatabaseSeeding();

  try {
    return await seedPromise;
  } catch (error) {
    if (__DEV__) {
      console.error(
        '[Budget Tracker] Database seeding failed:',
        error
      );
    }

    throw error;
  } finally {
    // Release the lock after success or failure.

    seedPromise = null;
  }
}

// ==================================================
// SEEDING EXECUTION STATUS
// ==================================================

export function isDatabaseSeeding(): boolean {
  return seedPromise !== null;
}