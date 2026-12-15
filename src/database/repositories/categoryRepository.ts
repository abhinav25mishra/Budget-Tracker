import { Ionicons } from '@expo/vector-icons';

import type { SQLiteDatabase } from 'expo-sqlite';

import type { DatabaseResult } from '@/types/database';

import type {
  Category,
  CreateCategoryInput,
  UpdateCategoryInput,
  TransactionType,
} from '@/types/finance';

import { generateEntityId } from '@/utils/id';

import {
  RepositoryError,
  executeRepositoryOperation,
  validateRequiredText,
  validateEntityId,
} from './baseRepository';

type CategoryRow = Omit<
  Category,
  'is_default' | 'is_archived'
> & {
  is_default: number;
  is_archived: number;
};

export interface CategoryFilters {
  type?: TransactionType;
  includeArchived?: boolean;
}

export interface CategoryUsage {
  transactionCount: number;
  budgetCount: number;
}

function invalid(message: string): never {
  throw new RepositoryError(
    'VALIDATION_FAILED',
    message
  );
}

function missing(): never {
  throw new RepositoryError(
    'RECORD_NOT_FOUND',
    'Category not found.'
  );
}

function validateType(
  value: unknown
): TransactionType {
  if (value !== 'income' && value !== 'expense') {
    invalid('Invalid category type.');
  }

  return value;
}

function validateName(value: unknown): string {
  return validateRequiredText(
    value,
    'Category name',
    100
  );
}

function validateIcon(value: unknown): string {
  const icon = validateRequiredText(
    value,
    'Category icon',
    100
  );

  if (
    !Object.prototype.hasOwnProperty.call(
      Ionicons.glyphMap,
      icon
    )
  ) {
    invalid('Unsupported category icon.');
  }

  return icon;
}

function validateColor(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !/^#[0-9a-fA-F]{6}$/.test(value.trim())
  ) {
    invalid('Invalid category color.');
  }

  return value.trim().toUpperCase();
}

function validateBoolean(value: unknown): boolean {
  if (typeof value !== 'boolean') {
    invalid('Expected a boolean value.');
  }

  return value;
}

function readBoolean(value: number): boolean {
  if (value !== 0 && value !== 1) {
    invalid('Invalid stored category boolean.');
  }

  return value === 1;
}

function validateObject(
  value: unknown,
  allowedFields: readonly string[]
): void {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value)
  ) {
    invalid('Invalid category information.');
  }

  for (const key of Object.keys(value)) {
    if (!allowedFields.includes(key)) {
      invalid(`Unsupported field: ${key}`);
    }
  }
}

