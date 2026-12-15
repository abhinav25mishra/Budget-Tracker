import type { SQLiteDatabase } from 'expo-sqlite';

import {
  BACKUP_TABLES,
  validateBackup,
  readBackupPayload,
  calculateBackupChecksum,
  withBackupDatabase,
  type BackupTable,
  type BackupPayload,
  type BackupEnvelope,
} from './backupService';

import { saveBackupFile } from './backupFileService';
import { AccountRepository } from '@/database/repositories/accountRepository';

interface ColumnInfo {
  name: string;
  type: string;
  notnull: number;
  pk: number;
}

async function getColumns(
  db: SQLiteDatabase,
  table: BackupTable
): Promise<ColumnInfo[]> {
  const columns = await db.getAllAsync<ColumnInfo>(
    `PRAGMA table_info("${table}")`
  );

  if (
    !columns.length ||
    columns.some(column =>
      !/^[a-z_][a-z0-9_]*$/.test(column.name) ||
      !['TEXT', 'INTEGER'].includes(column.type)
    )
  ) {
    throw new Error(`Unsupported table structure: ${table}`);
  }

  return columns;
}

async function validateRows(
  db: SQLiteDatabase,
  payload: BackupPayload
): Promise<void> {
  for (const table of BACKUP_TABLES) {
    const columns = await getColumns(db, table);

    for (const row of payload.data[table]) {
      if (Object.keys(row).length !== columns.length) {
        throw new Error(`Column mismatch in ${table}`);
      }

      for (const column of columns) {
        if (!Object.prototype.hasOwnProperty.call(
          row, column.name
        )) {
          throw new Error(`Missing column in ${table}`);
        }

        const value = row[column.name];

        if (value === null) {
          if (column.notnull || column.pk) {
            throw new Error(`Missing required value in ${table}`);
          }
        } else if (
          column.type === 'TEXT'
            ? typeof value !== 'string'
            : !Number.isSafeInteger(value)
        ) {
          throw new Error(`Invalid field type in ${table}`);
        }
      }
    }
  }
}

function validateSettings(payload: BackupPayload): void {
  const settings = payload.data.settings;

  const seed = settings.find(
    row => row.key === 'default_seed_version'
  );

  if (seed?.value !== '1' || seed.value_type !== 'number') {
    throw new Error('Missing database seed marker.');
  }

  const account = settings.find(
    row => row.key === 'default_account_id'
  );

  if (
    account?.value_type !== 'string' ||
    !payload.data.accounts.some(row =>
      row.id === account.value && row.is_archived === 0
    )
  ) {
    throw new Error('Invalid default account.');
  }

  const theme = settings.find(
    row => row.key === 'theme_mode'
  );

  if (
    theme?.value_type !== 'string' ||
    !['light', 'dark', 'system'].includes(String(theme.value))
  ) {
    throw new Error('Invalid theme preference.');
  }
}

async function insertRows(
  db: SQLiteDatabase,
  payload: BackupPayload
): Promise<void> {
  for (const table of BACKUP_TABLES) {
    const columns = await getColumns(db, table);

    const names = columns.map(c => `"${c.name}"`).join(', ');
    const placeholders = columns.map(() => '?').join(', ');

    const sql = `INSERT INTO "${table}" (${names})
      VALUES (${placeholders})`;

    for (const row of payload.data[table]) {
      const values = columns.map(column =>
        table === 'recharges' && column.name === 'reminder_at'
          ? null
          : row[column.name] ?? null
      );

      await db.runAsync(sql, values);
    }
  }
}

async function verifyRestoredDatabase(
  db: SQLiteDatabase
): Promise<void> {
  const integrity = await db.getAllAsync<{
    integrity_check: string;
  }>('PRAGMA integrity_check');

  if (
    integrity.length !== 1 ||
    integrity[0].integrity_check !== 'ok'
  ) {
    throw new Error('Database integrity check failed.');
  }

  const foreignKeys = await db.getAllAsync(
    'PRAGMA foreign_key_check'
  );

  if (foreignKeys.length) {
    throw new Error('Invalid financial record references.');
  }

  const repository = new AccountRepository(db);

  const balances = await repository.getAccountsWithBalances({
    includeArchived: true,
  });

  const total = await repository.getTotalBalance();

  if (!balances.success || !total.success) {
    throw new Error('Financial balance validation failed.');
  }
}

export async function restoreBackup(
  backup: BackupEnvelope
): Promise<string> {
  const { payload } = await validateBackup(backup);

  return withBackupDatabase(async (db) => {
    await db.execAsync('BEGIN IMMEDIATE');

    try {
      await validateRows(db, payload);
      validateSettings(payload);

      const current = await readBackupPayload(db);

      const recovery = await saveBackupFile({
        payload: current,
        checksum: await calculateBackupChecksum(current),
      }, 'recovery');

      for (const table of [...BACKUP_TABLES].reverse()) {
        await db.execAsync(`DELETE FROM "${table}"`);
      }

      await insertRows(db, payload);
      await verifyRestoredDatabase(db);

      await db.execAsync('COMMIT');

      return recovery.uri;
    } catch (error) {
      await db.execAsync('ROLLBACK');
      throw error;
    }
  });
}
