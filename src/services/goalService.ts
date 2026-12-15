import { randomUUID } from 'expo-crypto';

import { getDatabase } from '@/database/connection';
import { runDatabaseMigrations } from '@/database/migrationRunner';

import { parseRupeesToPaise } from '@/utils/transactionFormat';

export interface SavingsGoal {
  id: string;
  name: string;
  target_minor: number;
  saved_minor: number;
  target_date: string | null;
  created_at: number;
  updated_at: number;
}

export interface GoalForm {
  name: string;
  target_minor: number;
  saved_minor: number;
  target_date: string | null;
}

export function parseSavedAmount(value: string): number {
  if (/^0+(?:\.0{1,2})?$/.test(value.trim())) {
    return 0;
  }

  return parseRupeesToPaise(value);
}

async function goalDatabase() {
  await runDatabaseMigrations();
  return getDatabase();
}

function validateGoal(input: GoalForm): GoalForm {
  const name = input.name.trim();

  if (!name || name.length > 100) {
    throw new Error('Enter a goal name of up to 100 characters.');
  }

  if (
    !Number.isSafeInteger(input.target_minor) ||
    input.target_minor <= 0
  ) {
    throw new Error('Enter a positive savings target.');
  }

  if (
    !Number.isSafeInteger(input.saved_minor) ||
    input.saved_minor < 0
  ) {
    throw new Error('Saved amount cannot be negative.');
  }

  const date = input.target_date?.trim() || null;

  if (date) {
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) {
      throw new Error('Use YYYY-MM-DD for the target date.');
    }

    const parsed = new Date(date + 'T00:00:00Z');

    if (
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== date
    ) {
      throw new Error('Enter a valid target date.');
    }
  }

  return {
    ...input,
    name,
    target_date: date,
  };
}

export async function loadGoals(): Promise<SavingsGoal[]> {
  const database = await goalDatabase();

  return database.getAllAsync<SavingsGoal>(
    `SELECT * FROM goals
     ORDER BY saved_minor >= target_minor,
              updated_at DESC, id`
  );
}

export async function saveGoal(input: GoalForm, id?: string) {
  const data = validateGoal(input);
  const database = await goalDatabase();
  const now = Date.now();

  if (id) {
    const result = await database.runAsync(
      `UPDATE goals
       SET name = ?,
           target_minor = ?,
           saved_minor = ?,
           target_date = ?,
           updated_at = ?
       WHERE id = ?`,
      [
        data.name,
        data.target_minor,
        data.saved_minor,
        data.target_date,
        now,
        id,
      ]
    );

    if (result.changes !== 1) {
      throw new Error('Goal no longer exists.');
    }

    return;
  }

  await database.runAsync(
    `INSERT INTO goals (
       id, name, target_minor, saved_minor,
       target_date, created_at, updated_at
     )
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      randomUUID(),
      data.name,
      data.target_minor,
      data.saved_minor,
      data.target_date,
      now,
      now,
    ]
  );
}

export async function removeGoal(id: string) {
  const database = await goalDatabase();

  const result = await database.runAsync(
    'DELETE FROM goals WHERE id = ?',
    [id]
  );

  if (result.changes !== 1) {
    throw new Error('Goal no longer exists.');
  }
}
