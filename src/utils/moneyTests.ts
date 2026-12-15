// Budget Tracker - Safe Financial Arithmetic Tests

import {
  MAX_SAFE_MONEY_MINOR,
  MIN_SAFE_MONEY_MINOR,
  MoneyArithmeticError,
  isSafeMoneyMinor,
  assertSafeMoneyMinor,
  moneyMinorToBigInt,
  bigIntToMoneyMinor,
  addMoneyMinor,
  subtractMoneyMinor,
  sumMoneyMinor,
  calculateAccountBalanceMinor,
} from './money';

import type {
  AccountBalanceComponents,
} from './money';

// ==================================================
// TEST RESULT TYPES
// ==================================================

interface MoneyTestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface MoneyTestReport {
  total: number;
  passed: number;
  failed: number;
  results: MoneyTestResult[];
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

function expectMoneyError(
  operation: () => unknown
): void {
  try {
    operation();
  } catch (error) {
    assertCondition(
      error instanceof MoneyArithmeticError,
      'Expected a MoneyArithmeticError.'
    );

    return;
  }

  throw new Error(
    'Invalid financial operation was accepted.'
  );
}

function createBalanceComponents():
  AccountBalanceComponents {
  return {
    opening_balance_minor: 1000000,
    income_minor: 2500000,
    expenses_minor: 800000,
    incoming_transfers_minor: 300000,
    outgoing_transfers_minor: 500000,
  };
}

// ==================================================
// TEST EXECUTION
// ==================================================

export function runMoneyTests(): MoneyTestReport {
  if (!__DEV__) {
    throw new Error(
      'Financial arithmetic tests are development-only.'
    );
  }

  const results: MoneyTestResult[] = [];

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
      const message =
        error instanceof Error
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
    '===== SAFE FINANCIAL ARITHMETIC TESTS ====='
  );

  // ================================================
  // MONETARY VALUE VALIDATION
  // ================================================

  runTest('01 - Accept positive integer amounts', () => {
    assertCondition(
      isSafeMoneyMinor(10000),
      'Positive amount was rejected.'
    );
  });

  runTest('02 - Accept zero monetary amount', () => {
    assertCondition(
      isSafeMoneyMinor(0),
      'Zero amount was rejected.'
    );
  });

  runTest('03 - Accept negative integer amounts', () => {
    assertCondition(
      isSafeMoneyMinor(-10000),
      'Negative amount was rejected.'
    );
  });

  runTest('04 - Accept safe integer boundaries', () => {
    assertCondition(
      isSafeMoneyMinor(MAX_SAFE_MONEY_MINOR) &&
      isSafeMoneyMinor(MIN_SAFE_MONEY_MINOR),
      'Safe integer boundary was rejected.'
    );
  });

  runTest('05 - Reject fractional paise', () => {
    for (const value of [0.1, 1.5, -1.5]) {
      assertCondition(
        !isSafeMoneyMinor(value),
        'Fractional amount was accepted.'
      );
    }
  });

  runTest('06 - Reject unsafe integer amounts', () => {
    for (const value of [
      MAX_SAFE_MONEY_MINOR + 1,
      MIN_SAFE_MONEY_MINOR - 1,
    ]) {
      assertCondition(
        !isSafeMoneyMinor(value),
        'Unsafe integer was accepted.'
      );
    }
  });

  runTest('07 - Reject invalid monetary value types', () => {
    for (const value of [
      NaN,
      Infinity,
      -Infinity,
      '100',
      null,
      undefined,
      true,
      false,
      {},
      [],
      BigInt(100),
    ]) {
      assertCondition(
        !isSafeMoneyMinor(value),
        'Invalid monetary value was accepted.'
      );
    }
  });

  runTest('08 - Assert safe financial amounts', () => {
    assertCondition(
      assertSafeMoneyMinor(50000) === 50000,
      'Valid financial amount was changed.'
    );

    expectMoneyError(
      () => assertSafeMoneyMinor(1.5)
    );

    expectMoneyError(
      () => assertSafeMoneyMinor('50000')
    );
  });

