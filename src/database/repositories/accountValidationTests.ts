// Budget Tracker - Account Validation Tests

import type { CreateAccountInput } from '@/types/finance';

import { RepositoryError } from './baseRepository';

import {
  validateAccountName,
  validateAccountType,
  validateOpeningBalance,
  validateAccountCurrency,
  validateAccountIcon,
  validateAccountColor,
  validateAccountArchivedStatus,
  validateCreateAccountInput,
  validateUpdateAccountInput,
} from './accountValidation';

// ==================================================
// TEST RESULT TYPES
// ==================================================

interface AccountValidationTestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface AccountValidationTestReport {
  total: number;
  passed: number;
  failed: number;
  results: AccountValidationTestResult[];
}

// ==================================================
// TEST HELPERS
// ==================================================

function assertCondition(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function expectValidationError(
  operation: () => unknown
): void {
  try {
    operation();
  } catch (error) {
    assertCondition(
      error instanceof RepositoryError,
      'Expected a RepositoryError.'
    );

    assertCondition(
      error.code === 'VALIDATION_FAILED',
      `Unexpected error code: ${error.code}.`
    );

    return;
  }

  throw new Error(
    'Invalid input was accepted.'
  );
}

function createValidInput(): CreateAccountInput {
  return {
    name: 'Savings Account',
    type: 'bank',
    opening_balance_minor: 500000,
    currency: 'INR',
    icon: 'wallet-outline',
    color: '#2563EB',
    is_archived: false,
  };
}

// ==================================================
// TEST EXECUTION
// ==================================================

export function runAccountValidationTests():
  AccountValidationTestReport {
  if (!__DEV__) {
    throw new Error(
      'Account validation tests are development-only.'
    );
  }

  const results: AccountValidationTestResult[] = [];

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
    '===== ACCOUNT VALIDATION TESTS ====='
  );

  // ================================================
  // ACCOUNT NAME TESTS
  // ================================================

  runTest('01 - Accept valid account name', () => {
    assertCondition(
      validateAccountName('Savings') === 'Savings',
      'Valid account name was rejected.'
    );
  });

  runTest('02 - Trim account name whitespace', () => {
    assertCondition(
      validateAccountName('  Savings  ') === 'Savings',
      'Account name was not trimmed.'
    );
  });

  runTest('03 - Reject empty account names', () => {
    for (const value of ['', '   ', '\n\t']) {
      expectValidationError(
        () => validateAccountName(value)
      );
    }
  });

  runTest('04 - Reject non-string account names', () => {
    for (const value of [null, undefined, 123, true, {}]) {
      expectValidationError(
        () => validateAccountName(value)
      );
    }
  });

  runTest('05 - Accept maximum account name length', () => {
    const name = 'A'.repeat(100);

    assertCondition(
      validateAccountName(name) === name,
      'Maximum-length account name was rejected.'
    );
  });

  runTest('06 - Reject excessive account name length', () => {
    expectValidationError(
      () => validateAccountName('A'.repeat(101))
    );
  });

  // ================================================
  // ACCOUNT TYPE TESTS
  // ================================================

  runTest('07 - Accept all supported account types', () => {
    const types = [
      'cash',
      'bank',
      'wallet',
      'credit_card',
      'other',
    ];

    for (const type of types) {
      assertCondition(
        validateAccountType(type) === type,
        `Supported type rejected: ${type}.`
      );
    }
  });

  runTest('08 - Reject unsupported account types', () => {
    for (const value of ['bitcoin', 'savings', 'BANK', '']) {
      expectValidationError(
        () => validateAccountType(value)
      );
    }
  });

  runTest('09 - Reject non-string account types', () => {
    for (const value of [null, undefined, 1, true, {}]) {
      expectValidationError(
        () => validateAccountType(value)
      );
    }
  });

  // ================================================
  // OPENING BALANCE TESTS
  // ================================================

  runTest('10 - Accept positive opening balance', () => {
    assertCondition(
      validateOpeningBalance(500000) === 500000,
      'Positive balance was rejected.'
    );
  });

  runTest('11 - Accept zero opening balance', () => {
    assertCondition(
      validateOpeningBalance(0) === 0,
      'Zero balance was rejected.'
    );
  });

  runTest('12 - Accept negative opening balance', () => {
    assertCondition(
      validateOpeningBalance(-50000) === -50000,
      'Negative balance was rejected.'
    );
  });

  runTest('13 - Reject fractional paise', () => {
    for (const value of [100.5, -100.5, 0.01]) {
      expectValidationError(
        () => validateOpeningBalance(value)
      );
    }
  });

  runTest('14 - Reject unsafe integer balances', () => {
    for (const value of [
      Number.MAX_SAFE_INTEGER + 1,
      Number.MIN_SAFE_INTEGER - 1,
    ]) {
      expectValidationError(
        () => validateOpeningBalance(value)
      );
    }
  });

  runTest('15 - Reject non-finite balances', () => {
    for (const value of [
      NaN,
      Infinity,
      -Infinity,
    ]) {
      expectValidationError(
        () => validateOpeningBalance(value)
      );
    }
  });

  runTest('16 - Reject non-number balances', () => {
    for (const value of [
      '50000',
      null,
      undefined,
      true,
      {},
    ]) {
      expectValidationError(
        () => validateOpeningBalance(value)
      );
    }
  });

  runTest('17 - Accept safe integer boundaries', () => {
    assertCondition(
      validateOpeningBalance(
        Number.MAX_SAFE_INTEGER
      ) === Number.MAX_SAFE_INTEGER,
      'Maximum safe balance was rejected.'
    );

    assertCondition(
      validateOpeningBalance(
        Number.MIN_SAFE_INTEGER
      ) === Number.MIN_SAFE_INTEGER,
      'Minimum safe balance was rejected.'
    );
  });

  // ================================================
  // CURRENCY TESTS
  // ================================================

  runTest('18 - Accept INR currency', () => {
    assertCondition(
      validateAccountCurrency('INR') === 'INR',
      'INR currency was rejected.'
    );
  });

  runTest('19 - Reject unsupported currencies', () => {
    for (const value of [
      'USD',
      'EUR',
      'GBP',
      'inr',
      '',
      null,
      undefined,
    ]) {
      expectValidationError(
        () => validateAccountCurrency(value)
      );
    }
  });

  // ================================================
  // ACCOUNT ICON TESTS
  // ================================================

  runTest('20 - Accept supported account icons', () => {
    for (const icon of [
      'wallet-outline',
      'cash-outline',
      'business-outline',
      'card-outline',
    ]) {
      assertCondition(
        validateAccountIcon(icon) === icon,
        `Valid icon rejected: ${icon}.`
      );
    }
  });

  runTest('21 - Trim account icon whitespace', () => {
    assertCondition(
      validateAccountIcon('  wallet-outline  ') ===
        'wallet-outline',
      'Account icon was not trimmed.'
    );
  });

  runTest('22 - Reject unsupported account icons', () => {
    for (const value of [
      'invalid-icon-123',
      'toString',
      'constructor',
      '__proto__',
    ]) {
      expectValidationError(
        () => validateAccountIcon(value)
      );
    }
  });

  runTest('23 - Reject empty or invalid icon inputs', () => {
    for (const value of ['', ' ', null, undefined, 123]) {
      expectValidationError(
        () => validateAccountIcon(value)
      );
    }
  });

  // ================================================
  // ACCOUNT COLOR TESTS
  // ================================================

  runTest('24 - Accept valid hexadecimal colors', () => {
    for (const color of [
      '#000000',
      '#FFFFFF',
      '#2563EB',
    ]) {
      assertCondition(
        validateAccountColor(color) === color,
        `Valid color rejected: ${color}.`
      );
    }
  });

  runTest('25 - Normalize lowercase colors', () => {
    assertCondition(
      validateAccountColor('#16a34a') === '#16A34A',
      'Color normalization failed.'
    );
  });

  runTest('26 - Trim color whitespace', () => {
    assertCondition(
      validateAccountColor('  #2563eb  ') === '#2563EB',
      'Color whitespace normalization failed.'
    );
  });

  runTest('27 - Reject invalid hexadecimal colors', () => {
    for (const value of [
      '#FFF',
      '#12345678',
      '#GGGGGG',
      '2563EB',
      'green',
      'rgb(0,0,0)',
      '',
      null,
      123456,
    ]) {
      expectValidationError(
        () => validateAccountColor(value)
      );
    }
  });

  // ================================================
  // ARCHIVED STATUS TESTS
  // ================================================

  runTest('28 - Accept boolean archived status', () => {
    assertCondition(
      validateAccountArchivedStatus(true) === true &&
      validateAccountArchivedStatus(false) === false,
      'Valid archived status was rejected.'
    );
  });

  runTest('29 - Reject non-boolean archived status', () => {
    for (const value of [
      0,
      1,
      'true',
      'false',
      null,
      undefined,
    ]) {
      expectValidationError(
        () => validateAccountArchivedStatus(value)
      );
    }
  });

  // ================================================
  // ACCOUNT CREATION TESTS
  // ================================================

  runTest('30 - Accept complete account input', () => {
    const input = createValidInput();

    const result = validateCreateAccountInput(input);

    assertCondition(
      JSON.stringify(result) === JSON.stringify(input),
      'Valid account input was changed unexpectedly.'
    );
  });

  runTest('31 - Normalize account creation input', () => {
    const result = validateCreateAccountInput({
      ...createValidInput(),
      name: '  Savings Account  ',
      icon: '  wallet-outline  ',
      color: '#2563eb',
    });

    assertCondition(
      result.name === 'Savings Account' &&
      result.icon === 'wallet-outline' &&
      result.color === '#2563EB',
      'Account creation normalization failed.'
    );
  });

  runTest('32 - Reject missing creation fields', () => {
    const input = createValidInput();

    for (const field of Object.keys(input)) {
      const incomplete: Record<string, unknown> = {
        ...input,
      };

      delete incomplete[field];

      expectValidationError(
        () => validateCreateAccountInput(incomplete)
      );
    }
  });

  runTest('33 - Reject unsupported creation fields', () => {
    for (const field of [
      'id',
      'created_at',
      'updated_at',
      'balance_minor',
      'unknown_field',
    ]) {
      expectValidationError(
        () => validateCreateAccountInput({
          ...createValidInput(),
          [field]: 'unsupported',
        })
      );
    }
  });

  runTest('34 - Reject invalid creation objects', () => {
    for (const value of [
      null,
      undefined,
      [],
      'account',
      123,
      new Date(),
    ]) {
      expectValidationError(
        () => validateCreateAccountInput(value)
      );
    }
  });

  runTest('35 - Reject invalid fields during creation', () => {
    const invalidFields = [
      { name: '' },
      { type: 'unsupported' },
      { opening_balance_minor: 1.5 },
      { currency: 'USD' },
      { icon: 'invalid-icon' },
      { color: 'blue' },
      { is_archived: 1 },
    ];

    for (const fields of invalidFields) {
      expectValidationError(
        () => validateCreateAccountInput({
          ...createValidInput(),
          ...fields,
        })
      );
    }
  });

  // ================================================
  // ACCOUNT UPDATE TESTS
  // ================================================

  runTest('36 - Accept single-field account update', () => {
    const result = validateUpdateAccountInput({
      name: '  Emergency Fund  ',
    });

    assertCondition(
      result.name === 'Emergency Fund' &&
      Object.keys(result).length === 1,
      'Single-field update validation failed.'
    );
  });

  runTest('37 - Accept multiple account updates', () => {
    const result = validateUpdateAccountInput({
      name: 'Emergency Fund',
      type: 'wallet',
      opening_balance_minor: 0,
      icon: 'wallet-outline',
      color: '#16a34a',
      is_archived: false,
    });

    assertCondition(
      result.name === 'Emergency Fund' &&
      result.type === 'wallet' &&
      result.opening_balance_minor === 0 &&
      result.icon === 'wallet-outline' &&
      result.color === '#16A34A' &&
      result.is_archived === false &&
      Object.keys(result).length === 6,
      'Multiple-field update validation failed.'
    );
  });

  runTest('38 - Reject empty or invalid update objects', () => {
    for (const value of [
      {},
      null,
      undefined,
      [],
      'update',
      new Date(),
    ]) {
      expectValidationError(
        () => validateUpdateAccountInput(value)
      );
    }
  });

  runTest('39 - Reject immutable account field updates', () => {
    for (const field of [
      'id',
      'currency',
      'created_at',
      'updated_at',
      'balance_minor',
      'unknown_field',
    ]) {
      expectValidationError(
        () => validateUpdateAccountInput({
          [field]: 'unsupported',
        })
      );
    }
  });

  runTest('40 - Reject invalid account update values', () => {
    const invalidUpdates = [
      { name: '' },
      { name: undefined },
      { type: 'invalid' },
      { opening_balance_minor: 1.5 },
      { opening_balance_minor: null },
      { icon: 'invalid-icon' },
      { color: '#XYZXYZ' },
      { is_archived: 'false' },
    ];

    for (const input of invalidUpdates) {
      expectValidationError(
        () => validateUpdateAccountInput(input)
      );
    }
  });

  // ================================================
  // FINAL TEST REPORT
  // ================================================

  const passed = results.filter(
    (result) => result.passed
  ).length;

  const failed = results.filter(
    (result) => !result.passed
  ).length;

  const report: AccountValidationTestReport = {
    total: results.length,
    passed,
    failed,
    results,
  };

  console.log(
    '===== ACCOUNT VALIDATION TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);

  console.log('Passed:', report.passed);

  console.log('Failed:', report.failed);

  console.log(
    'Overall account validation test:',
    report.total === 40 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '==========================================='
  );

  return report;
}
