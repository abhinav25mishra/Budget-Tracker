import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';

import { DATABASE_CONFIG } from '@/database/config';

export const BACKUP_TABLES = [
  'accounts',
  'categories',
  'transactions',
  'budgets',
  'transfers',
  'goals',
  'recharges',
  'settings',
] as const;

export type BackupTable = typeof BACKUP_TABLES[number];

export type BackupRow = Record<
  string, string | number | null
>;

export type BackupData = Record<BackupTable, BackupRow[]>;

export interface BackupPayload {
  format: 'budget-tracker';
  formatVersion: 1;
  schemaVersion: number;
  createdAt: string;
  data: BackupData;
}

export interface BackupEnvelope {
  payload: BackupPayload;
  checksum: string;
}

export async function withBackupDatabase<T>(
  operation: (db: SQLite.SQLiteDatabase) => Promise<T>
): Promise<T> {
  const db = await SQLite.openDatabaseAsync(
    DATABASE_CONFIG.name,
    { useNewConnection: true }
  );

  try {
    await db.execAsync('PRAGMA busy_timeout = 5000;');
    await db.execAsync('PRAGMA foreign_keys = ON;');

    const foreignKeys = await db.getFirstAsync<{
      foreign_keys: number;
    }>('PRAGMA foreign_keys;');

    if (foreignKeys?.foreign_keys !== 1) {
      throw new Error('Foreign key protection unavailable.');
    }

    const version = await db.getFirstAsync<{
      user_version: number;
    }>('PRAGMA user_version;');

    if (version?.user_version !== DATABASE_CONFIG.version) {
      throw new Error('Database version mismatch.');
    }

    return await operation(db);
  } finally {
    await db.closeAsync();
  }
}

export async function readBackupPayload(
  db: SQLite.SQLiteDatabase
): Promise<BackupPayload> {
  const data = {} as BackupData;

  for (const table of BACKUP_TABLES) {
    data[table] = await db.getAllAsync<BackupRow>(
      `SELECT * FROM "${table}" ORDER BY rowid`
    );
  }

  return {
    format: 'budget-tracker',
    formatVersion: 1,
    schemaVersion: DATABASE_CONFIG.version,
    createdAt: new Date().toISOString(),
    data,
  };
}

export async function createBackupPayload():
  Promise<BackupPayload> {
  return withBackupDatabase(async (db) => {
    let payload: BackupPayload | undefined;

    await db.withTransactionAsync(async () => {
      payload = await readBackupPayload(db);
    });

    if (!payload) {
      throw new Error('Backup creation failed.');
    }

    return payload;
  });
}

export async function calculateBackupChecksum(
  payload: BackupPayload
): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    JSON.stringify(payload)
  );
}

export async function createBackup():
  Promise<BackupEnvelope> {
  const payload = await createBackupPayload();

  return {
    payload,
    checksum: await calculateBackupChecksum(payload),
  };
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value);
}

export async function validateBackup(
  input: unknown
): Promise<BackupEnvelope> {
  if (
    !isRecord(input) ||
    !isRecord(input.payload) ||
    typeof input.checksum !== 'string' ||
    !/^[a-f0-9]{64}$/.test(input.checksum)
  ) {
    throw new Error('Invalid backup format.');
  }

  const payload = input.payload;

  if (
    payload.format !== 'budget-tracker' ||
    payload.formatVersion !== 1 ||
    payload.schemaVersion !== DATABASE_CONFIG.version
  ) {
    throw new Error('Incompatible backup version.');
  }

  if (
    typeof payload.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(payload.createdAt))
  ) {
    throw new Error('Invalid backup date.');
  }

  const data = payload.data;

  if (
    !isRecord(data) ||
    Object.keys(data).length !== BACKUP_TABLES.length
  ) {
    throw new Error('Invalid backup tables.');
  }

  let count = 0;

  for (const table of BACKUP_TABLES) {
    const rows = data[table];

    if (!Array.isArray(rows)) {
      throw new Error(`Missing table: ${table}`);
    }

    count += rows.length;

    if (count > 100000) {
      throw new Error('Backup contains too many records.');
    }

    for (const row of rows) {
      if (!isRecord(row)) {
        throw new Error(`Invalid record in ${table}`);
      }

      for (const value of Object.values(row)) {
        if (
          value !== null &&
          typeof value !== 'string' &&
          !(typeof value === 'number' &&
            Number.isSafeInteger(value))
        ) {
          throw new Error(`Invalid stored value in ${table}`);
        }
      }
    }
  }

  const validatedPayload =
    payload as unknown as BackupPayload;

  const expectedChecksum =
    await calculateBackupChecksum(validatedPayload);

  if (expectedChecksum !== input.checksum) {
    throw new Error('Backup checksum verification failed.');
  }

  return {
    payload: validatedPayload,
    checksum: expectedChecksum,
  };
}
