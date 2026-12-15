// Budget Tracker - Financial Data Models

// ==================================================
// COMMON TYPES
// ==================================================

export type EntityId = string;

export type MoneyMinor = number;

export type CurrencyCode = 'INR';

export type Timestamp = number;

export type LocalDate = string;

export interface BaseEntity {
  id: EntityId;
  created_at: Timestamp;
  updated_at: Timestamp;
}

// ==================================================
// ACCOUNT TYPES
// ==================================================

export type AccountType =
  | 'cash'
  | 'bank'
  | 'wallet'
  | 'credit_card'
  | 'other';

export interface Account extends BaseEntity {
  name: string;
  type: AccountType;
  opening_balance_minor: MoneyMinor;
  currency: CurrencyCode;
  icon: string;
  color: string;
  is_archived: boolean;
}

export interface AccountWithBalance extends Account {
  balance_minor: MoneyMinor;
}

export type CreateAccountInput = Omit<
  Account,
  'id' | 'created_at' | 'updated_at'
>;

export type UpdateAccountInput = Partial<
  Omit<CreateAccountInput, 'currency'>
>;

// ==================================================
// CATEGORY TYPES
// ==================================================

export type TransactionType =
  | 'income'
  | 'expense';

export interface Category extends BaseEntity {
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  is_default: boolean;
  is_archived: boolean;
}

export type CreateCategoryInput = Omit<
  Category,
  'id' | 'created_at' | 'updated_at'
>;

export type UpdateCategoryInput = Partial<
  Omit<CreateCategoryInput, 'type' | 'is_default'>
>;

// ==================================================
// PAYMENT METHODS
// ==================================================

export type PaymentMethod =
  | 'cash'
  | 'upi'
  | 'debit_card'
  | 'credit_card'
  | 'bank_transfer'
  | 'wallet'
  | 'cheque'
  | 'other';

// ==================================================
// TRANSACTION MOODS
// ==================================================

export type TransactionMood =
  | 'happy'
  | 'sad'
  | 'stressed'
  | 'excited'
  | 'bored'
  | 'neutral';

// ==================================================
// TRANSACTION TYPES
// ==================================================

export interface Transaction extends BaseEntity {
  account_id: EntityId;
  category_id: EntityId;
  type: TransactionType;
  amount_minor: MoneyMinor;
  currency: CurrencyCode;
  title: string;
  note: string | null;
  payment_method: PaymentMethod;
  transaction_date: LocalDate;
  mood: TransactionMood | null;
  recurring_transaction_id: EntityId | null;
}

export type CreateTransactionInput = Omit<
  Transaction,
  'id' | 'created_at' | 'updated_at'
>;

export type UpdateTransactionInput = Partial<
  Omit<CreateTransactionInput, 'currency'>
>;

export interface TransactionWithDetails
  extends Transaction {
  account_name: string;
  category_name: string;
  category_icon: string;
  category_color: string;
}

// ==================================================
// TRANSACTION FILTERS
// ==================================================

export type TransactionSortBy =
  | 'date'
  | 'amount'
  | 'title'
  | 'created_at';

export type SortOrder = 'asc' | 'desc';

export interface TransactionFilters {
  search?: string;
  type?: TransactionType;
  account_id?: EntityId;
  category_id?: EntityId;
  payment_method?: PaymentMethod;
  mood?: TransactionMood;
  start_date?: LocalDate;
  end_date?: LocalDate;
  minimum_amount_minor?: MoneyMinor;
  maximum_amount_minor?: MoneyMinor;
  sort_by?: TransactionSortBy;
  sort_order?: SortOrder;
  limit?: number;
  offset?: number;
}

// ==================================================
// TRANSFER TYPES
// ==================================================

export interface Transfer extends BaseEntity {
  from_account_id: EntityId;
  to_account_id: EntityId;
  amount_minor: MoneyMinor;
  currency: CurrencyCode;
  note: string | null;
  transfer_date: LocalDate;
}

export type CreateTransferInput = Omit<
  Transfer,
  'id' | 'created_at' | 'updated_at'
>;

export type UpdateTransferInput = Partial<
  Omit<CreateTransferInput, 'currency'>
>;

// ==================================================
// BUDGET TYPES
// ==================================================

export interface Budget extends BaseEntity {
  category_id: EntityId | null;
  name: string;
  limit_minor: MoneyMinor;
  currency: CurrencyCode;
  period_start: LocalDate;
  period_end: LocalDate;
  alert_threshold: number;
  is_active: boolean;
}

export type CreateBudgetInput = Omit<
  Budget,
  'id' | 'created_at' | 'updated_at'
>;

export type UpdateBudgetInput = Partial<
  Omit<CreateBudgetInput, 'currency'>
>;

export type BudgetStatus =
  | 'safe'
  | 'warning'
  | 'limit_reached'
  | 'exceeded';

export interface BudgetWithUsage extends Budget {
  spent_minor: MoneyMinor;
  remaining_minor: MoneyMinor;
  usage_percentage: number;
  status: BudgetStatus;
}

// ==================================================
// FINANCIAL SUMMARY
// ==================================================

export interface FinancialSummary {
  total_balance_minor: MoneyMinor;
  total_income_minor: MoneyMinor;
  total_expenses_minor: MoneyMinor;
  net_cash_flow_minor: MoneyMinor;
  transaction_count: number;
  currency: CurrencyCode;
}

// ==================================================
// CATEGORY SPENDING SUMMARY
// ==================================================

export interface CategorySpendingSummary {
  category_id: EntityId;
  category_name: string;
  category_icon: string;
  category_color: string;
  total_amount_minor: MoneyMinor;
  transaction_count: number;
  percentage: number;
}

// ==================================================
// DATE RANGE
// ==================================================

export interface DateRange {
  start_date: LocalDate;
  end_date: LocalDate;
}

export type FinancialPeriod =
  | 'week'
  | 'month'
  | 'year'
  | 'all_time';