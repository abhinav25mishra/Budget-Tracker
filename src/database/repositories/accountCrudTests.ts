// Budget Tracker - Account CRUD Tests

import type {
  CreateAccountInput,
  UpdateAccountInput,
} from '@/types/finance';

import { SETTING_KEYS } from '@/database/config';
import { isValidUUID } from '@/utils/id';

import {
  assertTestCondition,
  assertTestEqual,
  expectRepositorySuccess,
  expectRepositoryFailure,
  createTestAccountInput,
  createTestAccount,
  runIsolatedAccountTest,
  createAccountTestReport,
} from './accountRepositoryTestUtils';

import type {
  AccountRepositoryTestContext,
  AccountRepositoryTestResult,
  AccountRepositoryTestReport,
} from './accountRepositoryTestUtils';

// ==================================================
// TEST EXECUTION
// ==================================================

export async function runAccountCrudTests():
  Promise<AccountRepositoryTestReport> {
  if (!__DEV__) {
    throw new Error(
      'Account CRUD tests are development-only.'
    );
  }

  const results: AccountRepositoryTestResult[] = [];

  async function runTest(
    name: string,
    operation: (
      context: AccountRepositoryTestContext
    ) => Promise<void>
  ): Promise<void> {
    results.push(
      await runIsolatedAccountTest(
        name,
        operation
      )
    );
  }

  console.log(
    '===== ACCOUNT CRUD TESTS ====='
  );

  // ================================================
  // ACCOUNT CREATION
  // ================================================

  await runTest(
    '01 - Create a valid account',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      assertTestEqual(
        account.name,
        'Test Account',
        'Incorrect account name.'
      );

      assertTestEqual(
        account.type,
        'cash',
        'Incorrect account type.'
      );

      assertTestEqual(
        account.currency,
        'INR',
        'Incorrect account currency.'
      );

      assertTestEqual(
        account.is_archived,
        false,
        'New account should be active.'
      );

      assertTestCondition(
        isValidUUID(account.id),
        'Invalid generated account UUID.'
      );

      assertTestCondition(
        account.created_at > 0 &&
        account.updated_at === account.created_at,
        'Invalid account timestamps.'
      );
    }
  );

  await runTest(
    '02 - Persist created account in SQLite',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      const row =
        await context.database.getFirstAsync<{
          id: string;
          name: string;
          is_archived: number;
        }>(
          `
            SELECT id, name, is_archived
            FROM accounts
            WHERE id = ?
          `,
          [account.id]
        );

      assertTestCondition(
        row !== null,
        'Account was not persisted.'
      );

      assertTestEqual(
        row.id,
        account.id,
        'Stored account ID mismatch.'
      );

      assertTestEqual(
        row.name,
        account.name,
        'Stored account name mismatch.'
      );

      assertTestEqual(
        row.is_archived,
        0,
        'Incorrect stored archived status.'
      );
    }
  );

  await runTest(
    '03 - Create accounts with signed opening balances',
    async (context) => {
      for (const amount of [
        100000,
        0,
        -50000,
      ]) {
        const account = await createTestAccount(
          context,
          {
            opening_balance_minor: amount,
          }
        );

        assertTestEqual(
          account.opening_balance_minor,
          amount,
          'Opening balance mismatch.'
        );
      }
    }
  );

  await runTest(
    '04 - Generate unique account identifiers',
    async (context) => {
      const first = await createTestAccount(
        context
      );

      const second = await createTestAccount(
        context
      );

      assertTestCondition(
        first.id !== second.id,
        'Duplicate account identifiers generated.'
      );
    }
  );

  await runTest(
    '05 - Normalize account creation input',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          name: '  Savings Account  ',
          color: '#aabbcc',
        }
      );

      assertTestEqual(
        account.name,
        'Savings Account',
        'Account name was not normalized.'
      );

      assertTestEqual(
        account.color,
        '#AABBCC',
        'Account color was not normalized.'
      );
    }
  );

  await runTest(
    '06 - Reject invalid account creation',
    async ({ repository }) => {
      const invalidInputs = [
        { name: '' },
        { type: 'invalid' },
        { currency: 'USD' },
        { opening_balance_minor: 1.5 },
        { opening_balance_minor: Infinity },
        { color: 'invalid' },
        { icon: 'invalid-icon-name' },
        { is_archived: 1 },
      ];

      for (const overrides of invalidInputs) {
        const input = {
          ...createTestAccountInput(),
          ...overrides,
        } as CreateAccountInput;

        expectRepositoryFailure(
          await repository.createAccount(input),
          'VALIDATION_FAILED'
        );
      }
    }
  );

  await runTest(
    '07 - Failed creation leaves database unchanged',
    async (context) => {
      expectRepositoryFailure(
        await context.repository.createAccount(
          createTestAccountInput({
            name: '',
          })
        ),
        'VALIDATION_FAILED'
      );

      const row =
        await context.database.getFirstAsync<{
          count: number;
        }>(
          'SELECT COUNT(*) AS count FROM accounts'
        );

      assertTestEqual(
        row?.count,
        0,
        'Failed creation inserted an account.'
      );
    }
  );

  // ================================================
  // ACCOUNT RETRIEVAL
  // ================================================

  await runTest(
    '08 - Retrieve account by identifier',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      const retrieved = expectRepositorySuccess(
        await context.repository.getAccountById(
          account.id
        )
      );

      assertTestEqual(
        JSON.stringify(retrieved),
        JSON.stringify(account),
        'Retrieved account differs from created account.'
      );
    }
  );

  await runTest(
    '09 - Reject nonexistent account retrieval',
    async ({ repository }) => {
      expectRepositoryFailure(
        await repository.getAccountById(
          'missing-account'
        ),
        'RECORD_NOT_FOUND'
      );
    }
  );

  await runTest(
    '10 - Reject invalid account identifiers',
    async ({ repository }) => {
      for (const id of ['', '   ']) {
        expectRepositoryFailure(
          await repository.getAccountById(id),
          'VALIDATION_FAILED'
        );
      }
    }
  );

  await runTest(
    '11 - Retrieve empty account collection',
    async ({ repository }) => {
      const accounts = expectRepositorySuccess(
        await repository.getAccounts()
      );

      assertTestEqual(
        accounts.length,
        0,
        'Empty database returned accounts.'
      );
    }
  );

  await runTest(
    '12 - Retrieve sorted accounts and filter archived accounts',
    async (context) => {
      await createTestAccount(context, {
        name: 'Zebra Account',
      });

      await createTestAccount(context, {
        name: 'Alpha Account',
      });

      const archived = await createTestAccount(
        context,
        {
          name: 'Archived Account',
        }
      );

      expectRepositorySuccess(
        await context.repository.archiveAccount(
          archived.id
        )
      );

      const activeAccounts =
        expectRepositorySuccess(
          await context.repository.getAccounts()
        );

      assertTestEqual(
        activeAccounts.length,
        2,
        'Incorrect active account count.'
      );

      assertTestEqual(
        activeAccounts[0]?.name,
        'Alpha Account',
        'Account sorting failed.'
      );

      assertTestEqual(
        activeAccounts[1]?.name,
        'Zebra Account',
        'Account sorting failed.'
      );

      const allAccounts =
        expectRepositorySuccess(
          await context.repository.getAccounts({
            includeArchived: true,
          })
        );

      assertTestEqual(
        allAccounts.length,
        3,
        'Archived account was excluded.'
      );

      assertTestEqual(
        allAccounts[2]?.id,
        archived.id,
        'Archived account sorting failed.'
      );
    }
  );

  // ================================================
  // ACCOUNT UPDATING
  // ================================================

  await runTest(
    '13 - Update account name',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      const updated = expectRepositorySuccess(
        await context.repository.updateAccount(
          account.id,
          {
            name: 'Updated Account',
          }
        )
      );

      assertTestEqual(
        updated.name,
        'Updated Account',
        'Account name update failed.'
      );

      const stored = expectRepositorySuccess(
        await context.repository.getAccountById(
          account.id
        )
      );

      assertTestEqual(
        stored.name,
        updated.name,
        'Account update was not persisted.'
      );
    }
  );

  await runTest(
    '14 - Update multiple account fields',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      const updated = expectRepositorySuccess(
        await context.repository.updateAccount(
          account.id,
          {
            name: 'Bank Savings',
            type: 'bank',
            opening_balance_minor: 250000,
            icon: 'wallet-outline',
            color: '#123456',
          }
        )
      );

      assertTestEqual(
        updated.name,
        'Bank Savings',
        'Incorrect updated name.'
      );

      assertTestEqual(
        updated.type,
        'bank',
        'Incorrect updated account type.'
      );

      assertTestEqual(
        updated.opening_balance_minor,
        250000,
        'Incorrect updated opening balance.'
      );

      assertTestEqual(
        updated.icon,
        'wallet-outline',
        'Incorrect updated icon.'
      );

      assertTestEqual(
        updated.color,
        '#123456',
        'Incorrect updated color.'
      );
    }
  );

  await runTest(
    '15 - Preserve immutable account fields',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      const updated = expectRepositorySuccess(
        await context.repository.updateAccount(
          account.id,
          {
            name: 'Renamed Account',
          }
        )
      );

      assertTestEqual(
        updated.id,
        account.id,
        'Account identifier changed.'
      );

      assertTestEqual(
        updated.currency,
        account.currency,
        'Account currency changed.'
      );

      assertTestEqual(
        updated.created_at,
        account.created_at,
        'Creation timestamp changed.'
      );

      assertTestCondition(
        updated.updated_at >= account.updated_at,
        'Update timestamp moved backwards.'
      );
    }
  );

  await runTest(
    '16 - Reject invalid account updates',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      const invalidUpdates = [
        {},
        { name: '' },
        { opening_balance_minor: 1.5 },
        { type: 'invalid' },
        { currency: 'USD' },
        { id: 'replacement-id' },
        { color: 'invalid' },
      ];

      for (const update of invalidUpdates) {
        expectRepositoryFailure(
          await context.repository.updateAccount(
            account.id,
            update as UpdateAccountInput
          ),
          'VALIDATION_FAILED'
        );
      }

      const stored = expectRepositorySuccess(
        await context.repository.getAccountById(
          account.id
        )
      );

      assertTestEqual(
        JSON.stringify(stored),
        JSON.stringify(account),
        'Invalid update modified the account.'
      );
    }
  );

  await runTest(
    '17 - Reject nonexistent account update',
    async ({ repository }) => {
      expectRepositoryFailure(
        await repository.updateAccount(
          'missing-account',
          {
            name: 'Updated Account',
          }
        ),
        'RECORD_NOT_FOUND'
      );
    }
  );

  await runTest(
    '18 - Reject direct archived status update',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      expectRepositoryFailure(
        await context.repository.updateAccount(
          account.id,
          {
            is_archived: true,
          }
        ),
        'VALIDATION_FAILED'
      );

      const stored = expectRepositorySuccess(
        await context.repository.getAccountById(
          account.id
        )
      );

      assertTestEqual(
        stored.is_archived,
        false,
        'Direct update archived the account.'
      );
    }
  );

  // ================================================
  // ACCOUNT ARCHIVAL
  // ================================================

  await runTest(
    '19 - Archive account and preserve account record',
    async (context) => {
      const account = await createTestAccount(
        context,
        {
          opening_balance_minor: 100000,
        }
      );

      const archived = expectRepositorySuccess(
        await context.repository.archiveAccount(
          account.id
        )
      );

      assertTestEqual(
        archived.is_archived,
        true,
        'Account archival failed.'
      );

      assertTestEqual(
        archived.opening_balance_minor,
        account.opening_balance_minor,
        'Archival changed opening balance.'
      );

      const stored = expectRepositorySuccess(
        await context.repository.getAccountById(
          account.id
        )
      );

      assertTestEqual(
        stored.is_archived,
        true,
        'Archival was not persisted.'
      );
    }
  );

  await runTest(
    '20 - Repeated archival is idempotent',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      const first = expectRepositorySuccess(
        await context.repository.archiveAccount(
          account.id
        )
      );

      const second = expectRepositorySuccess(
        await context.repository.archiveAccount(
          account.id
        )
      );

      assertTestEqual(
        JSON.stringify(second),
        JSON.stringify(first),
        'Repeated archival modified the account.'
      );
    }
  );

  await runTest(
    '21 - Reject default account archival',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      await context.database.runAsync(
        `
          INSERT INTO settings (
            key,
            value,
            value_type,
            updated_at
          )
          VALUES (?, ?, ?, ?)
        `,
        [
          SETTING_KEYS.DEFAULT_ACCOUNT_ID,
          account.id,
          'string',
          Date.now(),
        ]
      );

      expectRepositoryFailure(
        await context.repository.archiveAccount(
          account.id
        ),
        'VALIDATION_FAILED'
      );

      const stored = expectRepositorySuccess(
        await context.repository.getAccountById(
          account.id
        )
      );

      assertTestEqual(
        stored.is_archived,
        false,
        'Default account was archived.'
      );
    }
  );

  await runTest(
    '22 - Reject nonexistent account archival',
    async ({ repository }) => {
      expectRepositoryFailure(
        await repository.archiveAccount(
          'missing-account'
        ),
        'RECORD_NOT_FOUND'
      );
    }
  );

  // ================================================
  // ACCOUNT RESTORATION
  // ================================================

  await runTest(
    '23 - Restore archived account',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      expectRepositorySuccess(
        await context.repository.archiveAccount(
          account.id
        )
      );

      const restored = expectRepositorySuccess(
        await context.repository.restoreAccount(
          account.id
        )
      );

      assertTestEqual(
        restored.is_archived,
        false,
        'Account restoration failed.'
      );

      const activeAccounts =
        expectRepositorySuccess(
          await context.repository.getAccounts()
        );

      assertTestEqual(
        activeAccounts.length,
        1,
        'Restored account is not visible.'
      );

      assertTestEqual(
        activeAccounts[0]?.id,
        account.id,
        'Restored account identifier changed.'
      );
    }
  );

  await runTest(
    '24 - Repeated restoration is idempotent',
    async (context) => {
      const account = await createTestAccount(
        context
      );

      expectRepositorySuccess(
        await context.repository.archiveAccount(
          account.id
        )
      );

      const first = expectRepositorySuccess(
        await context.repository.restoreAccount(
          account.id
        )
      );

      const second = expectRepositorySuccess(
        await context.repository.restoreAccount(
          account.id
        )
      );

      assertTestEqual(
        JSON.stringify(second),
        JSON.stringify(first),
        'Repeated restoration modified the account.'
      );
    }
  );

  await runTest(
    '25 - Reject nonexistent account restoration',
    async ({ repository }) => {
      expectRepositoryFailure(
        await repository.restoreAccount(
          'missing-account'
        ),
        'RECORD_NOT_FOUND'
      );
    }
  );

  // ================================================
  // FINAL TEST REPORT
  // ================================================

  const report = createAccountTestReport(results);

  console.log(
    '===== ACCOUNT CRUD TEST SUMMARY ====='
  );

  console.log('Total tests:', report.total);
  console.log('Passed:', report.passed);
  console.log('Failed:', report.failed);

  console.log(
    'Overall account CRUD test:',
    report.total === 25 && report.failed === 0
      ? 'PASSED'
      : 'FAILED'
  );

  console.log(
    '====================================='
  );

  return report;
}