  // ================================================
  // EXACT INTEGER CONVERSION
  // ================================================

  runTest('09 - Convert positive amount to BigInt', () => {
    assertCondition(
      moneyMinorToBigInt(50000) === BigInt(50000),
      'Positive BigInt conversion failed.'
    );
  });

  runTest('10 - Convert negative amount to BigInt', () => {
    assertCondition(
      moneyMinorToBigInt(-50000) === BigInt(-50000),
      'Negative BigInt conversion failed.'
    );
  });

  runTest('11 - Convert zero amount to BigInt', () => {
    assertCondition(
      moneyMinorToBigInt(0) === BigInt(0),
      'Zero BigInt conversion failed.'
    );
  });

  runTest('12 - Preserve safe integer boundaries', () => {
    for (const value of [
      MAX_SAFE_MONEY_MINOR,
      MIN_SAFE_MONEY_MINOR,
    ]) {
      assertCondition(
        bigIntToMoneyMinor(
          moneyMinorToBigInt(value)
        ) === value,
        'Safe boundary conversion failed.'
      );
    }
  });

  runTest('13 - Reject invalid BigInt conversion input', () => {
    for (const value of [
      1.5,
      NaN,
      Infinity,
      '100',
      MAX_SAFE_MONEY_MINOR + 1,
    ]) {
      expectMoneyError(
        () => moneyMinorToBigInt(value)
      );
    }
  });

  runTest('14 - Convert BigInt to safe monetary amount', () => {
    for (const value of [50000, 0, -50000]) {
      assertCondition(
        bigIntToMoneyMinor(BigInt(value)) === value,
        'BigInt to monetary conversion failed.'
      );
    }
  });

  runTest('15 - Reject BigInt overflow and underflow', () => {
    expectMoneyError(
      () => bigIntToMoneyMinor(
        BigInt(MAX_SAFE_MONEY_MINOR) + BigInt(1)
      )
    );

    expectMoneyError(
      () => bigIntToMoneyMinor(
        BigInt(MIN_SAFE_MONEY_MINOR) - BigInt(1)
      )
    );
  });

  runTest('16 - Reject non-BigInt conversion values', () => {
    for (const value of [100, '100', null, undefined]) {
      expectMoneyError(
        () => bigIntToMoneyMinor(
          value as unknown as bigint
        )
      );
    }
  });

  // ================================================
  // SAFE FINANCIAL ADDITION
  // ================================================

  runTest('17 - Add positive financial amounts', () => {
    assertCondition(
      addMoneyMinor(10000, 25000) === 35000,
      'Positive addition failed.'
    );
  });

  runTest('18 - Add signed financial amounts', () => {
    assertCondition(
      addMoneyMinor(-10000, 25000) === 15000 &&
      addMoneyMinor(-10000, -25000) === -35000,
      'Signed addition failed.'
    );
  });

  runTest('19 - Add zero without changing amount', () => {
    assertCondition(
      addMoneyMinor(50000, 0) === 50000 &&
      addMoneyMinor(0, -50000) === -50000,
      'Zero addition failed.'
    );
  });

  runTest('20 - Reject addition overflow and underflow', () => {
    expectMoneyError(
      () => addMoneyMinor(MAX_SAFE_MONEY_MINOR, 1)
    );

    expectMoneyError(
      () => addMoneyMinor(MIN_SAFE_MONEY_MINOR, -1)
    );
  });

  runTest('21 - Reject invalid addition operands', () => {
    expectMoneyError(
      () => addMoneyMinor(1.5, 100)
    );

    expectMoneyError(
      () => addMoneyMinor(100, NaN)
    );
  });

  // ================================================
  // SAFE FINANCIAL SUBTRACTION
  // ================================================

  runTest('22 - Subtract positive financial amounts', () => {
    assertCondition(
      subtractMoneyMinor(50000, 20000) === 30000,
      'Positive subtraction failed.'
    );
  });

