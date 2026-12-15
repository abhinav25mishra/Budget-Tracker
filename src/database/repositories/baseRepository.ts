// Budget Tracker - Shared Repository Foundation

import type {
  DatabaseErrorCode,
  DatabaseErrorDetails,
  DatabaseResult,
  DatabaseSuccess,
  DatabaseFailure,
  PaginationOptions,
  PaginatedResult,
  SQLiteBoolean,
} from '@/types/database';

import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from '../config';

// ==================================================
// STANDARD REPOSITORY ERROR
// ==================================================

export class RepositoryError extends Error {
  readonly code: DatabaseErrorCode;

  readonly operation?: string;

  readonly originalCause?: unknown;

  constructor(
    code: DatabaseErrorCode,
    message: string,
    operation?: string,
    cause?: unknown
  ) {
    super(message);

    this.name = 'RepositoryError';

    this.code = code;

    this.operation = operation;

    this.originalCause = cause;
  }
}

// ==================================================
// DATABASE RESULT HELPERS
// ==================================================

export function createSuccess<T>(
  data: T
): DatabaseSuccess<T> {
  return {
    success: true,
    data,
  };
}

export function createFailure(
  error: DatabaseErrorDetails
): DatabaseFailure {
  return {
    success: false,
    error,
  };
}

// ==================================================
// ERROR NORMALIZATION
// ==================================================

export function normalizeRepositoryError(
  error: unknown,
  operation: string,
  fallbackCode: DatabaseErrorCode = 'QUERY_FAILED'
): DatabaseErrorDetails {
  if (error instanceof RepositoryError) {
    return {
      code: error.code,
      message: error.message,
      operation: error.operation ?? operation,
      cause: error.originalCause,
    };
  }

  const message = error instanceof Error
    ? error.message
    : String(error);

  const isConstraintViolation =
    /constraint failed|SQLITE_CONSTRAINT|constraint violation/i
      .test(message);

  return {
    code: isConstraintViolation
      ? 'CONSTRAINT_VIOLATION'
      : fallbackCode,

    message: isConstraintViolation
      ? 'The operation violates a database constraint.'
      : 'The database operation could not be completed.',

    operation,

    cause: error,
  };
}

// ==================================================
// SAFE REPOSITORY OPERATION
// ==================================================

export async function executeRepositoryOperation<T>(
  operation: string,
  task: () => Promise<T>,
  fallbackCode: DatabaseErrorCode = 'QUERY_FAILED'
): Promise<DatabaseResult<T>> {
  try {
    const data = await task();

    return createSuccess(data);
  } catch (error) {
    return createFailure(
      normalizeRepositoryError(
        error,
        operation,
        fallbackCode
      )
    );
  }
}

// ==================================================
// REQUIRED TEXT VALIDATION
// ==================================================

export function validateRequiredText(
  value: unknown,
  fieldName: string,
  maximumLength = 255
): string {
  if (typeof value !== 'string') {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      `${fieldName} must be text.`
    );
  }

  const normalized = value.trim();

  if (normalized.length === 0) {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      `${fieldName} cannot be empty.`
    );
  }

  if (normalized.length > maximumLength) {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      `${fieldName} cannot exceed ${maximumLength} characters.`
    );
  }

  return normalized;
}

// ==================================================
// OPTIONAL TEXT VALIDATION
// ==================================================

export function validateOptionalText(
  value: unknown,
  fieldName: string,
  maximumLength = 2000
): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== 'string') {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      `${fieldName} must be text.`
    );
  }

  const normalized = value.trim();

  if (normalized.length === 0) {
    return null;
  }

  if (normalized.length > maximumLength) {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      `${fieldName} cannot exceed ${maximumLength} characters.`
    );
  }

  return normalized;
}

// ==================================================
// ENTITY ID VALIDATION
// ==================================================

export function validateEntityId(
  value: unknown,
  fieldName = 'Record ID'
): string {
  return validateRequiredText(
    value,
    fieldName,
    128
  );
}

// ==================================================
// FINANCIAL AMOUNT VALIDATION
// ==================================================

export function validateMoneyMinor(
  value: unknown,
  fieldName = 'Amount',
  allowNegative = false,
  allowZero = false
): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value)
  ) {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      `${fieldName} must be a safe integer in paise.`
    );
  }

  if (!allowNegative && value < 0) {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      `${fieldName} cannot be negative.`
    );
  }

  if (!allowZero && value === 0) {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      `${fieldName} cannot be zero.`
    );
  }

  return value;
}

// ==================================================
// SQLITE BOOLEAN CONVERSION
// ==================================================

export function toSQLiteBoolean(
  value: boolean
): SQLiteBoolean {
  if (typeof value !== 'boolean') {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      'Expected a boolean value.'
    );
  }

  return value ? 1 : 0;
}

export function fromSQLiteBoolean(
  value: number
): boolean {
  if (value !== 0 && value !== 1) {
    throw new RepositoryError(
      'QUERY_FAILED',
      'Invalid boolean value stored in the database.'
    );
  }

  return value === 1;
}

// ==================================================
// PAGINATION VALIDATION
// ==================================================

export function normalizePagination(
  options: Partial<PaginationOptions> = {}
): PaginationOptions {
  const limit = options.limit ?? DEFAULT_PAGE_SIZE;

  const offset = options.offset ?? 0;

  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > MAX_PAGE_SIZE
  ) {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      `Page size must be between 1 and ${MAX_PAGE_SIZE}.`
    );
  }

  if (
    !Number.isSafeInteger(offset) ||
    offset < 0
  ) {
    throw new RepositoryError(
      'VALIDATION_FAILED',
      'Page offset must be a non-negative integer.'
    );
  }

  return {
    limit,
    offset,
  };
}

// ==================================================
// PAGINATED RESULT BUILDER
// ==================================================

export function createPaginatedResult<T>(
  items: T[],
  total: number,
  pagination: PaginationOptions
): PaginatedResult<T> {
  if (
    !Number.isSafeInteger(total) ||
    total < 0
  ) {
    throw new RepositoryError(
      'QUERY_FAILED',
      'Invalid total record count.'
    );
  }

  const { limit, offset } =
    normalizePagination(pagination);

  if (items.length > limit) {
    throw new RepositoryError(
      'QUERY_FAILED',
      'Returned records exceed the requested page size.'
    );
  }

  return {
    items,
    total,
    limit,
    offset,
    hasMore:
      items.length > 0 &&
      items.length < total - offset,
  };
}

// ==================================================
// RECORD EXISTENCE VALIDATION
// ==================================================

export function requireRecord<T>(
  record: T | null | undefined,
  entityName: string
): T {
  if (record === null || record === undefined) {
    throw new RepositoryError(
      'RECORD_NOT_FOUND',
      `${entityName} was not found.`
    );
  }

  return record;
}
