import { getDatabase } from '@/database/connection';
import { AccountRepository } from '@/database/repositories/accountRepository';
import { CategoryRepository } from '@/database/repositories/categoryRepository';

import {
  TransactionRepository,
} from '@/database/repositories/transactionRepository';

import { useFinanceStore } from '@/store/useFinanceStore';

import type { DatabaseResult } from '@/types/database';

import type {
  CreateTransactionInput,
  TransactionFilters,
} from '@/types/finance';

export type TransactionFormInput = Omit<
  CreateTransactionInput,
  'currency' | 'recurring_transaction_id'
>;

function unwrap<T>(result: DatabaseResult<T>): T {
  if (!result.success) {
    throw new Error(result.error.message);
  }

  return result.data;
}

async function getRepository() {
  const database = await getDatabase();

  return new TransactionRepository(database);
}

export async function loadTransactions(
  filters: TransactionFilters = {}
) {
  const repository = await getRepository();

  return unwrap(
    await repository.getTransactions(filters)
  );
}

export async function saveTransaction(
  input: TransactionFormInput,
  id?: string
) {
  const repository = await getRepository();

  if (id) {
    return unwrap(
      await repository.updateTransaction(id, input)
    );
  }

  return unwrap(
    await repository.createTransaction({
      ...input,
      currency: 'INR',
      recurring_transaction_id: null,
    })
  );
}

export async function removeTransaction(
  id: string
) {
  const repository = await getRepository();

  unwrap(
    await repository.deleteTransaction(id)
  );
}

export async function refreshTransactionState() {
  const page = await loadTransactions({
    limit: 50,
    offset: 0,
  });

  useFinanceStore.setState({
    transactions: page.items,
    transactionCount: page.total,
  });
}

export async function loadTransactionFilterOptions() {
  const database = await getDatabase();
  const accounts = unwrap(
    await new AccountRepository(database).getAccounts({ includeArchived: true })
  );
  const categories = unwrap(
    await new CategoryRepository(database).getCategories({ includeArchived: true })
  );
  return { accounts, categories };
}