  runTest('23 - Support negative subtraction results', () => {
    assertCondition(
      subtractMoneyMinor(10000, 25000) === -15000,
      'Negative subtraction result failed.'
    );
  });

  runTest('24 - Subtract signed amounts and zero', () => {
    assertCondition(
      subtractMoneyMinor(10000, -5000) === 15000 &&
      subtractMoneyMinor(-5000, -10000) === 5000 &&
      subtractMoneyMinor(10000, 0) === 10000,
      'Signed subtraction failed.'
    );
  });

  runTest('25 - Reject subtraction overflow and underflow', () => {
    expectMoneyError(
      () => subtractMoneyMinor(
        MAX_SAFE_MONEY_MINOR,
        -1
      )
    );

    expectMoneyError(
      () => subtractMoneyMinor(
        MIN_SAFE_MONEY_MINOR,
        1
      )
    );
  });

  runTest('26 - Reject invalid subtraction operands', () => {
    expectMoneyError(
      () => subtractMoneyMinor(1.5, 100)
    );

    expectMoneyError(
      () => subtractMoneyMinor(100, Infinity)
    );
  });

  // ================================================
  // SAFE FINANCIAL SUMMATION
  // ================================================

  runTest('27 - Sum multiple positive amounts', () => {
    assertCondition(
      sumMoneyMinor([10000, 20000, 30000]) === 60000,
      'Financial summation failed.'
    );
  });

  runTest('28 - Sum signed financial amounts', () => {
    assertCondition(
      sumMoneyMinor([10000, -20000, 5000]) === -5000,
      'Signed summation failed.'
    );
  });

  runTest('29 - Sum empty and zero amount collections', () => {
    assertCondition(
      sumMoneyMinor([]) === 0 &&
      sumMoneyMinor([0, 0, 0]) === 0,
      'Empty or zero summation failed.'
    );
  });

  runTest('30 - Preserve exact intermediate overflow cancellation', () => {
    assertCondition(
      sumMoneyMinor([
        MAX_SAFE_MONEY_MINOR,
        100,
        -100,
      ]) === MAX_SAFE_MONEY_MINOR,
      'Intermediate overflow cancellation failed.'
    );

    assertCondition(
      sumMoneyMinor([
        MIN_SAFE_MONEY_MINOR,
        -100,
        100,
      ]) === MIN_SAFE_MONEY_MINOR,
      'Intermediate underflow cancellation failed.'
    );
  });

  runTest('31 - Reject unsafe final summation results', () => {
    expectMoneyError(
      () => sumMoneyMinor([
        MAX_SAFE_MONEY_MINOR,
        1,
      ])
    );

    expectMoneyError(
      () => sumMoneyMinor([
        MIN_SAFE_MONEY_MINOR,
        -1,
      ])
    );
  });

  runTest('32 - Reject invalid financial collections', () => {
    for (const value of [
      null,
      undefined,
      {},
      '100',
      [100, 1.5],
      [100, NaN],
      [100, '200'],
    ]) {
      expectMoneyError(
        () => sumMoneyMinor(
          value as unknown as number[]
        )
      );
    }
  });

  // ================================================
  // ACCOUNT BALANCE CALCULATIONS
  // ================================================

  runTest('33 - Calculate complete account balance', () => {
    assertCondition(
      calculateAccountBalanceMinor(
        createBalanceComponents()
      ) === 2500000,
      'Complete account balance calculation failed.'
    );
  });

  runTest('34 - Calculate zero account balance', () => {
    assertCondition(
      calculateAccountBalanceMinor({
        opening_balance_minor: 0,
        income_minor: 0,
        expenses_minor: 0,
        incoming_transfers_minor: 0,
        outgoing_transfers_minor: 0,
      }) === 0,
      'Zero account balance calculation failed.'
    );
  });

