// Budget Tracker - Account Row Mapping Tests

import { RepositoryError } from './baseRepository';

import {
  mapAccountRow,
  mapAccountRows,
  mapAccountWithBalanceRow,
  mapAccountWithBalanceRows,
} from './accountMapper';

import type {
  AccountRow,
  AccountWithBalanceRow,
} from './accountMapper';

// ==================================================
// TEST RESULT TYPES
// ==================================================

interface AccountMapperTestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface AccountMapperTestReport {
  total: number;
  passed: number;
  failed: number;
  results: AccountMapperTestResult[];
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

function expectMappingError(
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
      error.code === 'QUERY_FAILED',
      `Unexpected error code: ${error.code}.`
    );

    return;
  }

  throw new Error(
    'Invalid database row was accepted.'
  );
}

function createValidRow(): AccountRow {
  return {
    id: 'default-account-cash',
    name: 'Cash',
    type: 'cash',
    opening_balance_minor: 50000,
    currency: 'INR',
    icon: 'cash-outline',
    color: '#16A34A',
    is_archived: 0,
    created_at: 1796620268658,
    updated_at: 1796620268658,
  };
}

function createBalanceRow(
  balance: number = 75000
): AccountWithBalanceRow {
  return {
    ...createValidRow(),
    balance_minor: balance,
  };
}

// ==================================================
// TEST EXECUTION
// ==================================================

