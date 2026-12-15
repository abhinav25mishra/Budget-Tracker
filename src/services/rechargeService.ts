import { randomUUID } from 'expo-crypto';
import { getDatabase } from '@/database/connection';
import { isRechargeDate } from '@/utils/rechargeDates';

export type ReminderDays = 0 | 1 | 3 | 7;

export interface RechargeInput {
  name: string;
  amount_minor: number;
  recharge_date: string;
  expiry_date: string;
  validity_days: number;
  reminder_days: ReminderDays;
}

export interface Recharge extends RechargeInput {
  id: string;
  status: 'active' | 'renewed';
  reminder_at: number | null;
  created_at: number;
  updated_at: number;
}

function validate(input: RechargeInput): RechargeInput {
  const name = input.name.trim();

  if (!name || name.length > 100) {
    throw new Error('Enter a valid recharge name.');
  }

  if (
    !Number.isSafeInteger(input.amount_minor) ||
    input.amount_minor <= 0
  ) {
    throw new Error('Enter a valid recharge amount.');
  }

  if (
    !isRechargeDate(input.recharge_date) ||
    !isRechargeDate(input.expiry_date)
  ) {
    throw new Error('Enter valid dates in YYYY-MM-DD format.');
  }

  if (input.expiry_date < input.recharge_date) {
    throw new Error('Expiry cannot be before the recharge date.');
  }

  if (
    !Number.isSafeInteger(input.validity_days) ||
    input.validity_days < 1 ||
    input.validity_days > 3660
  ) {
    throw new Error('Enter a valid tenure in days.');
  }

  if (![0, 1, 3, 7].includes(input.reminder_days)) {
    throw new Error('Invalid reminder preference.');
  }

  return { ...input, name };
}

function values(input: RechargeInput) {
  return [
    input.name,
    input.amount_minor,
    input.recharge_date,
    input.expiry_date,
    input.validity_days,
    input.reminder_days,
  ] as const;
}

const INSERT_SQL = `
  INSERT INTO recharges (
    id, name, amount_minor, recharge_date,
    expiry_date, validity_days, reminder_days,
    status, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
`;

export async function listRecharges(): Promise<Recharge[]> {
  const db = await getDatabase();

  return db.getAllAsync<Recharge>(`
    SELECT * FROM recharges
    ORDER BY expiry_date ASC, created_at DESC
  `);
}

export async function createRecharge(
  input: RechargeInput
): Promise<string> {
  const data = validate(input);
  const db = await getDatabase();
  const id = randomUUID();
  const now = Date.now();

  await db.runAsync(INSERT_SQL, id, ...values(data), now, now);

  return id;
}

export async function updateRecharge(
  id: string,
  input: RechargeInput
): Promise<void> {
  const data = validate(input);
  const db = await getDatabase();

  const result = await db.runAsync(
    `UPDATE recharges SET
      name = ?,
      amount_minor = ?,
      recharge_date = ?,
      expiry_date = ?,
      validity_days = ?,
      reminder_days = ?,
      reminder_at = CASE
        WHEN name = ? AND expiry_date = ?
          AND reminder_days = ?
        THEN reminder_at ELSE NULL END,
      updated_at = ?
    WHERE id = ? AND status = 'active'`,
    ...values(data),
    data.name,
    data.expiry_date,
    data.reminder_days,
    Date.now(),
    id
  );

  if (result.changes !== 1) {
    throw new Error('Active recharge not found.');
  }
}

export async function deleteRecharge(id: string): Promise<void> {
  const db = await getDatabase();

  const result = await db.runAsync(
    'DELETE FROM recharges WHERE id = ?',
    id
  );

  if (result.changes !== 1) {
    throw new Error('Recharge not found.');
  }
}

export async function renewRecharge(
  id: string,
  input: RechargeInput
): Promise<string> {
  const data = validate(input);
  const db = await getDatabase();
  const newId = randomUUID();
  const now = Date.now();

  await db.withExclusiveTransactionAsync(async (txn) => {
    const result = await txn.runAsync(
      `UPDATE recharges SET
        status = 'renewed',
        reminder_at = NULL,
        updated_at = ?
      WHERE id = ? AND status = 'active'`,
      now,
      id
    );

    if (result.changes !== 1) {
      throw new Error('Active recharge not found.');
    }

    await txn.runAsync(
      INSERT_SQL,
      newId,
      ...values(data),
      now,
      now
    );
  });

  return newId;
}
