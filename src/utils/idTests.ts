// Budget Tracker - Entity Identifier Tests

import {
  generateEntityId,
  isValidUUID,
} from './id';

// ==================================================
// TEST RESULT TYPES
// ==================================================

interface IdTestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface IdTestReport {
  total: number;
  passed: number;
  failed: number;
  results: IdTestResult[];
}

// ==================================================
// ASSERTION HELPER
// ==================================================

function assertCondition(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

// ==================================================
// UUID TEST EXECUTION
// ==================================================

export function runIdTests(): IdTestReport {
  if (!__DEV__) {
    throw new Error(
      'Identifier tests are available only in development mode.'
    );
  }

  const results: IdTestResult[] = [];

  function runTest(
    name: string,
    operation: () => void
  ): void {
    try {
      operation();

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
    '===== ENTITY IDENTIFIER TESTS ====='
  );

  const validUUID =
    '550e8400-e29b-41d4-a716-446655440000';

  // ================================================
  // UUID VALIDATION TESTS
  // ================================================

  runTest(
    '01 - Accept valid UUID version 4',
    () => {
      assertCondition(
        isValidUUID(validUUID),
        'Valid UUID was rejected.'
      );
    }
  );

  runTest(
    '02 - Accept uppercase UUID',
    () => {
      assertCondition(
        isValidUUID(validUUID.toUpperCase()),
        'Uppercase UUID was rejected.'
      );
    }
  );

  runTest(
    '03 - Reject empty identifiers',
    () => {
      assertCondition(
        !isValidUUID('') &&
        !isValidUUID('   '),
        'Empty identifier was accepted.'
      );
    }
  );

  runTest(
    '04 - Reject non-string identifiers',
    () => {
      const invalidValues = [
        null,
        undefined,
        12345,
        true,
        {},
        [],
      ];

      for (const value of invalidValues) {
        assertCondition(
          !isValidUUID(value),
          'Non-string identifier was accepted.'
        );
      }
    }
  );

  runTest(
    '05 - Reject incorrect UUID length',
    () => {
      assertCondition(
        !isValidUUID(validUUID.slice(0, -1)) &&
        !isValidUUID(validUUID + '0'),
        'Incorrect UUID length was accepted.'
      );
    }
  );

  runTest(
    '06 - Reject missing or misplaced hyphens',
    () => {
      assertCondition(
        !isValidUUID(validUUID.replace(/-/g, '')) &&
        !isValidUUID(
          '550e840-0e29b-41d4-a716-446655440000'
        ),
        'Invalid hyphen placement was accepted.'
      );
    }
  );

  runTest(
    '07 - Reject non-hexadecimal characters',
    () => {
      assertCondition(
        !isValidUUID(
          'z50e8400-e29b-41d4-a716-446655440000'
        ),
        'Invalid hexadecimal character was accepted.'
      );
    }
  );

  runTest(
    '08 - Reject unsupported UUID versions',
    () => {
      for (const version of ['1', '3', '5', '7']) {
        const id =
          `550e8400-e29b-${version}1d4-a716-446655440000`;

        assertCondition(
          !isValidUUID(id),
          `UUID version ${version} was accepted.`
        );
      }
    }
  );

  runTest(
    '09 - Accept valid UUID variant characters',
    () => {
      for (const variant of ['8', '9', 'a', 'b']) {
        const id =
          `550e8400-e29b-41d4-${variant}716-446655440000`;

        assertCondition(
          isValidUUID(id),
          `Valid UUID variant ${variant} was rejected.`
        );
      }
    }
  );

  runTest(
    '10 - Reject invalid UUID variant characters',
    () => {
      for (const variant of ['0', '7', 'c', 'f']) {
        const id =
          `550e8400-e29b-41d4-${variant}716-446655440000`;

        assertCondition(
          !isValidUUID(id),
          `Invalid UUID variant ${variant} was accepted.`
        );
      }
    }
  );

  runTest(
    '11 - Reject surrounding whitespace',
    () => {
      assertCondition(
        !isValidUUID(` ${validUUID}`) &&
        !isValidUUID(`${validUUID} `) &&
        !isValidUUID(`${validUUID}\n`),
        'UUID containing whitespace was accepted.'
      );
    }
  );

  runTest(
    '12 - Distinguish default IDs from UUIDs',
    () => {
      assertCondition(
        !isValidUUID('default-account-cash') &&
        !isValidUUID('default-account-bank') &&
        !isValidUUID('default-expense-food'),
        'Default identifier was incorrectly classified.'
      );
    }
  );

  // ================================================
  // UUID GENERATION TESTS
  // ================================================

  runTest(
    '13 - Generate valid UUID',
    () => {
      const id = generateEntityId();

      assertCondition(
        isValidUUID(id),
        'Generated identifier is invalid.'
      );
    }
  );

  runTest(
    '14 - Generate lowercase UUID',
    () => {
      const id = generateEntityId();

      assertCondition(
        id === id.toLowerCase(),
        'Generated UUID is not lowercase.'
      );
    }
  );

  runTest(
    '15 - Generated UUID has correct length',
    () => {
      const id = generateEntityId();

      assertCondition(
        id.length === 36,
        'Generated UUID has incorrect length.'
      );
    }
  );

  runTest(
    '16 - Generated UUID has correct version',
    () => {
      const id = generateEntityId();

      assertCondition(
        id[14] === '4',
        'Generated UUID is not version 4.'
      );
    }
  );

  runTest(
    '17 - Generated UUID has correct variant',
    () => {
      const id = generateEntityId();

      assertCondition(
        /^[89ab]$/.test(id[19]),
        'Generated UUID has incorrect variant.'
      );
    }
  );

  runTest(
    '18 - Consecutive identifiers are different',
    () => {
      const first = generateEntityId();

      const second = generateEntityId();

      assertCondition(
        first !== second,
        'Consecutive identifiers are identical.'
      );
    }
  );

  runTest(
    '19 - Generate 1000 valid unique identifiers',
    () => {
      const identifiers = new Set<string>();

      for (let index = 0; index < 1000; index += 1) {
        const id = generateEntityId();

        assertCondition(
          isValidUUID(id),
          `Invalid UUID generated at index ${index}.`
        );

        assertCondition(
          id === id.toLowerCase(),
          `Non-lowercase UUID at index ${index}.`
        );

        assertCondition(
          !identifiers.has(id),
          `Duplicate UUID detected at index ${index}.`
        );

        identifiers.add(id);
      }

      assertCondition(
        identifiers.size === 1000,
        'Incorrect number of unique identifiers.'
      );

      console.log(
        '[ID Tests] Generated 1000 valid unique UUIDs.'
      );
    }
  );

  runTest(
    '20 - Reject nil UUID',
    () => {
      assertCondition(
        !isValidUUID(
          '00000000-0000-0000-0000-000000000000'
        ),
        'Nil UUID was accepted as version 4.'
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

  const report: IdTestReport = {
    total: results.length,
    passed,
    failed,
    results,
  };

  console.log(
    '===== ENTITY IDENTIFIER TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);

  console.log('Passed:', report.passed);

  console.log('Failed:', report.failed);

  console.log(
    'Overall identifier test:',
    report.total === 20 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '=========================================='
  );

  return report;
}
