// Budget Tracker - Default Financial Data

import type { Account, Category } from '@/types/finance';

import type { SettingValueType } from '@/types/database';

import {
    DEFAULT_CURRENCY,
    DEFAULT_LOCALE,
    SETTING_KEYS,
} from './config';

import type { SettingKey } from './config';

// ==================================================
// DEFAULT DATA TYPES
// ==================================================

export type DefaultCategory = Omit<
  Category,
  'created_at' | 'updated_at'
>;

export type DefaultAccount = Omit<
  Account,
  'created_at' | 'updated_at'
>;

export interface DefaultSetting {
  key: SettingKey;
  value: string;
  value_type: SettingValueType;
}

// ==================================================
// DEFAULT ACCOUNT IDENTIFIERS
// ==================================================

export const DEFAULT_ACCOUNT_IDS = Object.freeze({
  CASH: 'default-account-cash',

  BANK: 'default-account-bank',

  WALLET: 'default-account-wallet',
} as const);

// ==================================================
// DEFAULT EXPENSE CATEGORIES
// ==================================================

export const DEFAULT_EXPENSE_CATEGORIES:
  readonly DefaultCategory[] = [

  {
    id: 'default-expense-food',
    name: 'Food & Dining',
    type: 'expense',
    icon: 'restaurant-outline',
    color: '#EA580C',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-groceries',
    name: 'Groceries',
    type: 'expense',
    icon: 'basket-outline',
    color: '#16A34A',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-transport',
    name: 'Transport',
    type: 'expense',
    icon: 'bus-outline',
    color: '#2563EB',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-shopping',
    name: 'Shopping',
    type: 'expense',
    icon: 'bag-handle-outline',
    color: '#DB2777',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-entertainment',
    name: 'Entertainment',
    type: 'expense',
    icon: 'film-outline',
    color: '#9333EA',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-education',
    name: 'Education',
    type: 'expense',
    icon: 'school-outline',
    color: '#4F46E5',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-healthcare',
    name: 'Healthcare',
    type: 'expense',
    icon: 'medkit-outline',
    color: '#DC2626',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-housing',
    name: 'Rent & Housing',
    type: 'expense',
    icon: 'home-outline',
    color: '#0D9488',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-utilities',
    name: 'Bills & Utilities',
    type: 'expense',
    icon: 'flash-outline',
    color: '#D97706',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-subscriptions',
    name: 'Subscriptions',
    type: 'expense',
    icon: 'repeat-outline',
    color: '#7C3AED',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-travel',
    name: 'Travel',
    type: 'expense',
    icon: 'airplane-outline',
    color: '#0284C7',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-personal-care',
    name: 'Personal Care',
    type: 'expense',
    icon: 'sparkles-outline',
    color: '#EC4899',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-fitness',
    name: 'Fitness',
    type: 'expense',
    icon: 'barbell-outline',
    color: '#059669',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-gifts',
    name: 'Gifts & Donations',
    type: 'expense',
    icon: 'gift-outline',
    color: '#E11D48',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-loans',
    name: 'EMI & Loans',
    type: 'expense',
    icon: 'cash-outline',
    color: '#475569',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-insurance',
    name: 'Insurance',
    type: 'expense',
    icon: 'shield-checkmark-outline',
    color: '#0369A1',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-mobile-internet',
    name: 'Mobile & Internet',
    type: 'expense',
    icon: 'wifi-outline',
    color: '#0891B2',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-expense-other',
    name: 'Other Expenses',
    type: 'expense',
    icon: 'ellipsis-horizontal-outline',
    color: '#64748B',
    is_default: true,
    is_archived: false,
  },
];

// ==================================================
// DEFAULT INCOME CATEGORIES
// ==================================================

export const DEFAULT_INCOME_CATEGORIES:
  readonly DefaultCategory[] = [

  {
    id: 'default-income-salary',
    name: 'Salary',
    type: 'income',
    icon: 'briefcase-outline',
    color: '#16A34A',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-income-freelancing',
    name: 'Freelancing',
    type: 'income',
    icon: 'laptop-outline',
    color: '#0D9488',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-income-business',
    name: 'Business',
    type: 'income',
    icon: 'storefront-outline',
    color: '#2563EB',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-income-allowance',
    name: 'Allowance',
    type: 'income',
    icon: 'wallet-outline',
    color: '#059669',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-income-scholarship',
    name: 'Scholarship',
    type: 'income',
    icon: 'school-outline',
    color: '#4F46E5',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-income-investments',
    name: 'Investment Returns',
    type: 'income',
    icon: 'trending-up-outline',
    color: '#087F5B',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-income-gifts',
    name: 'Gifts',
    type: 'income',
    icon: 'gift-outline',
    color: '#DB2777',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-income-refunds',
    name: 'Refunds',
    type: 'income',
    icon: 'return-down-back-outline',
    color: '#0891B2',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-income-rental',
    name: 'Rental Income',
    type: 'income',
    icon: 'home-outline',
    color: '#7C3AED',
    is_default: true,
    is_archived: false,
  },

  {
    id: 'default-income-other',
    name: 'Other Income',
    type: 'income',
    icon: 'ellipsis-horizontal-outline',
    color: '#64748B',
    is_default: true,
    is_archived: false,
  },
];

