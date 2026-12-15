import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  DatabaseResult,
  PaginatedResult,
} from '@/types/database';

import type {
  Transaction,
  TransactionWithDetails,
  CreateTransactionInput,
  UpdateTransactionInput,
  TransactionFilters,
} from '@/types/finance';

import { generateEntityId } from '@/utils/id';

import {
  RepositoryError,
  executeRepositoryOperation,
  validateEntityId,
  validateRequiredText,
} from './baseRepository';

type BindValue = string | number | null;

const CREATE_FIELDS = [
  'account_id',
  'category_id',
  'type',
  'amount_minor',
  'currency',
  'title',
  'note',
  'payment_method',
  'transaction_date',
  'mood',
  'recurring_transaction_id',
] as const;

const UPDATE_FIELDS = CREATE_FIELDS.filter(
  field => field !== 'currency'
);

const PAYMENT_METHODS = [
  'cash',
  'upi',
  'debit_card',
  'credit_card',
  'bank_transfer',
  'wallet',
  'cheque',
  'other',
];

const MOODS = [
  'happy',
  'sad',
  'stressed',
  'excited',
  'bored',
  'neutral',
];

const FILTER_FIELDS = [
  'search',
  'type',
  'account_id',
  'category_id',
  'payment_method',
  'mood',
  'start_date',
  'end_date',
  'minimum_amount_minor',
  'maximum_amount_minor',
  'sort_by',
  'sort_order',
  'limit',
  'offset',
];

const SORT_COLUMNS = {
  date: 'transaction_date',
  amount: 'amount_minor',
  title: 'title COLLATE NOCASE',
  created_at: 'created_at',
} as const;

const SELECT_DETAILS = `
  SELECT
    t.*,
    a.name AS account_name,
    c.name AS category_name,
    c.icon AS category_icon,
    c.color AS category_color
  FROM transactions t
  INNER JOIN accounts a
    ON a.id = t.account_id
  INNER JOIN categories c
    ON c.id = t.category_id
    AND c.type = t.type
`;

function invalid(message: string): never {
  throw new RepositoryError(
    'VALIDATION_FAILED',
    message
  );
}

function missing(): never {
  throw new RepositoryError(
    'RECORD_NOT_FOUND',
    'Transaction not found.'
  );
}

function validateObject(
  value: unknown,
  fields: readonly string[]
): void {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value)
  ) {
    invalid('Invalid transaction information.');
  }

  for (const key of Object.keys(value)) {
    if (!fields.includes(key)) {
      invalid(`Unsupported field: ${key}`);
    }
  }
}

function identifier(value: unknown): string {
  if (typeof value !== 'string') {
    invalid('Invalid identifier.');
  }

  validateEntityId(value);

  return value;
}

function amount(
  value: unknown,
  allowZero = false
): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < (allowZero ? 0 : 1)
  ) {
    invalid('Invalid monetary amount.');
  }

  return value;
}

function date(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    invalid('Date must use YYYY-MM-DD format.');
  }

  const parsed = new Date(
    `${value}T00:00:00.000Z`
  );

  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value ||
    value.startsWith('0000')
  ) {
    invalid('Invalid calendar date.');
  }

  return value;
}

function choice(
  value: unknown,
  allowed: readonly string[],
  field: string
): string {
  if (
    typeof value !== 'string' ||
    !allowed.includes(value)
  ) {
    invalid(`Invalid ${field}.`);
  }

  return value;
}

function normalizeField(
  field: string,
  value: unknown
): BindValue {
  switch (field) {
    case 'account_id':
    case 'category_id':
      return identifier(value);

    case 'type':
      return choice(
        value,
        ['income', 'expense'],
        'transaction type'
      );

    case 'amount_minor':
      return amount(value);

    case 'currency':
      return choice(value, ['INR'], 'currency');

    case 'title':
      return validateRequiredText(
        value,
        'Transaction title',
        150
      );

    case 'note': {
      if (value === null) {
        return null;
      }

      if (typeof value !== 'string') {
        invalid('Invalid transaction note.');
      }

      const note = value.trim();

      if (note.length > 1000) {
        invalid('Transaction note is too long.');
      }

      return note || null;
    }

    case 'payment_method':
      return choice(
        value,
        PAYMENT_METHODS,
        'payment method'
      );

    case 'transaction_date':
      return date(value);

    case 'mood':
      return value === null
        ? null
        : choice(value, MOODS, 'mood');

    case 'recurring_transaction_id':
      if (value !== null) {
        invalid(
          'Recurring transactions are not enabled yet.'
        );
      }

      return null;

    default:
      invalid(`Unsupported field: ${field}`);
  }
}

