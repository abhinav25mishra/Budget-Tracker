// Budget Tracker - Account Input Validation

import { Ionicons } from '@expo/vector-icons';

import { DEFAULT_CURRENCY } from '@/database/config';

import type {
  AccountType,
  CreateAccountInput,
  UpdateAccountInput,
} from '@/types/finance';

import {
  RepositoryError,
  validateRequiredText,
  validateMoneyMinor,
} from './baseRepository';

// ==================================================
// ACCOUNT VALIDATION CONSTANTS
// ==================================================

export const ACCOUNT_NAME_MAX_LENGTH = 100;

export const ACCOUNT_TYPES: readonly AccountType[] =
  Object.freeze([
    'cash',
    'bank',
    'wallet',
    'credit_card',
    'other',
  ]);

const ACCOUNT_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

const CREATE_FIELDS = [
  'name',
  'type',
  'opening_balance_minor',
  'currency',
  'icon',
  'color',
  'is_archived',
] as const;

const UPDATE_FIELDS = [
  'name',
  'type',
  'opening_balance_minor',
  'icon',
  'color',
  'is_archived',
] as const;

// ==================================================
// VALIDATION ERROR HELPER
// ==================================================

function validationError(
  message: string
): never {
  throw new RepositoryError(
    'VALIDATION_FAILED',
    message
  );
}

// ==================================================
// INPUT OBJECT VALIDATION
// ==================================================

function validateInputObject(
  value: unknown,
  allowedFields: readonly string[]
): Record<string, unknown> {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value)
  ) {
    return validationError(
      'Account input must be an object.'
    );
  }

  const prototype = Object.getPrototypeOf(value);

  if (
    prototype !== Object.prototype &&
    prototype !== null
  ) {
    return validationError(
      'Account input must be a plain object.'
    );
  }

  for (const key of Reflect.ownKeys(value)) {
    if (
      typeof key !== 'string' ||
      !allowedFields.includes(key)
    ) {
      return validationError(
        `Unsupported account field: ${String(key)}.`
      );
    }
  }

  return value as Record<string, unknown>;
}

// ==================================================
// ACCOUNT NAME VALIDATION
// ==================================================

export function validateAccountName(
  value: unknown
): string {
  return validateRequiredText(
    value,
    'Account name',
    ACCOUNT_NAME_MAX_LENGTH
  );
}

// ==================================================
// ACCOUNT TYPE VALIDATION
// ==================================================

export function validateAccountType(
  value: unknown
): AccountType {
  if (
    typeof value !== 'string' ||
    !ACCOUNT_TYPES.includes(value as AccountType)
  ) {
    return validationError(
      'Invalid account type.'
    );
  }

  return value as AccountType;
}

// ==================================================
// OPENING BALANCE VALIDATION
// ==================================================

export function validateOpeningBalance(
  value: unknown
): number {
  return validateMoneyMinor(
    value,
    'Opening balance',
    true,
    true
  );
}

// ==================================================
// ACCOUNT CURRENCY VALIDATION
// ==================================================

export function validateAccountCurrency(
  value: unknown
): typeof DEFAULT_CURRENCY {
  if (value !== DEFAULT_CURRENCY) {
    return validationError(
      'Only INR currency is currently supported.'
    );
  }

  return DEFAULT_CURRENCY;
}

// ==================================================
// ACCOUNT ICON VALIDATION
// ==================================================

export function validateAccountIcon(
  value: unknown
): string {
  const icon = validateRequiredText(
    value,
    'Account icon',
    100
  );

  if (
    !Object.prototype.hasOwnProperty.call(
      Ionicons.glyphMap,
      icon
    )
  ) {
    return validationError(
      'Invalid account icon.'
    );
  }

  return icon;
}

// ==================================================
// ACCOUNT COLOR VALIDATION
// ==================================================

export function validateAccountColor(
  value: unknown
): string {
  const color = validateRequiredText(
    value,
    'Account color',
    7
  );

  if (!ACCOUNT_COLOR_PATTERN.test(color)) {
    return validationError(
      'Account color must use #RRGGBB format.'
    );
  }

  return color.toUpperCase();
}

// ==================================================
// ARCHIVED STATUS VALIDATION
// ==================================================

export function validateAccountArchivedStatus(
  value: unknown
): boolean {
  if (typeof value !== 'boolean') {
    return validationError(
      'Account archived status must be a boolean.'
    );
  }

  return value;
}

// ==================================================
// ACCOUNT CREATION VALIDATION
// ==================================================

export function validateCreateAccountInput(
  input: unknown
): CreateAccountInput {
  const data = validateInputObject(
    input,
    CREATE_FIELDS
  );

  for (const field of CREATE_FIELDS) {
    if (
      !Object.prototype.hasOwnProperty.call(
        data,
        field
      )
    ) {
      return validationError(
        `Required account field is missing: ${field}.`
      );
    }
  }

  return {
    name: validateAccountName(data.name),

    type: validateAccountType(data.type),

    opening_balance_minor:
      validateOpeningBalance(
        data.opening_balance_minor
      ),

    currency:
      validateAccountCurrency(data.currency),

    icon: validateAccountIcon(data.icon),

    color: validateAccountColor(data.color),

    is_archived:
      validateAccountArchivedStatus(
        data.is_archived
      ),
  };
}

// ==================================================
// ACCOUNT UPDATE VALIDATION
// ==================================================

export function validateUpdateAccountInput(
  input: unknown
): UpdateAccountInput {
  const data = validateInputObject(
    input,
    UPDATE_FIELDS
  );

  const result: UpdateAccountInput = {};

  if ('name' in data) {
    result.name =
      validateAccountName(data.name);
  }

  if ('type' in data) {
    result.type =
      validateAccountType(data.type);
  }

  if ('opening_balance_minor' in data) {
    result.opening_balance_minor =
      validateOpeningBalance(
        data.opening_balance_minor
      );
  }

  if ('icon' in data) {
    result.icon =
      validateAccountIcon(data.icon);
  }

  if ('color' in data) {
    result.color =
      validateAccountColor(data.color);
  }

  if ('is_archived' in data) {
    result.is_archived =
      validateAccountArchivedStatus(
        data.is_archived
      );
  }

  if (Object.keys(result).length === 0) {
    return validationError(
      'At least one account field must be updated.'
    );
  }

  return result;
}