export function runAccountMapperTests():
  AccountMapperTestReport {
  if (!__DEV__) {
    throw new Error(
      'Account mapper tests are development-only.'
    );
  }

  const results: AccountMapperTestResult[] = [];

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
    '===== ACCOUNT ROW MAPPING TESTS ====='
  );

  // ================================================
  // VALID ACCOUNT ROW TESTS
  // ================================================

  runTest('01 - Map complete valid account row', () => {
    const row = createValidRow();

    const account = mapAccountRow(row);

    assertCondition(
      JSON.stringify(account) === JSON.stringify({
        ...row,
        is_archived: false,
      }),
      'Account row mapping failed.'
    );
  });

  runTest('02 - Convert SQLite zero to false', () => {
    const account = mapAccountRow({
      ...createValidRow(),
      is_archived: 0,
    });

    assertCondition(
      account.is_archived === false,
      'SQLite zero was not converted to false.'
    );
  });

  runTest('03 - Convert SQLite one to true', () => {
    const account = mapAccountRow({
      ...createValidRow(),
      is_archived: 1,
    });

    assertCondition(
      account.is_archived === true,
      'SQLite one was not converted to true.'
    );
  });

  runTest('04 - Preserve default account identifier', () => {
    const account = mapAccountRow(createValidRow());

    assertCondition(
      account.id === 'default-account-cash',
      'Default account identifier was changed.'
    );
  });

  runTest('05 - Preserve UUID account identifier', () => {
    const id =
      '550e8400-e29b-41d4-a716-446655440000';

    const account = mapAccountRow({
      ...createValidRow(),
      id,
    });

    assertCondition(
      account.id === id,
      'UUID account identifier was changed.'
    );
  });

  runTest('06 - Normalize stored account name', () => {
    const account = mapAccountRow({
      ...createValidRow(),
      name: '  Savings Account  ',
    });

    assertCondition(
      account.name === 'Savings Account',
      'Stored account name was not normalized.'
    );
  });

  runTest('07 - Normalize stored account color', () => {
    const account = mapAccountRow({
      ...createValidRow(),
      color: '#16a34a',
    });

    assertCondition(
      account.color === '#16A34A',
      'Stored account color was not normalized.'
    );
  });

  runTest('08 - Preserve signed opening balances', () => {
    for (const amount of [
      50000,
      0,
      -50000,
      Number.MAX_SAFE_INTEGER,
      Number.MIN_SAFE_INTEGER,
    ]) {
      const account = mapAccountRow({
        ...createValidRow(),
        opening_balance_minor: amount,
      });

      assertCondition(
        account.opening_balance_minor === amount,
        'Opening balance was changed.'
      );
    }
  });

  runTest('09 - Preserve stored timestamps', () => {
    const row = {
      ...createValidRow(),
      created_at: 1796620268658,
      updated_at: 1796620368658,
    };

    const account = mapAccountRow(row);

    assertCondition(
      account.created_at === row.created_at &&
      account.updated_at === row.updated_at,
      'Stored timestamps were changed.'
    );
  });

  runTest('10 - Mapping does not mutate source row', () => {
    const row = {
      ...createValidRow(),
      name: '  Cash  ',
      color: '#16a34a',
    };

    const snapshot = JSON.stringify(row);

    mapAccountRow(row);

    assertCondition(
      JSON.stringify(row) === snapshot,
      'Original database row was modified.'
    );
  });

  // ================================================
  // INVALID ACCOUNT ROW TESTS
  // ================================================

  runTest('11 - Reject invalid account row objects', () => {
    for (const value of [
      null,
      undefined,
      [],
      'account',
      123,
      {},
    ]) {
      expectMappingError(
        () => mapAccountRow(
          value as unknown as AccountRow
        )
      );
    }
  });

  runTest('12 - Reject invalid stored identifiers', () => {
    for (const id of ['', '   ', 'A'.repeat(129)]) {
      expectMappingError(
        () => mapAccountRow({
          ...createValidRow(),
          id,
        })
      );
    }
  });

  runTest('13 - Reject invalid stored account names', () => {
    for (const name of ['', '   ', 'A'.repeat(101)]) {
      expectMappingError(
        () => mapAccountRow({
          ...createValidRow(),
          name,
        })
      );
    }
  });

  runTest('14 - Reject invalid stored account types', () => {
    expectMappingError(
      () => mapAccountRow({
        ...createValidRow(),
        type: 'unsupported',
      })
    );
  });

  runTest('15 - Reject invalid stored opening balances', () => {
    for (const amount of [
      1.5,
      NaN,
      Infinity,
      -Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      Number.MIN_SAFE_INTEGER - 1,
    ]) {
      expectMappingError(
        () => mapAccountRow({
          ...createValidRow(),
          opening_balance_minor: amount,
        })
      );
    }
  });

  runTest('16 - Reject unsupported stored currencies', () => {
    expectMappingError(
      () => mapAccountRow({
        ...createValidRow(),
        currency: 'USD',
      })
    );
  });

  runTest('17 - Reject invalid stored account icons', () => {
    expectMappingError(
      () => mapAccountRow({
        ...createValidRow(),
        icon: 'invalid-icon-123',
      })
    );
  });

  runTest('18 - Reject invalid stored account colors', () => {
    for (const color of ['green', '#FFF', '#GGGGGG']) {
      expectMappingError(
        () => mapAccountRow({
          ...createValidRow(),
          color,
        })
      );
    }
  });

  runTest('19 - Reject invalid SQLite boolean values', () => {
    for (const value of [
      -1,
      2,
      0.5,
      NaN,
      '0',
      '1',
      true,
      false,
      null,
    ]) {
      expectMappingError(
        () => mapAccountRow({
          ...createValidRow(),
          is_archived: value as unknown as number,
        })
      );
    }
  });

  runTest('20 - Reject invalid stored timestamps', () => {
    for (const timestamp of [
      -1,
      1.5,
      NaN,
      Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      '1796620268658',
      null,
      undefined,
    ]) {
      expectMappingError(
        () => mapAccountRow({
          ...createValidRow(),
          created_at: timestamp as unknown as number,
        })
      );

      expectMappingError(
        () => mapAccountRow({
          ...createValidRow(),
          updated_at: timestamp as unknown as number,
        })
      );
    }
  });

  // ================================================
  // ACCOUNT COLLECTION TESTS
  // ================================================

  runTest('21 - Map multiple account rows', () => {
    const rows = [
      createValidRow(),
      {
        ...createValidRow(),
        id: 'default-account-bank',
        name: 'Bank Account',
        type: 'bank',
        is_archived: 1,
      },
    ];

    const accounts = mapAccountRows(rows);

    assertCondition(
      accounts.length === 2 &&
      accounts[0].id === rows[0].id &&
      accounts[1].id === rows[1].id &&
      accounts[0].is_archived === false &&
      accounts[1].is_archived === true,
      'Multiple account mapping failed.'
    );
  });

  runTest('22 - Map empty account collection', () => {
    const accounts = mapAccountRows([]);

    assertCondition(
      Array.isArray(accounts) &&
      accounts.length === 0,
      'Empty account collection mapping failed.'
    );
  });

  runTest('23 - Reject invalid account collections', () => {
    for (const value of [null, undefined, {}, 'rows']) {
      expectMappingError(
        () => mapAccountRows(
          value as unknown as AccountRow[]
        )
      );
    }
  });

  runTest('24 - Reject collection containing invalid row', () => {
    expectMappingError(
      () => mapAccountRows([
        createValidRow(),
        {
          ...createValidRow(),
          is_archived: 5,
        },
      ])
    );
  });

  // ================================================
  // ACCOUNT BALANCE MAPPING TESTS
  // ================================================

  runTest('25 - Map positive account balance', () => {
    const account = mapAccountWithBalanceRow(
      createBalanceRow(75000)
    );

    assertCondition(
      account.balance_minor === 75000 &&
      account.opening_balance_minor === 50000 &&
      account.is_archived === false,
      'Positive account balance mapping failed.'
    );
  });

  runTest('26 - Map zero and negative balances', () => {
    for (const balance of [
      0,
      -25000,
      Number.MAX_SAFE_INTEGER,
      Number.MIN_SAFE_INTEGER,
    ]) {
      const account = mapAccountWithBalanceRow(
        createBalanceRow(balance)
      );

      assertCondition(
        account.balance_minor === balance,
        'Signed account balance mapping failed.'
      );
    }
  });

  runTest('27 - Reject invalid calculated balances', () => {
    for (const balance of [
      1.5,
      NaN,
      Infinity,
      -Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      Number.MIN_SAFE_INTEGER - 1,
      '75000',
      null,
      undefined,
    ]) {
      expectMappingError(
        () => mapAccountWithBalanceRow({
          ...createBalanceRow(),
          balance_minor: balance as unknown as number,
        })
      );
    }
  });

  runTest('28 - Reject invalid account in balance row', () => {
    expectMappingError(
      () => mapAccountWithBalanceRow({
        ...createBalanceRow(),
        is_archived: 3,
      })
    );
  });

  runTest('29 - Map account balance collections', () => {
    const rows = [
      createBalanceRow(75000),
      {
        ...createBalanceRow(-25000),
        id: 'default-account-bank',
        name: 'Bank Account',
        type: 'bank',
      },
      {
        ...createBalanceRow(0),
        id: 'default-account-wallet',
        name: 'Digital Wallet',
        type: 'wallet',
      },
    ];

    const accounts =
      mapAccountWithBalanceRows(rows);

    assertCondition(
      accounts.length === 3 &&
      accounts[0].balance_minor === 75000 &&
      accounts[1].balance_minor === -25000 &&
      accounts[2].balance_minor === 0,
      'Account balance collection mapping failed.'
    );

    assertCondition(
      mapAccountWithBalanceRows([]).length === 0,
      'Empty balance collection mapping failed.'
    );
  });

  runTest('30 - Reject invalid balance collections', () => {
    for (const value of [null, undefined, {}, 'rows']) {
      expectMappingError(
        () => mapAccountWithBalanceRows(
          value as unknown as AccountWithBalanceRow[]
        )
      );
    }

    expectMappingError(
      () => mapAccountWithBalanceRows([
        createBalanceRow(75000),
        createBalanceRow(1.5),
      ])
    );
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

  const report: AccountMapperTestReport = {
    total: results.length,
    passed,
    failed,
    results,
  };

  console.log(
    '===== ACCOUNT ROW MAPPING TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);

  console.log('Passed:', report.passed);

  console.log('Failed:', report.failed);

  console.log(
    'Overall account mapping test:',
    report.total === 30 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '============================================'
  );

  return report;
}
