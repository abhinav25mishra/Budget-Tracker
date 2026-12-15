// Budget Tracker - Shared Repository Foundation Tests

import {
  RepositoryError,
  createSuccess,
  createFailure,
  normalizeRepositoryError,
  executeRepositoryOperation,
  validateRequiredText,
  validateOptionalText,
  validateEntityId,
  validateMoneyMinor,
  toSQLiteBoolean,
  fromSQLiteBoolean,
  normalizePagination,
  createPaginatedResult,
  requireRecord,
} from './baseRepository';

import type {
  DatabaseErrorCode,
} from '@/types/database';

// ==================================================
// TEST RESULT TYPES
// ==================================================

interface BaseRepositoryTestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface BaseRepositoryTestReport {
  total: number;
  passed: number;
  failed: number;
  results: BaseRepositoryTestResult[];
}

// ==================================================
// ASSERTION HELPERS
// ==================================================

function assertCondition(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function expectRepositoryError(
  operation: () => unknown,
  expectedCode: DatabaseErrorCode
): void {
  try {
    operation();
  } catch (error) {
    assertCondition(
      error instanceof RepositoryError,
      'Expected a RepositoryError.'
    );

    assertCondition(
      error.code === expectedCode,
      `Expected ${expectedCode}, received ${error.code}.`
    );

    return;
  }

  throw new Error(
    'Expected operation to fail, but it succeeded.'
  );
}

// ==================================================
// TEST EXECUTION ENGINE
// ==================================================

export async function runBaseRepositoryTests():
  Promise<BaseRepositoryTestReport> {
  if (!__DEV__) {
    throw new Error(
      'Repository tests are available only in development mode.'
    );
  }

  const results: BaseRepositoryTestResult[] = [];

  async function runTest(
    name: string,
    operation: () => void | Promise<void>
  ): Promise<void> {
    try {
      await operation();

      results.push({
        name,
        passed: true,
      });

      console.log(`[PASS] ${name}`);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      results.push({
        name,
        passed: false,
        error: message,
      });

      console.error(`[FAIL] ${name}: ${message}`);
    }
  }

  console.log(
    '===== BASE REPOSITORY TESTS ====='
  );

  // ================================================
  // RESULT AND ERROR HANDLING TESTS
  // ================================================

  await runTest(
    '01 - Successful result creation',
    () => {
      const result = createSuccess(100);

      assertCondition(
        result.success && result.data === 100,
        'Incorrect success result.'
      );
    }
  );

  await runTest(
    '02 - Failure result creation',
    () => {
      const result = createFailure({
        code: 'VALIDATION_FAILED',
        message: 'Invalid input.',
      });

      assertCondition(
        !result.success &&
        result.error.code === 'VALIDATION_FAILED',
        'Incorrect failure result.'
      );
    }
  );

  await runTest(
    '03 - Repository error normalization',
    () => {
      const error = new RepositoryError(
        'RECORD_NOT_FOUND',
        'Account was not found.'
      );

      const result = normalizeRepositoryError(
        error,
        'getAccount'
      );

      assertCondition(
        result.code === 'RECORD_NOT_FOUND' &&
        result.operation === 'getAccount' &&
        result.message === 'Account was not found.',
        'Repository error was not preserved.'
      );
    }
  );

  await runTest(
    '04 - SQLite constraint error normalization',
    () => {
      const result = normalizeRepositoryError(
        new Error('UNIQUE constraint failed'),
        'createCategory'
      );

      assertCondition(
        result.code === 'CONSTRAINT_VIOLATION',
        'Constraint error was incorrectly classified.'
      );
    }
  );

  await runTest(
    '05 - Unknown error normalization',
    () => {
      const result = normalizeRepositoryError(
        new Error('Unexpected internal error'),
        'createAccount',
        'INSERT_FAILED'
      );

      assertCondition(
        result.code === 'INSERT_FAILED' &&
        result.message ===
          'The database operation could not be completed.',
        'Unknown error was incorrectly normalized.'
      );
    }
  );

  await runTest(
    '06 - Successful asynchronous operation',
    async () => {
      const result =
        await executeRepositoryOperation(
          'testOperation',
          async () => 500
        );

      assertCondition(
        result.success && result.data === 500,
        'Asynchronous operation result is incorrect.'
      );
    }
  );

  await runTest(
    '07 - Failed asynchronous operation',
    async () => {
      const result =
        await executeRepositoryOperation(
          'testOperation',
          async () => {
            throw new RepositoryError(
              'VALIDATION_FAILED',
              'Invalid test value.'
            );
          }
        );

      assertCondition(
        !result.success &&
        result.error.code === 'VALIDATION_FAILED',
        'Asynchronous failure was not handled.'
      );
    }
  );

  // ================================================
  // TEXT VALIDATION TESTS
  // ================================================

  await runTest(
    '08 - Required text normalization',
    () => {
      assertCondition(
        validateRequiredText(
          '  Cash Account  ',
          'Name'
        ) === 'Cash Account',
        'Required text was not trimmed.'
      );
    }
  );

  await runTest(
    '09 - Reject empty required text',
    () => {
      expectRepositoryError(
        () => validateRequiredText('   ', 'Name'),
        'VALIDATION_FAILED'
      );
    }
  );

  await runTest(
    '10 - Reject non-string required text',
    () => {
      expectRepositoryError(
        () => validateRequiredText(123, 'Name'),
        'VALIDATION_FAILED'
      );
    }
  );

  await runTest(
    '11 - Reject excessively long required text',
    () => {
      expectRepositoryError(
        () => validateRequiredText(
          'a'.repeat(256),
          'Name'
        ),
        'VALIDATION_FAILED'
      );
    }
  );

  await runTest(
    '12 - Optional text normalization',
    () => {
      assertCondition(
        validateOptionalText(
          '  Monthly expense  ',
          'Note'
        ) === 'Monthly expense',
        'Optional text was not trimmed.'
      );
    }
  );

  await runTest(
    '13 - Empty optional text becomes null',
    () => {
      assertCondition(
        validateOptionalText('', 'Note') === null &&
        validateOptionalText('   ', 'Note') === null &&
        validateOptionalText(null, 'Note') === null &&
        validateOptionalText(undefined, 'Note') === null,
        'Empty optional text was incorrectly handled.'
      );
    }
  );

  await runTest(
    '14 - Reject invalid optional text',
    () => {
      expectRepositoryError(
        () => validateOptionalText(123, 'Note'),
        'VALIDATION_FAILED'
      );

      expectRepositoryError(
        () => validateOptionalText(
          'a'.repeat(2001),
          'Note'
        ),
        'VALIDATION_FAILED'
      );
    }
  );

  // ================================================
  // ENTITY IDENTIFIER TESTS
  // ================================================

  await runTest(
    '15 - Valid entity identifier',
    () => {
      assertCondition(
        validateEntityId('default-account-cash') ===
          'default-account-cash',
        'Valid identifier was rejected.'
      );
    }
  );

  await runTest(
    '16 - Reject invalid entity identifiers',
    () => {
      expectRepositoryError(
        () => validateEntityId(''),
        'VALIDATION_FAILED'
      );

      expectRepositoryError(
        () => validateEntityId('a'.repeat(129)),
        'VALIDATION_FAILED'
      );
    }
  );

  // ================================================
  // FINANCIAL AMOUNT TESTS
  // ================================================

  await runTest(
    '17 - Valid positive financial amount',
    () => {
      assertCondition(
        validateMoneyMinor(25050) === 25050,
        'Valid financial amount was rejected.'
      );
    }
  );

  await runTest(
    '18 - Minimum positive amount of one paisa',
    () => {
      assertCondition(
        validateMoneyMinor(1) === 1,
        'One paisa was rejected.'
      );
    }
  );

  await runTest(
    '19 - Reject zero transaction amount',
    () => {
      expectRepositoryError(
        () => validateMoneyMinor(0),
        'VALIDATION_FAILED'
      );
    }
  );

  await runTest(
    '20 - Reject negative transaction amount',
    () => {
      expectRepositoryError(
        () => validateMoneyMinor(-100),
        'VALIDATION_FAILED'
      );
    }
  );

  await runTest(
    '21 - Reject fractional paise',
    () => {
      expectRepositoryError(
        () => validateMoneyMinor(100.5),
        'VALIDATION_FAILED'
      );
    }
  );

  await runTest(
    '22 - Reject unsafe integer amounts',
    () => {
      expectRepositoryError(
        () => validateMoneyMinor(
          Number.MAX_SAFE_INTEGER + 1
        ),
        'VALIDATION_FAILED'
      );
    }
  );

  await runTest(
    '23 - Reject non-finite financial amounts',
    () => {
      for (
        const amount of [
          NaN,
          Infinity,
          -Infinity,
        ]
      ) {
        expectRepositoryError(
          () => validateMoneyMinor(amount),
          'VALIDATION_FAILED'
        );
      }
    }
  );

  await runTest(
    '24 - Reject numeric strings as amounts',
    () => {
      expectRepositoryError(
        () => validateMoneyMinor('25000'),
        'VALIDATION_FAILED'
      );
    }
  );

  await runTest(
    '25 - Allow zero opening balance',
    () => {
      assertCondition(
        validateMoneyMinor(
          0,
          'Opening balance',
          true,
          true
        ) === 0,
        'Zero opening balance was rejected.'
      );
    }
  );

  await runTest(
    '26 - Allow negative opening balance',
    () => {
      assertCondition(
        validateMoneyMinor(
          -250000,
          'Opening balance',
          true,
          true
        ) === -250000,
        'Negative opening balance was rejected.'
      );
    }
  );

  await runTest(
    '27 - Accept safe integer boundaries',
    () => {
      assertCondition(
        validateMoneyMinor(
          Number.MAX_SAFE_INTEGER
        ) === Number.MAX_SAFE_INTEGER &&
        validateMoneyMinor(
          Number.MIN_SAFE_INTEGER,
          'Opening balance',
          true,
          true
        ) === Number.MIN_SAFE_INTEGER,
        'Safe integer boundary was rejected.'
      );
    }
  );

  // ================================================
  // BOOLEAN CONVERSION TESTS
  // ================================================

  await runTest(
    '28 - Boolean to SQLite integer conversion',
    () => {
      assertCondition(
        toSQLiteBoolean(true) === 1 &&
        toSQLiteBoolean(false) === 0,
        'Boolean conversion failed.'
      );
    }
  );

  await runTest(
    '29 - SQLite integer to boolean conversion',
    () => {
      assertCondition(
        fromSQLiteBoolean(1) === true &&
        fromSQLiteBoolean(0) === false,
        'SQLite boolean conversion failed.'
      );
    }
  );

  await runTest(
    '30 - Reject invalid stored boolean',
    () => {
      expectRepositoryError(
        () => fromSQLiteBoolean(2),
        'QUERY_FAILED'
      );
    }
  );

  // ================================================
  // PAGINATION TESTS
  // ================================================

  await runTest(
    '31 - Default pagination configuration',
    () => {
      const pagination = normalizePagination();

      assertCondition(
        pagination.limit === 50 &&
        pagination.offset === 0,
        'Default pagination is incorrect.'
      );
    }
  );

  await runTest(
    '32 - Custom pagination configuration',
    () => {
      const pagination = normalizePagination({
        limit: 25,
        offset: 50,
      });

      assertCondition(
        pagination.limit === 25 &&
        pagination.offset === 50,
        'Custom pagination is incorrect.'
      );
    }
  );

  await runTest(
    '33 - Reject invalid page sizes',
    () => {
      for (const limit of [0, -1, 201, 1.5]) {
        expectRepositoryError(
          () => normalizePagination({ limit }),
          'VALIDATION_FAILED'
        );
      }
    }
  );

  await runTest(
    '34 - Reject invalid page offsets',
    () => {
      for (const offset of [-1, 1.5, Infinity]) {
        expectRepositoryError(
          () => normalizePagination({ offset }),
          'VALIDATION_FAILED'
        );
      }
    }
  );

  await runTest(
    '35 - Pagination detects additional records',
    () => {
      const result = createPaginatedResult(
        [1, 2],
        5,
        { limit: 2, offset: 0 }
      );

      assertCondition(
        result.hasMore &&
        result.total === 5 &&
        result.items.length === 2,
        'Additional records were not detected.'
      );
    }
  );

  await runTest(
    '36 - Pagination detects final page',
    () => {
      const result = createPaginatedResult(
        [5],
        5,
        { limit: 2, offset: 4 }
      );

      assertCondition(
        !result.hasMore,
        'Final page was incorrectly classified.'
      );
    }
  );

  await runTest(
    '37 - Empty pagination result',
    () => {
      const result = createPaginatedResult(
        [],
        0,
        { limit: 50, offset: 0 }
      );

      assertCondition(
        !result.hasMore &&
        result.items.length === 0 &&
        result.total === 0,
        'Empty pagination result is incorrect.'
      );
    }
  );

  await runTest(
    '38 - Reject invalid pagination results',
    () => {
      expectRepositoryError(
        () => createPaginatedResult(
          [],
          -1,
          { limit: 50, offset: 0 }
        ),
        'QUERY_FAILED'
      );

      expectRepositoryError(
        () => createPaginatedResult(
          [1, 2, 3],
          3,
          { limit: 2, offset: 0 }
        ),
        'QUERY_FAILED'
      );
    }
  );

  // ================================================
  // RECORD EXISTENCE TESTS
  // ================================================

  await runTest(
    '39 - Existing record returned correctly',
    () => {
      const account = {
        id: 'test-account',
        name: 'Cash',
      };

      assertCondition(
        requireRecord(account, 'Account') === account,
        'Existing record was incorrectly handled.'
      );
    }
  );

  await runTest(
    '40 - Missing record rejected correctly',
    () => {
      expectRepositoryError(
        () => requireRecord(null, 'Account'),
        'RECORD_NOT_FOUND'
      );

      expectRepositoryError(
        () => requireRecord(undefined, 'Account'),
        'RECORD_NOT_FOUND'
      );
    }
  );

  // ================================================
  // FINAL TEST REPORT
  // ================================================

  const passed = results.filter(
    (result) => result.passed
  ).length;

  const failed = results.filter(
    (result) => !result.passed
  ).length;

  const report: BaseRepositoryTestReport = {
    total: results.length,
    passed,
    failed,
    results,
  };

  console.log(
    '===== BASE REPOSITORY TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);

  console.log('Passed:', report.passed);

  console.log('Failed:', report.failed);

  console.log(
    'Overall base repository test:',
    report.total === 40 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '========================================'
  );

  return report;
}
