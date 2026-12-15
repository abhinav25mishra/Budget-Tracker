// Budget Tracker - Default Financial Data Validation

import { Ionicons } from '@expo/vector-icons';

import {
    DEFAULT_CURRENCY,
    DEFAULT_LOCALE,
    SETTING_KEYS,
} from './config';

import {
    DEFAULT_ACCOUNTS,
    DEFAULT_ACCOUNT_IDS,
    DEFAULT_CATEGORIES,
    DEFAULT_DATA_COUNTS,
    DEFAULT_SETTINGS,
} from './defaults';

import type { DefaultSetting } from './defaults';

// ==================================================
// VALIDATION RESULT
// ==================================================

export interface DefaultDataValidationReport {
  isValid: boolean;
  errors: string[];
  expenseCategories: number;
  incomeCategories: number;
  totalCategories: number;
  accounts: number;
  settings: number;
  totalRecords: number;
}

// ==================================================
// VALIDATION CONSTANTS
// ==================================================

const VALID_ACCOUNT_TYPES = new Set([
  'cash',
  'bank',
  'wallet',
  'credit_card',
  'other',
]);

const VALID_CATEGORY_TYPES = new Set([
  'income',
  'expense',
]);

const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

const IDENTIFIER_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// ==================================================
// VALIDATION HELPERS
// ==================================================

function isValidIcon(icon: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    Ionicons.glyphMap,
    icon
  );
}

function isValidColor(color: string): boolean {
  return HEX_COLOR_PATTERN.test(color);
}

function isValidIdentifier(id: string): boolean {
  return IDENTIFIER_PATTERN.test(id);
}

function validateUniqueValues(
  values: readonly string[],
  label: string,
  errors: string[]
): void {
  const seen = new Set<string>();

  for (const value of values) {
    if (seen.has(value)) {
      errors.push(
        `Duplicate ${label}: ${value}`
      );
    }

    seen.add(value);
  }
}

// ==================================================
// SETTING VALUE VALIDATION
// ==================================================

function isValidSettingValue(
  setting: DefaultSetting
): boolean {
  switch (setting.value_type) {
    case 'string':
      return setting.value.trim().length > 0;

    case 'number': {
      if (setting.value.trim().length === 0) {
        return false;
      }

      const value = Number(setting.value);

      return Number.isFinite(value);
    }

    case 'boolean':
      return (
        setting.value === 'true' ||
        setting.value === 'false'
      );

    case 'json':
      try {
        JSON.parse(setting.value);

        return true;
      } catch {
        return false;
      }

    default:
      return false;
  }
}

// ==================================================
// DEFAULT CATEGORY VALIDATION
// ==================================================

function validateCategories(
  errors: string[]
): void {
  validateUniqueValues(
    DEFAULT_CATEGORIES.map(
      (category) => category.id
    ),
    'category ID',
    errors
  );

  validateUniqueValues(
    DEFAULT_CATEGORIES.map(
      (category) =>
        `${category.type}:${category.name.trim().toLowerCase()}`
    ),
    'category name and type',
    errors
  );

  for (const category of DEFAULT_CATEGORIES) {
    const label = `Category "${category.name}"`;

    if (!isValidIdentifier(category.id)) {
      errors.push(
        `${label} has an invalid identifier.`
      );
    }

    if (category.name.trim().length === 0) {
      errors.push(
        `${label} has an empty name.`
      );
    }

    if (!VALID_CATEGORY_TYPES.has(category.type)) {
      errors.push(
        `${label} has an invalid category type.`
      );
    }

    if (!isValidIcon(category.icon)) {
      errors.push(
        `${label} has an invalid icon: ${category.icon}`
      );
    }

    if (!isValidColor(category.color)) {
      errors.push(
        `${label} has an invalid color: ${category.color}`
      );
    }

    if (category.is_default !== true) {
      errors.push(
        `${label} must be marked as a default category.`
      );
    }

    if (category.is_archived !== false) {
      errors.push(
        `${label} must not be archived initially.`
      );
    }
  }
}

// ==================================================
// DEFAULT ACCOUNT VALIDATION
// ==================================================

