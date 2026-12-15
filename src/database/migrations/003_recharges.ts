import type { DatabaseMigration } from '@/types/database';

export const migration003: DatabaseMigration = {
  version: 3,
  name: 'recharge_tracker',
  statements: [
    `
    CREATE TABLE recharges (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL
        CHECK (length(trim(name)) BETWEEN 1 AND 100),
      amount_minor INTEGER NOT NULL
        CHECK (
          typeof(amount_minor) = 'integer'
          AND amount_minor BETWEEN 1 AND 9007199254740991
        ),
      recharge_date TEXT NOT NULL
        CHECK (
          date(recharge_date, '+0 days') IS NOT NULL
          AND date(recharge_date, '+0 days') = recharge_date
        ),
      expiry_date TEXT NOT NULL
        CHECK (
          date(expiry_date, '+0 days') IS NOT NULL
          AND date(expiry_date, '+0 days') = expiry_date
        ),
      validity_days INTEGER NOT NULL
        CHECK (
          typeof(validity_days) = 'integer'
          AND validity_days BETWEEN 1 AND 3660
        ),
      reminder_days INTEGER NOT NULL DEFAULT 3
        CHECK (reminder_days IN (0, 1, 3, 7)),
      status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'renewed')),
      reminder_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      CHECK (expiry_date >= recharge_date)
    );
    `,
    `
    CREATE INDEX idx_recharges_expiry
    ON recharges(status, expiry_date);
    `,
  ],
};
