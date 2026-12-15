// Budget Tracker - Database Migration Execution Engine

import type { SQLiteDatabase } from 'expo-sqlite';

import type {
    AppliedMigration,
    MigrationResult,
} from '@/types/database';

import { DATABASE_CONFIG } from './config';

import { getDatabase } from './connection';

import {
    DATABASE_MIGRATIONS,
    getPendingMigrations,
    validateTargetSchemaVersion,
} from './migrations';

// ==================================================
// MIGRATION EXECUTION LOCK
// ==================================================

let migrationPromise: Promise<MigrationResult> | null = null;

// ==================================================
// READ CURRENT SCHEMA VERSION
// ==================================================

export async function getCurrentSchemaVersion(
  database?: SQLiteDatabase
): Promise<number> {
  const db = database ?? await getDatabase();

  const result = await db.getFirstAsync<{
    user_version: number;
  }>('PRAGMA user_version;');

  if (
    !result ||
    !Number.isSafeInteger(result.user_version) ||
    result.user_version < 0
  ) {
    throw new Error(
      'Unable to read a valid database schema version.'
    );
  }

  return result.user_version;
}

// ==================================================
// READ MIGRATION HISTORY
// ==================================================

export async function getAppliedMigrations(
  database?: SQLiteDatabase
): Promise<AppliedMigration[]> {
  const db = database ?? await getDatabase();

  const historyTable = await db.getFirstAsync<{
    name: string;
  }>(
    `
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name = ?;
    `,
    'schema_migrations'
  );

  if (!historyTable) {
    return [];
  }

  return db.getAllAsync<AppliedMigration>(
    `
    SELECT
      version,
      name,
      applied_at
    FROM schema_migrations
    ORDER BY version ASC;
    `
  );
}

// ==================================================
// VALIDATE MIGRATION HISTORY
// ==================================================

async function validateMigrationHistory(
  database: SQLiteDatabase,
  currentVersion: number
): Promise<void> {
  const appliedMigrations =
    await getAppliedMigrations(database);

  if (appliedMigrations.length !== currentVersion) {
    throw new Error(
      `Migration history mismatch. ` +
      `Schema version: ${currentVersion}. ` +
      `Recorded migrations: ${appliedMigrations.length}.`
    );
  }

  for (
    let index = 0;
    index < appliedMigrations.length;
    index += 1
  ) {
    const applied = appliedMigrations[index];

    const registered = DATABASE_MIGRATIONS[index];

    if (
      !registered ||
      applied.version !== registered.version ||
      applied.name !== registered.name
    ) {
      throw new Error(
        `Invalid migration history at version ${
          applied.version
        }.`
      );
    }
  }
}

// ==================================================
// VERIFY FOREIGN KEY ENFORCEMENT
// ==================================================

async function verifyForeignKeys(
  database: SQLiteDatabase
): Promise<void> {
  const result = await database.getFirstAsync<{
    foreign_keys: number;
  }>('PRAGMA foreign_keys;');

  if (!result || result.foreign_keys !== 1) {
    throw new Error(
      'Database migrations require foreign key enforcement.'
    );
  }
}

// ==================================================
// VERIFY FOREIGN KEY INTEGRITY
// ==================================================

async function verifyForeignKeyIntegrity(
  database: SQLiteDatabase
): Promise<void> {
  const violations = await database.getAllAsync<{
    table: string;
    rowid: number | null;
    parent: string;
    fkid: number;
  }>('PRAGMA foreign_key_check;');

  if (violations.length > 0) {
    throw new Error(
      `Migration produced ${violations.length} ` +
      `foreign key violation(s).`
    );
  }
}

// ==================================================
// EXECUTE DATABASE MIGRATIONS
// ==================================================

