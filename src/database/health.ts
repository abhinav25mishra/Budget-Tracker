// Budget Tracker - Database Health Checks

import type { DatabaseHealth } from '@/types/database';

import { DATABASE_CONFIG } from './config';

import {
    getDatabase,
    isDatabaseConnected,
} from './connection';

// ==================================================
// EXTENDED DATABASE HEALTH REPORT
// ==================================================

export interface DatabaseHealthReport
  extends DatabaseHealth {
  isHealthy: boolean;
  queryExecutionPassed: boolean;
  foreignKeyCheckPassed: boolean;
  busyTimeoutMs: number;
  configurationCheckPassed: boolean;
  integrityMessages: string[];
  issues: string[];
}

// ==================================================
// DATABASE HEALTH CHECK
// ==================================================

export async function checkDatabaseHealth():
  Promise<DatabaseHealthReport> {

  const report: DatabaseHealthReport = {
    isConnected: false,
    isHealthy: false,
    schemaVersion: 0,
    foreignKeysEnabled: false,
    journalMode: 'UNKNOWN',
    integrityCheckPassed: false,
    queryExecutionPassed: false,
    foreignKeyCheckPassed: false,
    busyTimeoutMs: 0,
    configurationCheckPassed: false,
    integrityMessages: [],
    issues: [],
    checkedAt: Date.now(),
  };

  try {
    const database = await getDatabase();

    report.isConnected = isDatabaseConnected();

    // Verify SQL query execution.

    const queryResult =
      await database.getFirstAsync<{
        connected: number;
      }>('SELECT 1 AS connected;');

    report.queryExecutionPassed =
      queryResult?.connected === 1;

    // Read the current schema version.

    const versionResult =
      await database.getFirstAsync<{
        user_version: number;
      }>('PRAGMA user_version;');

    if (!versionResult) {
      throw new Error(
        'Unable to read database schema version.'
      );
    }

    report.schemaVersion =
      versionResult.user_version;

    // Verify foreign key enforcement.

    const foreignKeyResult =
      await database.getFirstAsync<{
        foreign_keys: number;
      }>('PRAGMA foreign_keys;');

    report.foreignKeysEnabled =
      foreignKeyResult?.foreign_keys === 1;

    // Read the current journal mode.

    const journalResult =
      await database.getFirstAsync<{
        journal_mode: string;
      }>('PRAGMA journal_mode;');

    report.journalMode =
      journalResult?.journal_mode.toUpperCase()
      ?? 'UNKNOWN';

    // Read the configured busy timeout.

    const timeoutResult =
      await database.getFirstAsync<{
        timeout: number;
      }>('PRAGMA busy_timeout;');

    report.busyTimeoutMs =
      timeoutResult?.timeout ?? 0;

    // Check database structural integrity.

    const integrityResults =
      await database.getAllAsync<{
        integrity_check: string;
      }>('PRAGMA integrity_check;');

    report.integrityMessages =
      integrityResults.map(
        (row) => row.integrity_check
      );

    report.integrityCheckPassed =
      report.integrityMessages.length === 1 &&
      report.integrityMessages[0] === 'ok';

    // Check for invalid foreign key references.

    const foreignKeyViolations =
      await database.getAllAsync<{
        table: string;
        rowid: number | null;
        parent: string;
        fkid: number;
      }>('PRAGMA foreign_key_check;');

    report.foreignKeyCheckPassed =
      foreignKeyViolations.length === 0;

    // Verify database configuration.

    report.configurationCheckPassed =
      report.foreignKeysEnabled ===
        DATABASE_CONFIG.enableForeignKeys &&
      report.journalMode ===
        DATABASE_CONFIG.journalMode &&
      report.busyTimeoutMs ===
        DATABASE_CONFIG.busyTimeoutMs;

    // Collect detected issues.

    if (!report.isConnected) {
      report.issues.push(
        'Database connection is unavailable.'
      );
    }

    if (!report.queryExecutionPassed) {
      report.issues.push(
        'SQL query execution failed.'
      );
    }

    if (!report.configurationCheckPassed) {
      report.issues.push(
        'Database configuration does not match expected settings.'
      );
    }

    if (!report.integrityCheckPassed) {
      report.issues.push(
        'Database integrity check failed.'
      );
    }

    if (!report.foreignKeyCheckPassed) {
      report.issues.push(
        'Invalid foreign key references detected.'
      );
    }

    if (
      report.schemaVersion >
      DATABASE_CONFIG.version
    ) {
      report.issues.push(
        'Database schema is newer than the supported version.'
      );
    }

    // Determine overall database health.

    report.isHealthy =
      report.issues.length === 0;

  } catch (error) {
    report.isHealthy = false;

    report.isConnected =
      isDatabaseConnected();

    report.issues.push(
      error instanceof Error
        ? error.message
        : 'Unknown database health check error.'
    );
  }

  report.checkedAt = Date.now();

  return report;
}

// ==================================================
// DATABASE HEALTH LOGGING
// ==================================================

export async function logDatabaseHealth():
  Promise<DatabaseHealthReport> {

  const report = await checkDatabaseHealth();

  if (__DEV__) {
    console.log(
      '===== BUDGET TRACKER DATABASE HEALTH ====='
    );

    console.log(
      'Connected:',
      report.isConnected
    );

    console.log(
      'SQL query execution:',
      report.queryExecutionPassed
        ? 'PASSED'
        : 'FAILED'
    );

    console.log(
      'Schema version:',
      report.schemaVersion
    );

    console.log(
      'Foreign keys enabled:',
      report.foreignKeysEnabled
    );

    console.log(
      'Journal mode:',
      report.journalMode
    );

    console.log(
      'Busy timeout:',
      `${report.busyTimeoutMs} ms`
    );

    console.log(
      'Configuration check:',
      report.configurationCheckPassed
        ? 'PASSED'
        : 'FAILED'
    );

    console.log(
      'Integrity check:',
      report.integrityCheckPassed
        ? 'PASSED'
        : 'FAILED'
    );

    console.log(
      'Foreign key check:',
      report.foreignKeyCheckPassed
        ? 'PASSED'
        : 'FAILED'
    );

    console.log(
      'Overall database health:',
      report.isHealthy
        ? 'HEALTHY'
        : 'UNHEALTHY'
    );

    if (report.issues.length > 0) {
      console.warn(
        'Database issues:',
        report.issues
      );
    }

    console.log(
      '=========================================='
    );
  }

  return report;
}