import { migration003 } from './003_recharges';
import { migration002 } from './002_savings_goals';
// Budget Tracker - Database Migration Registry

import type { DatabaseMigration } from '@/types/database';

import { DATABASE_CONFIG } from '../config';

import { migration001 } from './001_initial_schema';

// ==================================================
// MIGRATION REGISTRY
// ==================================================

export const DATABASE_MIGRATIONS:
  readonly DatabaseMigration[] = Object.freeze([
  migration001,
  migration002,
  migration003,
]);

// ==================================================
// VALIDATE MIGRATION REGISTRY
// ==================================================

export function validateMigrations(
  migrations: readonly DatabaseMigration[] =
    DATABASE_MIGRATIONS
): void {
  const registeredVersions = new Set<number>();

  let expectedVersion = 1;

  for (const migration of migrations) {
    // Validate migration version.

    if (
      !Number.isSafeInteger(migration.version) ||
      migration.version < 1
    ) {
      throw new Error(
        `Invalid migration version: ${migration.version}`
      );
    }

    // Prevent duplicate migration versions.

    if (registeredVersions.has(migration.version)) {
      throw new Error(
        `Duplicate migration version: ${migration.version}`
      );
    }

    // Ensure migrations are registered sequentially.

    if (migration.version !== expectedVersion) {
      throw new Error(
        `Invalid migration sequence. Expected version ${
          expectedVersion
        }, received ${migration.version}.`
      );
    }

    // Validate migration name.

    if (!migration.name.trim()) {
      throw new Error(
        `Migration ${migration.version} has no name.`
      );
    }

    // Validate migration statements.

    if (migration.statements.length === 0) {
      throw new Error(
        `Migration ${migration.version} has no SQL statements.`
      );
    }

    for (const statement of migration.statements) {
      if (!statement.trim()) {
        throw new Error(
          `Migration ${migration.version} contains an empty SQL statement.`
        );
      }
    }

    // Register the validated migration version.

    registeredVersions.add(migration.version);

    expectedVersion += 1;
  }
}

// ==================================================
// GET LATEST MIGRATION VERSION
// ==================================================

export function getLatestMigrationVersion(): number {
  validateMigrations();

  if (DATABASE_MIGRATIONS.length === 0) {
    return 0;
  }

  return DATABASE_MIGRATIONS[
    DATABASE_MIGRATIONS.length - 1
  ].version;
}

// ==================================================
// VALIDATE TARGET SCHEMA VERSION
// ==================================================

export function validateTargetSchemaVersion(): void {
  const latestVersion =
    getLatestMigrationVersion();

  if (
    latestVersion !== DATABASE_CONFIG.version
  ) {
    throw new Error(
      `Database schema version mismatch. ` +
      `Configured version: ${DATABASE_CONFIG.version}. ` +
      `Latest migration version: ${latestVersion}.`
    );
  }
}

// ==================================================
// GET PENDING MIGRATIONS
// ==================================================

export function getPendingMigrations(
  currentVersion: number
): DatabaseMigration[] {
  validateTargetSchemaVersion();

  // Validate the existing database version.

  if (
    !Number.isSafeInteger(currentVersion) ||
    currentVersion < 0
  ) {
    throw new Error(
      `Invalid current database version: ${currentVersion}`
    );
  }

  const latestVersion =
    getLatestMigrationVersion();

  // Prevent unsupported database downgrades.

  if (currentVersion > latestVersion) {
    throw new Error(
      `Database version ${currentVersion} is newer ` +
      `than the supported version ${latestVersion}.`
    );
  }

  // Return only migrations that have not been applied.

  return DATABASE_MIGRATIONS.filter(
    (migration) =>
      migration.version > currentVersion
  );
}