async function executeMigrations():
  Promise<MigrationResult> {
  validateTargetSchemaVersion();

  const database = await getDatabase();

  await verifyForeignKeys(database);

  const previousVersion =
    await getCurrentSchemaVersion(database);

  const pendingMigrations =
    getPendingMigrations(previousVersion);

  await validateMigrationHistory(
    database,
    previousVersion
  );

  const appliedVersions: number[] = [];

  if (__DEV__) {
    console.log(
      '[Budget Tracker] Starting database migrations.'
    );

    console.log(
      '[Budget Tracker] Current schema version:',
      previousVersion
    );

    console.log(
      '[Budget Tracker] Target schema version:',
      DATABASE_CONFIG.version
    );

    console.log(
      '[Budget Tracker] Pending migrations:',
      pendingMigrations.length
    );
  }

  // Apply each migration as an independent
  // atomic database transaction.

  for (const migration of pendingMigrations) {
    if (__DEV__) {
      console.log(
        `[Budget Tracker] Applying migration ` +
        `${migration.version}: ${migration.name}`
      );
    }

    try {
      await database.withTransactionAsync(
        async () => {
          // Confirm that the database version
          // has not changed unexpectedly.

          const currentVersion =
            await getCurrentSchemaVersion(database);

          if (
            currentVersion !== migration.version - 1
          ) {
            throw new Error(
              `Unexpected database version: ${
                currentVersion
              }.`
            );
          }

          // Execute trusted, predefined SQL.
          // Never insert user input into execAsync.

          for (const statement of migration.statements) {
            await database.execAsync(statement);
          }

          // Record the migration using bound parameters.

          await database.runAsync(
            `
            INSERT INTO schema_migrations (
              version,
              name,
              applied_at
            )
            VALUES (?, ?, ?);
            `,
            migration.version,
            migration.name,
            Date.now()
          );

          // Verify relational integrity before committing.

          await verifyForeignKeyIntegrity(database);

          // Update the schema version inside
          // the same atomic transaction.

          await database.execAsync(
            `PRAGMA user_version = ${migration.version};`
          );

          // Verify that the version was updated.

          const updatedVersion =
            await getCurrentSchemaVersion(database);

          if (
            updatedVersion !== migration.version
          ) {
            throw new Error(
              'Database schema version update failed.'
            );
          }

          await validateMigrationHistory(
            database,
            updatedVersion
          );
        }
      );

      // Only record success after the transaction commits.

      appliedVersions.push(migration.version);

      if (__DEV__) {
        console.log(
          `[Budget Tracker] Migration ` +
          `${migration.version} applied successfully.`
        );
      }
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      if (__DEV__) {
        console.error(
          `[Budget Tracker] Migration ` +
          `${migration.version} failed:`,
          error
        );
      }

      throw new Error(
        `Migration ${migration.version} ` +
        `(${migration.name}) failed: ${message}`
      );
    }
  }

  // Verify the final database state.

  const currentVersion =
    await getCurrentSchemaVersion(database);

  if (
    currentVersion !== DATABASE_CONFIG.version
  ) {
    throw new Error(
      `Final schema version mismatch. ` +
      `Expected ${DATABASE_CONFIG.version}, ` +
      `received ${currentVersion}.`
    );
  }

  await validateMigrationHistory(
    database,
    currentVersion
  );

  await verifyForeignKeyIntegrity(database);

  const result: MigrationResult = {
    previousVersion,

    currentVersion,

    appliedMigrations: appliedVersions,
  };

  if (__DEV__) {
    console.log(
      '[Budget Tracker] Database migrations completed successfully.'
    );

    console.log(
      '[Budget Tracker] Previous schema version:',
      result.previousVersion
    );

    console.log(
      '[Budget Tracker] Current schema version:',
      result.currentVersion
    );

    console.log(
      '[Budget Tracker] Applied migrations:',
      result.appliedMigrations
    );
  }

  return result;
}

// ==================================================
// PUBLIC MIGRATION ENTRY POINT
// ==================================================

export async function runDatabaseMigrations():
  Promise<MigrationResult> {
  // Reuse an existing migration operation
  // if initialization is requested simultaneously.

  if (migrationPromise) {
    return migrationPromise;
  }

  migrationPromise = executeMigrations();

  try {
    return await migrationPromise;
  } finally {
    // Release the execution lock after
    // either success or failure.

    migrationPromise = null;
  }
}

// ==================================================
// MIGRATION STATUS
// ==================================================

export function isMigrationRunning(): boolean {
  return migrationPromise !== null;
}