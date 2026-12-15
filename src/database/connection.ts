// Budget Tracker - SQLite Connection Manager

import * as SQLite from 'expo-sqlite';

import { DATABASE_CONFIG } from './config';

// ==================================================
// CONNECTION STATE
// ==================================================

let databaseInstance: SQLite.SQLiteDatabase | null = null;

let connectionPromise:
  | Promise<SQLite.SQLiteDatabase>
  | null = null;

// ==================================================
// DATABASE CONFIGURATION
// ==================================================

async function configureDatabase(
  database: SQLite.SQLiteDatabase
): Promise<void> {
  // Configure the database busy timeout.

  await database.execAsync(
    `PRAGMA busy_timeout = ${DATABASE_CONFIG.busyTimeoutMs};`
  );

  // Configure the journal mode.

  await database.execAsync(
    `PRAGMA journal_mode = ${DATABASE_CONFIG.journalMode};`
  );

  // Enable or disable foreign key enforcement.

  await database.execAsync(
    `PRAGMA foreign_keys = ${
      DATABASE_CONFIG.enableForeignKeys ? 'ON' : 'OFF'
    };`
  );

  // Verify foreign key enforcement.

  const foreignKeyResult =
    await database.getFirstAsync<{
      foreign_keys: number;
    }>('PRAGMA foreign_keys;');

  const expectedForeignKeys =
    DATABASE_CONFIG.enableForeignKeys ? 1 : 0;

  if (
    foreignKeyResult?.foreign_keys !==
    expectedForeignKeys
  ) {
    throw new Error(
      'Failed to configure SQLite foreign keys.'
    );
  }

  // Verify journal mode.

  const journalResult =
    await database.getFirstAsync<{
      journal_mode: string;
    }>('PRAGMA journal_mode;');

  if (
    journalResult?.journal_mode.toUpperCase() !==
    DATABASE_CONFIG.journalMode
  ) {
    throw new Error(
      'Failed to configure SQLite journal mode.'
    );
  }
}

// ==================================================
// OPEN DATABASE CONNECTION
// ==================================================

async function openConnection(): Promise<SQLite.SQLiteDatabase> {
  let database: SQLite.SQLiteDatabase | null = null;

  try {
    database = await SQLite.openDatabaseAsync(
      DATABASE_CONFIG.name
    );

    await configureDatabase(database);

    databaseInstance = database;

    if (__DEV__) {
      console.log(
        '[Budget Tracker] SQLite database connected successfully.'
      );

      console.log(
        '[Budget Tracker] Database:',
        DATABASE_CONFIG.name
      );

      console.log(
        '[Budget Tracker] Journal mode:',
        DATABASE_CONFIG.journalMode
      );

      console.log(
        '[Budget Tracker] Foreign keys:',
        DATABASE_CONFIG.enableForeignKeys
          ? 'Enabled'
          : 'Disabled'
      );
    }

    return database;
  } catch (error) {
    // Release the connection if configuration fails.

    if (database) {
      try {
        await database.closeAsync();
      } catch (closeError) {
        if (__DEV__) {
          console.warn(
            '[Budget Tracker] Failed to close database:',
            closeError
          );
        }
      }
    }

    databaseInstance = null;

    if (__DEV__) {
      console.error(
        '[Budget Tracker] SQLite connection failed:',
        error
      );
    }

    throw error;
  }
}

// ==================================================
// GET DATABASE CONNECTION
// ==================================================

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  // Reuse an existing connection.

  if (databaseInstance) {
    return databaseInstance;
  }

  // Reuse an initialization already in progress.

  if (connectionPromise) {
    return connectionPromise;
  }

  // Create a new database connection.

  connectionPromise = openConnection();

  try {
    return await connectionPromise;
  } finally {
    // Allow another connection attempt if opening fails.

    connectionPromise = null;
  }
}

// ==================================================
// CONNECTION STATUS
// ==================================================

export function isDatabaseConnected(): boolean {
  return databaseInstance !== null;
}

// ==================================================
// CONNECTION TEST
// ==================================================

export async function testDatabaseConnection(): Promise<boolean> {
  try {
    const database = await getDatabase();

    const result = await database.getFirstAsync<{
      connected: number;
    }>('SELECT 1 AS connected;');

    return result?.connected === 1;
  } catch (error) {
    if (__DEV__) {
      console.error(
        '[Budget Tracker] Database connection test failed:',
        error
      );
    }

    return false;
  }
}