function mapCategory(row: CategoryRow): Category {
  validateEntityId(row.id);

  if (
    !Number.isSafeInteger(row.created_at) ||
    !Number.isSafeInteger(row.updated_at) ||
    row.created_at < 0 ||
    row.updated_at < row.created_at
  ) {
    invalid('Invalid category timestamps.');
  }

  return {
    id: row.id,
    name: validateName(row.name),
    type: validateType(row.type),
    icon: validateIcon(row.icon),
    color: validateColor(row.color),
    is_default: readBoolean(row.is_default),
    is_archived: readBoolean(row.is_archived),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function requireCategory(
  row: CategoryRow | null
): Category {
  if (!row) {
    missing();
  }

  return mapCategory(row);
}

export class CategoryRepository {
  constructor(
    private readonly database: SQLiteDatabase
  ) {}

  async createCategory(
    input: CreateCategoryInput
  ): Promise<DatabaseResult<Category>> {
    return executeRepositoryOperation(
      'createCategory',
      async () => {
        validateObject(input, [
          'name',
          'type',
          'icon',
          'color',
          'is_default',
          'is_archived',
        ]);

        const name = validateName(input.name);
        const type = validateType(input.type);
        const icon = validateIcon(input.icon);
        const color = validateColor(input.color);

        if (input.is_default !== false) {
          invalid(
            'Custom categories cannot be marked as defaults.'
          );
        }

        const archived = validateBoolean(
          input.is_archived
        );

        const id = generateEntityId();
        const now = Date.now();

        const row =
          await this.database.getFirstAsync<CategoryRow>(
            `INSERT INTO categories (
              id, name, type, icon, color,
              is_default, is_archived,
              created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)
            RETURNING *`,
            id,
            name,
            type,
            icon,
            color,
            archived ? 1 : 0,
            now,
            now
          );

        return requireCategory(row);
      },
      'INSERT_FAILED'
    );
  }

  async getCategoryById(
    id: string
  ): Promise<DatabaseResult<Category>> {
    return executeRepositoryOperation(
      'getCategoryById',
      async () => {
        validateEntityId(id);

        const row =
          await this.database.getFirstAsync<CategoryRow>(
            'SELECT * FROM categories WHERE id = ?',
            id
          );

        return requireCategory(row);
      }
    );
  }

  async getCategories(
    filters: CategoryFilters = {}
  ): Promise<DatabaseResult<Category[]>> {
    return executeRepositoryOperation(
      'getCategories',
      async () => {
        validateObject(filters, [
          'type',
          'includeArchived',
        ]);

        const type =
          filters.type === undefined
            ? null
            : validateType(filters.type);

        const includeArchived =
          filters.includeArchived === undefined
            ? false
            : validateBoolean(filters.includeArchived);

        const rows =
          await this.database.getAllAsync<CategoryRow>(
            `SELECT *
             FROM categories
             WHERE (? IS NULL OR type = ?)
               AND (? = 1 OR is_archived = 0)
             ORDER BY name COLLATE NOCASE, id`,
            type,
            type,
            includeArchived ? 1 : 0
          );

        return rows.map(mapCategory);
      }
    );
  }

  async updateCategory(
    id: string,
    input: UpdateCategoryInput
  ): Promise<DatabaseResult<Category>> {
    return executeRepositoryOperation(
      'updateCategory',
      async () => {
        validateEntityId(id);

        validateObject(input, [
          'name',
          'icon',
          'color',
        ]);

        if (Object.keys(input).length === 0) {
          invalid('No category changes provided.');
        }

        const name =
          'name' in input
            ? validateName(input.name)
            : null;

        const icon =
          'icon' in input
            ? validateIcon(input.icon)
            : null;

        const color =
          'color' in input
            ? validateColor(input.color)
            : null;

        const row =
          await this.database.getFirstAsync<CategoryRow>(
            `UPDATE categories
             SET name = COALESCE(?, name),
                 icon = COALESCE(?, icon),
                 color = COALESCE(?, color),
                 updated_at = MAX(updated_at, ?)
             WHERE id = ?
             RETURNING *`,
            name,
            icon,
            color,
            Date.now(),
            id
          );

        return requireCategory(row);
      },
      'UPDATE_FAILED'
    );
  }

  private async setArchived(
    id: string,
    archived: boolean
  ): Promise<DatabaseResult<Category>> {
    return executeRepositoryOperation(
      archived ? 'archiveCategory' : 'restoreCategory',
      async () => {
        validateEntityId(id);

        const flag = archived ? 1 : 0;

        const row =
          await this.database.getFirstAsync<CategoryRow>(
            `UPDATE categories
             SET updated_at =
               CASE
                 WHEN is_archived <> ?
                 THEN MAX(updated_at, ?)
                 ELSE updated_at
               END,
               is_archived = ?
             WHERE id = ?
             RETURNING *`,
            flag,
            Date.now(),
            flag,
            id
          );

        return requireCategory(row);
      },
      'UPDATE_FAILED'
    );
  }

  async archiveCategory(
    id: string
  ): Promise<DatabaseResult<Category>> {
    return this.setArchived(id, true);
  }

  async restoreCategory(
    id: string
  ): Promise<DatabaseResult<Category>> {
    return this.setArchived(id, false);
  }

  async getCategoryUsage(
    id: string
  ): Promise<DatabaseResult<CategoryUsage>> {
    return executeRepositoryOperation(
      'getCategoryUsage',
      async () => {
        validateEntityId(id);

        const row =
          await this.database.getFirstAsync<CategoryUsage>(
            `SELECT
               (SELECT COUNT(*)
                FROM transactions
                WHERE category_id = c.id)
                AS transactionCount,
               (SELECT COUNT(*)
                FROM budgets
                WHERE category_id = c.id)
                AS budgetCount
             FROM categories c
             WHERE c.id = ?`,
            id
          );

        if (!row) {
          missing();
        }

        return row;
      }
    );
  }

  async deleteCategory(
    id: string
  ): Promise<DatabaseResult<void>> {
    return executeRepositoryOperation(
      'deleteCategory',
      async () => {
        validateEntityId(id);

        const deleted =
          await this.database.getFirstAsync<{
            id: string;
          }>(
            `DELETE FROM categories
             WHERE id = ?
               AND NOT EXISTS (
                 SELECT 1 FROM transactions
                 WHERE category_id = categories.id
               )
               AND NOT EXISTS (
                 SELECT 1 FROM budgets
                 WHERE category_id = categories.id
               )
             RETURNING id`,
            id
          );

        if (deleted) {
          return;
        }

        const existing =
          await this.database.getFirstAsync<{
            id: string;
          }>(
            'SELECT id FROM categories WHERE id = ?',
            id
          );

        if (!existing) {
          missing();
        }

        throw new RepositoryError(
          'CONSTRAINT_VIOLATION',
          'This category has transactions or budgets. Archive it instead.'
        );
      },
      'DELETE_FAILED'
    );
  }
}