// ==================================================
// COMBINED DEFAULT CATEGORIES
// ==================================================

export const DEFAULT_CATEGORIES:
  readonly DefaultCategory[] = [

  ...DEFAULT_EXPENSE_CATEGORIES,

  ...DEFAULT_INCOME_CATEGORIES,
];

// ==================================================
// DEFAULT FINANCIAL ACCOUNTS
// ==================================================

export const DEFAULT_ACCOUNTS:
  readonly DefaultAccount[] = [

  {
    id: DEFAULT_ACCOUNT_IDS.CASH,
    name: 'Cash',
    type: 'cash',
    opening_balance_minor: 0,
    currency: DEFAULT_CURRENCY,
    icon: 'cash-outline',
    color: '#16A34A',
    is_archived: false,
  },

  {
    id: DEFAULT_ACCOUNT_IDS.BANK,
    name: 'Bank Account',
    type: 'bank',
    opening_balance_minor: 0,
    currency: DEFAULT_CURRENCY,
    icon: 'business-outline',
    color: '#2563EB',
    is_archived: false,
  },

  {
    id: DEFAULT_ACCOUNT_IDS.WALLET,
    name: 'Digital Wallet',
    type: 'wallet',
    opening_balance_minor: 0,
    currency: DEFAULT_CURRENCY,
    icon: 'wallet-outline',
    color: '#7C3AED',
    is_archived: false,
  },
];

// ==================================================
// DEFAULT APPLICATION SETTINGS
// ==================================================

export const DEFAULT_SETTINGS:
  readonly DefaultSetting[] = [

  {
    key: SETTING_KEYS.THEME_MODE,
    value: 'system',
    value_type: 'string',
  },

  {
    key: SETTING_KEYS.CURRENCY,
    value: DEFAULT_CURRENCY,
    value_type: 'string',
  },

  {
    key: SETTING_KEYS.LOCALE,
    value: DEFAULT_LOCALE,
    value_type: 'string',
  },

  {
    key: SETTING_KEYS.ONBOARDING_COMPLETED,
    value: 'false',
    value_type: 'boolean',
  },

  {
    key: SETTING_KEYS.DEFAULT_ACCOUNT_ID,
    value: DEFAULT_ACCOUNT_IDS.CASH,
    value_type: 'string',
  },

  {
    key: SETTING_KEYS.MONTHLY_INCOME_MINOR,
    value: '0',
    value_type: 'number',
  },

  {
    key: SETTING_KEYS.WORKING_HOURS_PER_MONTH,
    value: 'null',
    value_type: 'json',
  },

  {
    key: SETTING_KEYS.NOTIFICATIONS_ENABLED,
    value: 'false',
    value_type: 'boolean',
  },

  {
    key: SETTING_KEYS.BUDGET_ALERTS_ENABLED,
    value: 'true',
    value_type: 'boolean',
  },

  {
    key: SETTING_KEYS.PAYMENT_REMINDERS_ENABLED,
    value: 'true',
    value_type: 'boolean',
  },

  {
    key: SETTING_KEYS.APP_LOCK_ENABLED,
    value: 'false',
    value_type: 'boolean',
  },

  {
    key: SETTING_KEYS.BIOMETRIC_ENABLED,
    value: 'false',
    value_type: 'boolean',
  },

  {
    key: SETTING_KEYS.LAST_BACKUP_AT,
    value: 'null',
    value_type: 'json',
  },
];

// ==================================================
// DEFAULT DATA STATISTICS
// ==================================================

export const DEFAULT_DATA_COUNTS = Object.freeze({
  expenseCategories: DEFAULT_EXPENSE_CATEGORIES.length,

  incomeCategories: DEFAULT_INCOME_CATEGORIES.length,

  totalCategories: DEFAULT_CATEGORIES.length,

  accounts: DEFAULT_ACCOUNTS.length,

  settings: DEFAULT_SETTINGS.length,

  totalRecords:
    DEFAULT_CATEGORIES.length +
    DEFAULT_ACCOUNTS.length +
    DEFAULT_SETTINGS.length,
});