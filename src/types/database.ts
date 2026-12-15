// Budget Tracker - Database Data Models

import type { Timestamp } from './finance';

// ==================================================
// DATABASE CONFIGURATION
// ==================================================

export type DatabaseJournalMode =
  | 'DELETE'
  | 'TRUNCATE'
  | 'PERSIST'
  | 'MEMORY'
  | 'WAL'
  | 'OFF';

export interface DatabaseConfig {
  name: string;
  version: number;
  enableForeignKeys: boolean;
  journalMode: DatabaseJournalMode;
  busyTimeoutMs: number;
}

// ==================================================
// DATABASE MIGRATIONS
// ==================================================

export interface DatabaseMigration {
  version: number;
  name: string;
  statements: readonly string[];
}

export interface AppliedMigration {
  version: number;
  name: string;
  applied_at: Timestamp;
}

export interface MigrationResult {
  previousVersion: number;
  currentVersion: number;
  appliedMigrations: number[];
}

// ==================================================
// DATABASE INITIALIZATION
// ==================================================

export type DatabaseStatus =
  | 'idle'
  | 'initializing'
  | 'ready'
  | 'error';

export interface DatabaseState {
  status: DatabaseStatus;
  schemaVersion: number;
  error: string | null;
  initializedAt: Timestamp | null;
}

// ==================================================
// DATABASE ERROR TYPES
// ==================================================

export type DatabaseErrorCode =
  | 'CONNECTION_FAILED'
  | 'INITIALIZATION_FAILED'
  | 'MIGRATION_FAILED'
  | 'QUERY_FAILED'
  | 'INSERT_FAILED'
  | 'UPDATE_FAILED'
  | 'DELETE_FAILED'
  | 'RECORD_NOT_FOUND'
  | 'CONSTRAINT_VIOLATION'
  | 'VALIDATION_FAILED'
  | 'DATABASE_NOT_READY'
  | 'UNKNOWN_ERROR';

export interface DatabaseErrorDetails {
  code: DatabaseErrorCode;
  message: string;
  operation?: string;
  cause?: unknown;
}

// ==================================================
// DATABASE OPERATION RESULTS
// ==================================================

export interface DatabaseSuccess<T> {
  success: true;
  data: T;
}

export interface DatabaseFailure {
  success: false;
  error: DatabaseErrorDetails;
}

export type DatabaseResult<T> =
  | DatabaseSuccess<T>
  | DatabaseFailure;

// ==================================================
// PAGINATION
// ==================================================

export interface PaginationOptions {
  limit: number;
  offset: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

// ==================================================
// DATABASE HEALTH
// ==================================================

export interface DatabaseHealth {
  isConnected: boolean;
  schemaVersion: number;
  foreignKeysEnabled: boolean;
  journalMode: string;
  integrityCheckPassed: boolean;
  checkedAt: Timestamp;
}

// ==================================================
// DATABASE STATISTICS
// ==================================================

export interface DatabaseStatistics {
  accountCount: number;
  categoryCount: number;
  transactionCount: number;
  budgetCount: number;
  transferCount: number;
  schemaVersion: number;
}

// ==================================================
// SQLITE DATA TYPES
// ==================================================

export type SQLiteBoolean = 0 | 1;

export type DatabaseValue =
  | string
  | number
  | null
  | Uint8Array;

// ==================================================
// APPLICATION SETTINGS
// ==================================================

export type SettingValueType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'json';

export interface AppSetting {
  key: string;
  value: string;
  value_type: SettingValueType;
  updated_at: Timestamp;
}

export type SettingValue =
  | string
  | number
  | boolean
  | null
  | SettingValue[]
  | { [key: string]: SettingValue };