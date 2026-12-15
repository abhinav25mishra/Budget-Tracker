import { create } from 'zustand';

import type { DatabaseResult } from '@/types/database';

import type {
  Account,
  Category,
  TransactionWithDetails,
} from '@/types/finance';

import { getDatabase } from '@/database/connection';

import { seedDatabase } from '@/database/seed';

import {
  AccountRepository,
} from '@/database/repositories/accountRepository';

import {
  CategoryRepository,
} from '@/database/repositories/categoryRepository';

import {
  TransactionRepository,
} from '@/database/repositories/transactionRepository';

type InitializationStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'error';

interface FinanceState {
  status: InitializationStatus;

  error: string | null;

  accounts: Account[];

  categories: Category[];

  transactions: TransactionWithDetails[];

  transactionCount: number;

  initialize: () => Promise<void>;
}

let initializationPromise: Promise<void> | null = null;

function unwrap<T>(result: DatabaseResult<T>): T {
  if (!result.success) {
    throw new Error(result.error.message);
  }

  return result.data;
}

export const useFinanceStore = create<FinanceState>(
  (set, get) => ({
    status: 'idle',

    error: null,

    accounts: [],

    categories: [],

    transactions: [],

    transactionCount: 0,

    initialize: async () => {
      if (initializationPromise) {
        return initializationPromise;
      }

      if (get().status === 'ready') {
        return;
      }

      set({
        status: 'loading',
        error: null,
      });

      initializationPromise = (async () => {
        try {
          if (__DEV__) {
            console.log(
              '[Budget Tracker] Initializing application...'
            );
          }

          await seedDatabase();

          const database = await getDatabase();

          const accountRepository =
            new AccountRepository(database);

          const categoryRepository =
            new CategoryRepository(database);

          const transactionRepository =
            new TransactionRepository(database);

          const accounts = unwrap(
            await accountRepository.getAccounts()
          );

          const defaultAccount = await database.getFirstAsync<{
            value: string;
          }>(
            "SELECT value FROM settings WHERE key = 'default_account_id' AND value_type = 'string'"
          );

          accounts.sort((a, b) =>
            Number(b.id === defaultAccount?.value) -
            Number(a.id === defaultAccount?.value)
          );

          const categories = unwrap(
            await categoryRepository.getCategories()
          );

          const transactionPage = unwrap(
            await transactionRepository.getTransactions({
              limit: 50,
              offset: 0,
            })
          );

          set({
            status: 'ready',
            error: null,
            accounts,
            categories,
            transactions: transactionPage.items,
            transactionCount: transactionPage.total,
          });

          if (__DEV__) {
            console.log(
              '===== APPLICATION INITIALIZATION ====='
            );

            console.log('Accounts:', accounts.length);

            console.log('Categories:', categories.length);

            console.log(
              'Transactions:',
              transactionPage.total
            );

            console.log('State management: READY');

            console.log('Application initialization: PASSED');

            console.log(
              '======================================'
            );
          }
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : String(error);

          set({
            status: 'error',
            error: message,
          });

          if (__DEV__) {
            console.error(
              '[Budget Tracker] Initialization failed:',
              error
            );
          }
        }
      })();

      try {
        await initializationPromise;
      } finally {
        initializationPromise = null;
      }
    },
  })
);