function validateAccounts(
  errors: string[]
): void {
  validateUniqueValues(
    DEFAULT_ACCOUNTS.map(
      (account) => account.id
    ),
    'account ID',
    errors
  );

  validateUniqueValues(
    DEFAULT_ACCOUNTS.map(
      (account) =>
        account.name.trim().toLowerCase()
    ),
    'account name',
    errors
  );

  for (const account of DEFAULT_ACCOUNTS) {
    const label = `Account "${account.name}"`;

    if (!isValidIdentifier(account.id)) {
      errors.push(
        `${label} has an invalid identifier.`
      );
    }

    if (account.name.trim().length === 0) {
      errors.push(
        `${label} has an empty name.`
      );
    }

    if (!VALID_ACCOUNT_TYPES.has(account.type)) {
      errors.push(
        `${label} has an invalid account type.`
      );
    }

    if (
      !Number.isSafeInteger(
        account.opening_balance_minor
      ) ||
      account.opening_balance_minor !== 0
    ) {
      errors.push(
        `${label} must have a zero opening balance.`
      );
    }

    if (account.currency !== DEFAULT_CURRENCY) {
      errors.push(
        `${label} has an unsupported currency.`
      );
    }

    if (!isValidIcon(account.icon)) {
      errors.push(
        `${label} has an invalid icon: ${account.icon}`
      );
    }

    if (!isValidColor(account.color)) {
      errors.push(
        `${label} has an invalid color: ${account.color}`
      );
    }

    if (account.is_archived !== false) {
      errors.push(
        `${label} must not be archived initially.`
      );
    }
  }

  for (const id of Object.values(DEFAULT_ACCOUNT_IDS)) {
    if (
      !DEFAULT_ACCOUNTS.some(
        (account) => account.id === id
      )
    ) {
      errors.push(
        `Missing required default account: ${id}`
      );
    }
  }
}

// ==================================================
// DEFAULT SETTINGS VALIDATION
// ==================================================

function validateSettings(
  errors: string[]
): void {
  validateUniqueValues(
    DEFAULT_SETTINGS.map(
      (setting) => setting.key
    ),
    'setting key',
    errors
  );

  const expectedKeys = new Set<string>(
    Object.values(SETTING_KEYS)
  );

  const settingsMap = new Map(
    DEFAULT_SETTINGS.map(
      (setting) => [setting.key, setting]
    )
  );

  for (const setting of DEFAULT_SETTINGS) {
    if (!expectedKeys.has(setting.key)) {
      errors.push(
        `Unknown setting key: ${setting.key}`
      );
    }

    if (!isValidSettingValue(setting)) {
      errors.push(
        `Invalid value for setting: ${setting.key}`
      );
    }
  }

  for (const key of Object.values(SETTING_KEYS)) {
    if (!settingsMap.has(key)) {
      errors.push(
        `Missing required setting: ${key}`
      );
    }
  }

  function expectSetting(
    key: DefaultSetting['key'],
    value: string,
    valueType: DefaultSetting['value_type']
  ): void {
    const setting = settingsMap.get(key);

    if (
      !setting ||
      setting.value !== value ||
      setting.value_type !== valueType
    ) {
      errors.push(
        `Incorrect default setting: ${key}`
      );
    }
  }

  expectSetting(
    SETTING_KEYS.THEME_MODE,
    'system',
    'string'
  );

  expectSetting(
    SETTING_KEYS.CURRENCY,
    DEFAULT_CURRENCY,
    'string'
  );

  expectSetting(
    SETTING_KEYS.LOCALE,
    DEFAULT_LOCALE,
    'string'
  );

  expectSetting(
    SETTING_KEYS.ONBOARDING_COMPLETED,
    'false',
    'boolean'
  );

  expectSetting(
    SETTING_KEYS.DEFAULT_ACCOUNT_ID,
    DEFAULT_ACCOUNT_IDS.CASH,
    'string'
  );

  expectSetting(
    SETTING_KEYS.MONTHLY_INCOME_MINOR,
    '0',
    'number'
  );

  expectSetting(
    SETTING_KEYS.WORKING_HOURS_PER_MONTH,
    'null',
    'json'
  );

  expectSetting(
    SETTING_KEYS.NOTIFICATIONS_ENABLED,
    'false',
    'boolean'
  );

  expectSetting(
    SETTING_KEYS.BUDGET_ALERTS_ENABLED,
    'true',
    'boolean'
  );

  expectSetting(
    SETTING_KEYS.PAYMENT_REMINDERS_ENABLED,
    'true',
    'boolean'
  );

  expectSetting(
    SETTING_KEYS.APP_LOCK_ENABLED,
    'false',
    'boolean'
  );

  expectSetting(
    SETTING_KEYS.BIOMETRIC_ENABLED,
    'false',
    'boolean'
  );

  expectSetting(
    SETTING_KEYS.LAST_BACKUP_AT,
    'null',
    'json'
  );

  const defaultAccount = settingsMap.get(
    SETTING_KEYS.DEFAULT_ACCOUNT_ID
  );

  if (
    !defaultAccount ||
    !DEFAULT_ACCOUNTS.some(
      (account) =>
        account.id === defaultAccount.value &&
        !account.is_archived
    )
  ) {
    errors.push(
      'The default account reference is invalid.'
    );
  }
}

