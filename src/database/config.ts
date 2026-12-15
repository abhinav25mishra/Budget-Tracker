// Budget Tracker - SQLite Database Configuration

import type { DatabaseConfig } from '@/types/database';

import type { CurrencyCode } from '@/types/finance';

// ==================================================
// DATABASE CONFIGURATION
// ==================================================

export const DATABASE_CONFIG: Readonly<DatabaseConfig> =
  Object.freeze({
    name: 'budget_tracker.db',

    version: 3,

    enableForeignKeys: true,

    journalMode: 'WAL',

    busyTimeoutMs: 5000,
  });

// ==================================================
// APPLICATION FINANCIAL DEFAULTS
// ==================================================

export const DEFAULT_CURRENCY: CurrencyCode = 'INR';

export const DEFAULT_LOCALE = 'en-IN';

export const CURRENCY_MINOR_UNIT_FACTOR = 100;

// ==================================================
// PAGINATION DEFAULTS
// ==================================================

export const DEFAULT_PAGE_SIZE = 50;

export const MAX_PAGE_SIZE = 200;

// ==================================================
// BUDGET DEFAULTS
// ==================================================

export const DEFAULT_BUDGET_ALERT_THRESHOLD = 80;

export const BUDGET_LIMIT_THRESHOLD = 100;

// ==================================================
// DATABASE TABLE NAMES
// ==================================================

export const DATABASE_TABLES = Object.freeze({
  ACCOUNTS: 'accounts',

  CATEGORIES: 'categories',

  TRANSACTIONS: 'transactions',

  TRANSFERS: 'transfers',

  BUDGETS: 'budgets',

  GOALS: 'goals',

  GOAL_CONTRIBUTIONS: 'goal_contributions',

  RECURRING_TRANSACTIONS: 'recurring_transactions',

  SUBSCRIPTIONS: 'subscriptions',

  REMINDERS: 'reminders',

  ENVELOPES: 'envelopes',

  ENVELOPE_ALLOCATIONS: 'envelope_allocations',

  CHALLENGES: 'challenges',

  SPLIT_BILLS: 'split_bills',

  SPLIT_BILL_MEMBERS: 'split_bill_members',

  SETTINGS: 'settings',

  SCHEMA_MIGRATIONS: 'schema_migrations',
} as const);

// ==================================================
// DATABASE TABLE NAME TYPE
// ==================================================

export type DatabaseTableName =
  (typeof DATABASE_TABLES)[keyof typeof DATABASE_TABLES];

// ==================================================
// APPLICATION SETTING KEYS
// ==================================================

export const SETTING_KEYS = Object.freeze({
  THEME_MODE: 'theme_mode',

  CURRENCY: 'currency',

  LOCALE: 'locale',

  ONBOARDING_COMPLETED: 'onboarding_completed',

  DEFAULT_ACCOUNT_ID: 'default_account_id',

  MONTHLY_INCOME_MINOR: 'monthly_income_minor',

  WORKING_HOURS_PER_MONTH: 'working_hours_per_month',

  NOTIFICATIONS_ENABLED: 'notifications_enabled',

  BUDGET_ALERTS_ENABLED: 'budget_alerts_enabled',

  PAYMENT_REMINDERS_ENABLED: 'payment_reminders_enabled',

  APP_LOCK_ENABLED: 'app_lock_enabled',

  BIOMETRIC_ENABLED: 'biometric_enabled',

  LAST_BACKUP_AT: 'last_backup_at',
} as const);

export type SettingKey =
  (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];