export class TransactionRepository {
  constructor(
    private readonly database: SQLiteDatabase
  ) {}

  async createTransaction(
    input: CreateTransactionInput
  ): Promise<DatabaseResult<Transaction>> {
    return executeRepositoryOperation(
      'createTransaction',
      async () => {
        validateObject(input, CREATE_FIELDS);

        const values = CREATE_FIELDS.map(
          field => normalizeField(
            field,
            input[field]
          )
        );

        const now = Date.now();
        const id = generateEntityId();

        const placeholders = CREATE_FIELDS
          .map(() => '?')
          .join(', ');

        const row =
          await this.database.getFirstAsync<Transaction>(
            `INSERT INTO transactions (
              id,
              ${CREATE_FIELDS.join(', ')},
              created_at,
              updated_at
            )
            SELECT
              ?,
              ${placeholders},
              ?,
              ?
            WHERE EXISTS (
              SELECT 1
              FROM accounts
              WHERE id = ?
                AND is_archived = 0
            )
            AND EXISTS (
              SELECT 1
              FROM categories
              WHERE id = ?
                AND type = ?
                AND is_archived = 0
            )
            RETURNING *`,
            id,
            ...values,
            now,
            now,
            input.account_id,
            input.category_id,
            input.type
          );

        if (!row) {
          invalid(
            'Select an active account and a matching active category.'
          );
        }

        return row;
      },
      'INSERT_FAILED'
    );
  }

  async getTransactionById(
    id: string
  ): Promise<DatabaseResult<TransactionWithDetails>> {
    return executeRepositoryOperation(
      'getTransactionById',
      async () => {
        identifier(id);

        const row =
          await this.database.getFirstAsync<TransactionWithDetails>(
            `${SELECT_DETAILS}
             WHERE t.id = ?`,
            id
          );

        if (!row) {
          missing();
        }

        return row;
      }
    );
  }

  async getTransactions(
    filters: TransactionFilters = {}
  ): Promise<
    DatabaseResult<
      PaginatedResult<TransactionWithDetails>
    >
  > {
    return executeRepositoryOperation(
      'getTransactions',
      async () => {
        validateObject(filters, FILTER_FIELDS);

        const conditions: string[] = [];
        const params: BindValue[] = [];

        function add(
          condition: string,
          value: BindValue
        ) {
          conditions.push(condition);
          params.push(value);
        }

        if (filters.search !== undefined) {
          if (typeof filters.search !== 'string') {
            invalid('Invalid search text.');
          }

          const search = filters.search.trim();

          if (search.length > 200) {
            invalid('Search text is too long.');
          }

          if (search) {
            conditions.push(
              `(instr(lower(t.title), lower(?)) > 0
                OR instr(
                  lower(COALESCE(t.note, '')),
                  lower(?)
                ) > 0)`
            );

            params.push(search, search);
          }
        }

        if (filters.type !== undefined) {
          add(
            't.type = ?',
            normalizeField('type', filters.type)
          );
        }

        if (filters.account_id !== undefined) {
          add(
            't.account_id = ?',
            identifier(filters.account_id)
          );
        }

        if (filters.category_id !== undefined) {
          add(
            't.category_id = ?',
            identifier(filters.category_id)
          );
        }

        if (filters.payment_method !== undefined) {
          add(
            't.payment_method = ?',
            normalizeField(
              'payment_method',
              filters.payment_method
            )
          );
        }

        if (filters.mood !== undefined) {
          add(
            't.mood = ?',
            choice(filters.mood, MOODS, 'mood')
          );
        }

        if (filters.start_date !== undefined) {
          add(
            't.transaction_date >= ?',
            date(filters.start_date)
          );
        }

        if (filters.end_date !== undefined) {
          add(
            't.transaction_date <= ?',
            date(filters.end_date)
          );
        }

        if (
          filters.start_date !== undefined &&
          filters.end_date !== undefined &&
          filters.start_date > filters.end_date
        ) {
          invalid('Invalid date range.');
        }

        if (
          filters.minimum_amount_minor !== undefined
        ) {
          add(
            't.amount_minor >= ?',
            amount(
              filters.minimum_amount_minor,
              true
            )
          );
        }

        if (
          filters.maximum_amount_minor !== undefined
        ) {
          add(
            't.amount_minor <= ?',
            amount(
              filters.maximum_amount_minor,
              true
            )
          );
        }

        if (
          filters.minimum_amount_minor !== undefined &&
          filters.maximum_amount_minor !== undefined &&
          filters.minimum_amount_minor >
            filters.maximum_amount_minor
        ) {
          invalid('Invalid amount range.');
        }

        const sortBy =
          filters.sort_by === undefined
            ? 'date'
            : filters.sort_by;

        if (
          !Object.prototype.hasOwnProperty.call(
            SORT_COLUMNS,
            sortBy
          )
        ) {
          invalid('Invalid sorting field.');
        }

        const direction =
          filters.sort_order === undefined
            ? 'desc'
            : filters.sort_order;

        if (
          direction !== 'asc' &&
          direction !== 'desc'
        ) {
          invalid('Invalid sorting direction.');
        }

        const sortColumn = SORT_COLUMNS[sortBy];

        const order = `
          ${sortColumn} ${direction.toUpperCase()},
          id ASC
        `;

        const limit =
          filters.limit === undefined
            ? 50
            : filters.limit;

        const offset =
          filters.offset === undefined
            ? 0
            : filters.offset;

        if (
          !Number.isSafeInteger(limit) ||
          limit < 1 ||
          limit > 200 ||
          !Number.isSafeInteger(offset) ||
          offset < 0 ||
          offset > Number.MAX_SAFE_INTEGER - limit
        ) {
          invalid('Invalid pagination settings.');
        }

        const where = conditions.length
          ? `WHERE ${conditions.join(' AND ')}`
          : '';

        const rows =
          await this.database.getAllAsync<
            TransactionWithDetails & {
              total_count: number;
            }
          >(
            `WITH matching AS (
              ${SELECT_DETAILS}
              ${where}
            ),
            page AS (
              SELECT *
              FROM matching
              ORDER BY ${order}
              LIMIT ? OFFSET ?
            ),
            counts AS (
              SELECT COUNT(*) AS total_count
              FROM matching
            )
            SELECT page.*, counts.total_count
            FROM counts
            LEFT JOIN page ON 1 = 1
            ORDER BY ${order}`,
            ...params,
            limit,
            offset
          );

        const items: TransactionWithDetails[] = [];

        let total = 0;

        for (const {
          total_count,
          ...item
        } of rows) {
          total = total_count;

          if (item.id !== null) {
            items.push(item);
          }
        }

        return {
          items,
          total,
          limit,
          offset,
          hasMore: offset + items.length < total,
        };
      }
    );
  }

