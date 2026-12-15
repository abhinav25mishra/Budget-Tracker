import type { DatabaseMigration } from '@/types/database';

export const migration002: DatabaseMigration = {
  version: 2,
  name: 'savings_goals',

  statements: [
    `
    CREATE TABLE goals (
      id TEXT PRIMARY KEY NOT NULL,

      name TEXT NOT NULL
        CHECK (length(trim(name)) BETWEEN 1 AND 100),

      target_minor INTEGER NOT NULL
        CHECK (
          typeof(target_minor) = 'integer'
          AND target_minor BETWEEN 1 AND 9007199254740991
        ),

      saved_minor INTEGER NOT NULL DEFAULT 0
        CHECK (
          typeof(saved_minor) = 'integer'
          AND saved_minor BETWEEN 0 AND 9007199254740991
        ),

      target_date TEXT
        CHECK (
          target_date IS NULL
          OR (
            target_date GLOB
              '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
            AND date(target_date, '+0 days') IS NOT NULL
            AND date(target_date, '+0 days') = target_date
          )
        ),

      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    `,
  ],
};