  runTest('35 - Calculate negative account balance', () => {
    assertCondition(
      calculateAccountBalanceMinor({
        opening_balance_minor: 10000,
        income_minor: 5000,
        expenses_minor: 30000,
        incoming_transfers_minor: 0,
        outgoing_transfers_minor: 0,
      }) === -15000,
      'Negative account balance calculation failed.'
    );
  });

  runTest('36 - Support negative opening balances', () => {
    assertCondition(
      calculateAccountBalanceMinor({
        opening_balance_minor: -50000,
        income_minor: 100000,
        expenses_minor: 20000,
        incoming_transfers_minor: 10000,
        outgoing_transfers_minor: 5000,
      }) === 35000,
      'Negative opening balance calculation failed.'
    );
  });

  runTest('37 - Calculate transfer effects correctly', () => {
    const sourceBalance =
      calculateAccountBalanceMinor({
        opening_balance_minor: 100000,
        income_minor: 0,
        expenses_minor: 0,
        incoming_transfers_minor: 0,
        outgoing_transfers_minor: 25000,
      });

    const destinationBalance =
      calculateAccountBalanceMinor({
        opening_balance_minor: 50000,
        income_minor: 0,
        expenses_minor: 0,
        incoming_transfers_minor: 25000,
        outgoing_transfers_minor: 0,
      });

    assertCondition(
      sourceBalance === 75000 &&
      destinationBalance === 75000 &&
      sumMoneyMinor([
        sourceBalance,
        destinationBalance,
      ]) === 150000,
      'Internal transfer changed combined balance.'
    );
  });

  runTest('38 - Preserve exact intermediate balance arithmetic', () => {
    assertCondition(
      calculateAccountBalanceMinor({
        opening_balance_minor: MAX_SAFE_MONEY_MINOR,
        income_minor: 100,
        expenses_minor: 100,
        incoming_transfers_minor: 50,
        outgoing_transfers_minor: 50,
      }) === MAX_SAFE_MONEY_MINOR,
      'Exact intermediate balance calculation failed.'
    );
  });

  runTest('39 - Reject account balance overflow and underflow', () => {
    expectMoneyError(
      () => calculateAccountBalanceMinor({
        opening_balance_minor: MAX_SAFE_MONEY_MINOR,
        income_minor: 1,
        expenses_minor: 0,
        incoming_transfers_minor: 0,
        outgoing_transfers_minor: 0,
      })
    );

    expectMoneyError(
      () => calculateAccountBalanceMinor({
        opening_balance_minor: MIN_SAFE_MONEY_MINOR,
        income_minor: 0,
        expenses_minor: 1,
        incoming_transfers_minor: 0,
        outgoing_transfers_minor: 0,
      })
    );
  });

  runTest('40 - Reject invalid account balance components', () => {
    const nonNegativeFields = [
      'income_minor',
      'expenses_minor',
      'incoming_transfers_minor',
      'outgoing_transfers_minor',
    ] as const;

    for (const field of nonNegativeFields) {
      for (const value of [
        -1,
        1.5,
        NaN,
        Infinity,
        MAX_SAFE_MONEY_MINOR + 1,
      ]) {
        expectMoneyError(
          () => calculateAccountBalanceMinor({
            ...createBalanceComponents(),
            [field]: value,
          })
        );
      }
    }

    for (const value of [
      null,
      undefined,
      {},
      [],
      'balance',
      {
        ...createBalanceComponents(),
        opening_balance_minor: 1.5,
      },
    ]) {
      expectMoneyError(
        () => calculateAccountBalanceMinor(
          value as unknown as AccountBalanceComponents
        )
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

  const report: MoneyTestReport = {
    total: results.length,
    passed,
    failed,
    results,
  };

  console.log(
    '===== FINANCIAL ARITHMETIC TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);
  console.log('Passed:', report.passed);
  console.log('Failed:', report.failed);

  console.log(
    'Overall financial arithmetic test:',
    report.total === 40 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '============================================='
  );

  return report;
}