  async updateTransaction(
    id: string,
    input: UpdateTransactionInput
  ): Promise<DatabaseResult<Transaction>> {
    return executeRepositoryOperation(
      'updateTransaction',
      async () => {
        identifier(id);

        validateObject(input, UPDATE_FIELDS);

        const entries = Object.entries(input);

        if (entries.length === 0) {
          invalid('No transaction changes provided.');
        }

        const changes: Record<string, BindValue> = {};

        for (const [field, value] of entries) {
          changes[field] = normalizeField(
            field,
            value
          );
        }

        const assignments = Object.keys(changes)
          .map(field => `${field} = ?`)
          .join(', ');

        const account =
          changes.account_id ?? null;

        const category =
          changes.category_id ?? null;

        const type =
          changes.type ?? null;

        const row =
          await this.database.getFirstAsync<Transaction>(
            `UPDATE transactions
             SET ${assignments},
                 updated_at = MAX(updated_at, ?)
             WHERE id = ?
               AND (
                 ? IS NULL
                 OR account_id = ?
                 OR EXISTS (
                   SELECT 1
                   FROM accounts a
                   WHERE a.id = ?
                     AND a.is_archived = 0
                 )
               )
               AND EXISTS (
                 SELECT 1
                 FROM categories c
                 WHERE c.id = COALESCE(
                   ?,
                   transactions.category_id
                 )
                 AND c.type = COALESCE(
                   ?,
                   transactions.type
                 )
                 AND (
                   c.is_archived = 0
                   OR c.id = transactions.category_id
                 )
               )
             RETURNING *`,
            ...Object.values(changes),
            Date.now(),
            id,
            account,
            account,
            account,
            category,
            type
          );

        if (row) {
          return row;
        }

        const existing =
          await this.database.getFirstAsync<{
            id: string;
          }>(
            'SELECT id FROM transactions WHERE id = ?',
            id
          );

        if (!existing) {
          missing();
        }

        invalid(
          'Select a valid account and matching category.'
        );
      },
      'UPDATE_FAILED'
    );
  }

  async deleteTransaction(
    id: string
  ): Promise<DatabaseResult<void>> {
    return executeRepositoryOperation(
      'deleteTransaction',
      async () => {
        identifier(id);

        const result =
          await this.database.runAsync(
            'DELETE FROM transactions WHERE id = ?',
            id
          );

        if (result.changes !== 1) {
          missing();
        }
      },
      'DELETE_FAILED'
    );
  }
}