// ==================================================
// RECORD COUNT VALIDATION
// ==================================================

function validateRecordCounts(
  errors: string[]
): void {
  const expenseCount = DEFAULT_CATEGORIES.filter(
    (category) => category.type === 'expense'
  ).length;

  const incomeCount = DEFAULT_CATEGORIES.filter(
    (category) => category.type === 'income'
  ).length;

  if (expenseCount !== 18) {
    errors.push(
      `Expected 18 expense categories, found ${expenseCount}.`
    );
  }

  if (incomeCount !== 10) {
    errors.push(
      `Expected 10 income categories, found ${incomeCount}.`
    );
  }

  if (DEFAULT_CATEGORIES.length !== 28) {
    errors.push(
      'Expected exactly 28 default categories.'
    );
  }

  if (DEFAULT_ACCOUNTS.length !== 3) {
    errors.push(
      'Expected exactly 3 default accounts.'
    );
  }

  if (DEFAULT_SETTINGS.length !== 13) {
    errors.push(
      'Expected exactly 13 default settings.'
    );
  }

  if (DEFAULT_DATA_COUNTS.totalRecords !== 44) {
    errors.push(
      'Expected exactly 44 default records.'
    );
  }
}

// ==================================================
// MAIN DEFAULT DATA VALIDATION
// ==================================================

export function validateDefaultData():
  DefaultDataValidationReport {
  const errors: string[] = [];

  validateCategories(errors);

  validateAccounts(errors);

  validateSettings(errors);

  validateRecordCounts(errors);

  return {
    isValid: errors.length === 0,

    errors,

    expenseCategories:
      DEFAULT_CATEGORIES.filter(
        (category) => category.type === 'expense'
      ).length,

    incomeCategories:
      DEFAULT_CATEGORIES.filter(
        (category) => category.type === 'income'
      ).length,

    totalCategories:
      DEFAULT_CATEGORIES.length,

    accounts:
      DEFAULT_ACCOUNTS.length,

    settings:
      DEFAULT_SETTINGS.length,

    totalRecords:
      DEFAULT_DATA_COUNTS.totalRecords,
  };
}

// ==================================================
// ASSERT VALID DEFAULT DATA
// ==================================================

export function assertValidDefaultData(): void {
  const report = validateDefaultData();

  if (!report.isValid) {
    throw new Error(
      `Default data validation failed:\n${report.errors.join('\n')}`
    );
  }
}

// ==================================================
// DEVELOPMENT VALIDATION REPORT
// ==================================================

export function logDefaultDataValidation():
  DefaultDataValidationReport {
  const report = validateDefaultData();

  if (__DEV__) {
    console.log(
      '===== DEFAULT DATA VALIDATION ====='
    );

    console.log(
      'Expense categories:',
      report.expenseCategories
    );

    console.log(
      'Income categories:',
      report.incomeCategories
    );

    console.log(
      'Total categories:',
      report.totalCategories
    );

    console.log(
      'Default accounts:',
      report.accounts
    );

    console.log(
      'Default settings:',
      report.settings
    );

    console.log(
      'Total default records:',
      report.totalRecords
    );

    console.log(
      'Validation errors:',
      report.errors.length
    );

    for (const error of report.errors) {
      console.error(
        '[Default Validation]',
        error
      );
    }

    console.log(
      'Overall default data validation:',
      report.isValid ? 'PASSED' : 'FAILED'
    );

    console.log(
      '==================================='
    );
  }

  return report;
}