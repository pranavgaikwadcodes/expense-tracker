export interface Earning {
  id: number;
  amount: number;
  source: string;
  date: string;
  category: string | null;
  notes: string | null;
}

export interface NewEarning {
  amount: number;
  source: string;
  date: string;
  category: string | null;
  notes: string | null;
}

export type CategoryType =
  | "need"
  | "want"
  | "investment"
  | "subscription"
  | "debt"
  | "tax";

/** Only meaningful when category_type === "subscription". */
export type SubscriptionType = "essential" | "lifestyle";

export interface Expense {
  id: number;
  amount: number;
  date: string;
  category_type: CategoryType;
  custom_category: string | null;
  notes: string | null;
  is_recurring: boolean;
  frequency: string | null;
  subscription_type: SubscriptionType | null;
}

export interface NewExpense {
  amount: number;
  date: string;
  category_type: string;
  custom_category: string | null;
  notes: string | null;
  is_recurring: boolean;
  frequency: string | null;
  subscription_type: string | null;
}

export interface CategoryBreakdown {
  category_type: string;
  total: number;
  count: number;
}

export interface SourceBreakdown {
  source: string;
  total: number;
  count: number;
}

export interface DashboardAnalytics {
  month: string;
  total_earnings: number;
  total_expenses: number;
  net_balance: number;
  expenses_by_category: CategoryBreakdown[];
  earnings_by_source: SourceBreakdown[];
}
