// Budget Tracker - Migration 001
// Initial Financial Database Schema

import type { DatabaseMigration } from '@/types/database';

export const migration001: DatabaseMigration = {
  version: 1,

  name: 'initial_financial_schema',

  statements: [
    // ==============================================
    // MIGRATION HISTORY
    // ==============================================

    `
    CREATE TABLE schema_migrations (
      version INTEGER PRIMARY KEY
        CHECK (version > 0),

      name TEXT NOT NULL,

      applied_at INTEGER NOT NULL
    );
    `,

    // ==============================================
    // ACCOUNTS
    // ==============================================

    `
    CREATE TABLE accounts (
      id TEXT PRIMARY KEY NOT NULL,

      name TEXT NOT NULL
        CHECK (length(trim(name)) > 0),

      type TEXT NOT NULL
        CHECK (
          type IN (
            'cash',
            'bank',
            'wallet',
            'credit_card',
            'other'
          )
        ),

      opening_balance_minor INTEGER NOT NULL DEFAULT 0
        CHECK (
          typeof(opening_balance_minor) = 'integer'
          AND opening_balance_minor
            BETWEEN -9007199254740991
            AND 9007199254740991
        ),

      currency TEXT NOT NULL DEFAULT 'INR'
        CHECK (currency = 'INR'),

      icon TEXT NOT NULL DEFAULT 'wallet-outline',

      color TEXT NOT NULL DEFAULT '#087F5B',

      is_archived INTEGER NOT NULL DEFAULT 0
        CHECK (is_archived IN (0, 1)),

      created_at INTEGER NOT NULL,

      updated_at INTEGER NOT NULL
    );
    `,

    // ==============================================
    // CATEGORIES
    // ==============================================

    `
    CREATE TABLE categories (
      id TEXT PRIMARY KEY NOT NULL,

      name TEXT NOT NULL
        CHECK (length(trim(name)) > 0),

      type TEXT NOT NULL
        CHECK (type IN ('income', 'expense')),

      icon TEXT NOT NULL DEFAULT 'pricetag-outline',

      color TEXT NOT NULL DEFAULT '#087F5B',

      is_default INTEGER NOT NULL DEFAULT 0
        CHECK (is_default IN (0, 1)),

      is_archived INTEGER NOT NULL DEFAULT 0
        CHECK (is_archived IN (0, 1)),

      created_at INTEGER NOT NULL,

      updated_at INTEGER NOT NULL,

      UNIQUE (id, type)
    );
    `,

    // ==============================================
    // TRANSACTIONS
    // ==============================================

    `
    CREATE TABLE transactions (
      id TEXT PRIMARY KEY NOT NULL,

      account_id TEXT NOT NULL,

      category_id TEXT NOT NULL,

      type TEXT NOT NULL
        CHECK (type IN ('income', 'expense')),

      amount_minor INTEGER NOT NULL
        CHECK (
          typeof(amount_minor) = 'integer'
          AND amount_minor
            BETWEEN 1 AND 9007199254740991
        ),

      currency TEXT NOT NULL DEFAULT 'INR'
        CHECK (currency = 'INR'),

      title TEXT NOT NULL
        CHECK (length(trim(title)) > 0),

      note TEXT,

      payment_method TEXT NOT NULL
        CHECK (
          payment_method IN (
            'cash',
            'upi',
            'debit_card',
            'credit_card',
            'bank_transfer',
            'wallet',
            'cheque',
            'other'
          )
        ),

      transaction_date TEXT NOT NULL
        CHECK (
          transaction_date GLOB
            '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
          AND date(transaction_date, '+0 days') IS NOT NULL
          AND date(transaction_date, '+0 days') = transaction_date
        ),

      mood TEXT
        CHECK (
          mood IS NULL
          OR mood IN (
            'happy',
            'sad',
            'stressed',
            'excited',
            'bored',
            'neutral'
          )
        ),

      recurring_transaction_id TEXT
        CHECK (recurring_transaction_id IS NULL),

      created_at INTEGER NOT NULL,

      updated_at INTEGER NOT NULL,

      FOREIGN KEY (account_id)
        REFERENCES accounts(id)
        ON DELETE RESTRICT,

      FOREIGN KEY (category_id, type)
        REFERENCES categories(id, type)
        ON DELETE RESTRICT
    );
    `,

    // ==============================================
    // TRANSFERS
    // ==============================================

    `
    CREATE TABLE transfers (
      id TEXT PRIMARY KEY NOT NULL,

      from_account_id TEXT NOT NULL,

      to_account_id TEXT NOT NULL,

      amount_minor INTEGER NOT NULL
        CHECK (
          typeof(amount_minor) = 'integer'
          AND amount_minor
            BETWEEN 1 AND 9007199254740991
        ),

      currency TEXT NOT NULL DEFAULT 'INR'
        CHECK (currency = 'INR'),

      note TEXT,

      transfer_date TEXT NOT NULL
        CHECK (
          transfer_date GLOB
            '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
          AND date(transfer_date, '+0 days') IS NOT NULL
          AND date(transfer_date, '+0 days') = transfer_date
        ),

      created_at INTEGER NOT NULL,

      updated_at INTEGER NOT NULL,

      CHECK (from_account_id <> to_account_id),

      FOREIGN KEY (from_account_id)
        REFERENCES accounts(id)
        ON DELETE RESTRICT,

      FOREIGN KEY (to_account_id)
        REFERENCES accounts(id)
        ON DELETE RESTRICT
    );
    `,

    // ==============================================
    // BUDGETS
    // ==============================================

    `
    CREATE TABLE budgets (
      id TEXT PRIMARY KEY NOT NULL,

      category_id TEXT,

      name TEXT NOT NULL
        CHECK (length(trim(name)) > 0),

      limit_minor INTEGER NOT NULL
        CHECK (
          typeof(limit_minor) = 'integer'
          AND limit_minor
            BETWEEN 1 AND 9007199254740991
        ),

      currency TEXT NOT NULL DEFAULT 'INR'
        CHECK (currency = 'INR'),

      period_start TEXT NOT NULL
        CHECK (
          period_start GLOB
            '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
          AND date(period_start, '+0 days') IS NOT NULL
          AND date(period_start, '+0 days') = period_start
        ),

      period_end TEXT NOT NULL
        CHECK (
          period_end GLOB
            '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
          AND date(period_end, '+0 days') IS NOT NULL
          AND date(period_end, '+0 days') = period_end
        ),

      alert_threshold INTEGER NOT NULL DEFAULT 80
        CHECK (
          typeof(alert_threshold) = 'integer'
          AND alert_threshold BETWEEN 1 AND 100
        ),

      is_active INTEGER NOT NULL DEFAULT 1
        CHECK (is_active IN (0, 1)),

      created_at INTEGER NOT NULL,

      updated_at INTEGER NOT NULL,

      CHECK (period_end >= period_start),

      FOREIGN KEY (category_id)
        REFERENCES categories(id)
        ON DELETE RESTRICT
    );
    `,

    // ==============================================
    // APPLICATION SETTINGS
    // ==============================================

    `
    CREATE TABLE settings (
      key TEXT PRIMARY KEY NOT NULL,

      value TEXT NOT NULL,

      value_type TEXT NOT NULL
        CHECK (
          value_type IN (
            'string',
            'number',
            'boolean',
            'json'
          )
        ),

      updated_at INTEGER NOT NULL
    );
    `,

    // ==============================================
    // ACCOUNT INDEXES
    // ==============================================

    `
    CREATE INDEX idx_accounts_archived
      ON accounts(is_archived);
    `,

    `
    CREATE INDEX idx_accounts_type
      ON accounts(type);
    `,

    // ==============================================
    // CATEGORY INDEXES
    // ==============================================

    `
    CREATE INDEX idx_categories_type
      ON categories(type, is_archived);
    `,

    `
    CREATE UNIQUE INDEX idx_categories_unique_name
      ON categories(name COLLATE NOCASE, type);
    `,

    // ==============================================
    // TRANSACTION INDEXES
    // ==============================================

    `
    CREATE INDEX idx_transactions_date
      ON transactions(transaction_date DESC);
    `,

    `
    CREATE INDEX idx_transactions_account
      ON transactions(account_id, transaction_date);
    `,

    `
    CREATE INDEX idx_transactions_category
      ON transactions(category_id, transaction_date);
    `,

    `
    CREATE INDEX idx_transactions_type
      ON transactions(type, transaction_date);
    `,

    `
    CREATE INDEX idx_transactions_payment_method
      ON transactions(payment_method);
    `,

    `
    CREATE INDEX idx_transactions_mood
      ON transactions(mood);
    `,

    // ==============================================
    // TRANSFER INDEXES
    // ==============================================

    `
    CREATE INDEX idx_transfers_date
      ON transfers(transfer_date DESC);
    `,

    `
    CREATE INDEX idx_transfers_from_account
      ON transfers(from_account_id, transfer_date);
    `,

    `
    CREATE INDEX idx_transfers_to_account
      ON transfers(to_account_id, transfer_date);
    `,

    // ==============================================
    // BUDGET INDEXES
    // ==============================================

    `
    CREATE INDEX idx_budgets_period
      ON budgets(period_start, period_end);
    `,

    `
    CREATE INDEX idx_budgets_active
      ON budgets(is_active);
    `,

    `
    CREATE UNIQUE INDEX idx_budgets_overall_unique
      ON budgets(period_start, period_end, currency)
      WHERE category_id IS NULL;
    `,

    `
    CREATE UNIQUE INDEX idx_budgets_category_unique
      ON budgets(
        category_id,
        period_start,
        period_end,
        currency
      )
      WHERE category_id IS NOT NULL;
    `,

    // ==============================================
    // BUDGET CATEGORY VALIDATION
    // ==============================================

    `
    CREATE TRIGGER trg_budgets_category_insert
    BEFORE INSERT ON budgets
    WHEN NEW.category_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1
        FROM categories
        WHERE id = NEW.category_id
          AND type = 'expense'
      )
    BEGIN
      SELECT RAISE(
        ABORT,
        'Budget category must be an expense category'
      );
    END;
    `,

    `
    CREATE TRIGGER trg_budgets_category_update
    BEFORE UPDATE OF category_id ON budgets
    WHEN NEW.category_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1
        FROM categories
        WHERE id = NEW.category_id
          AND type = 'expense'
      )
    BEGIN
      SELECT RAISE(
        ABORT,
        'Budget category must be an expense category'
      );
    END;
    `,

    // ==============================================
    // CATEGORY TYPE PROTECTION
    // ==============================================

    `
    CREATE TRIGGER trg_categories_type_update
    BEFORE UPDATE OF type ON categories
    WHEN NEW.type <> OLD.type
    BEGIN
      SELECT RAISE(
        ABORT,
        'Category type cannot be changed'
      );
    END;
    `,
  ],
};