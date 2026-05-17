use serde::{Deserialize, Serialize};

// ── Expenses ──────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Expense {
    pub id: i64,
    pub amount: f64,
    pub date: String,
    pub category_type: String,
    pub custom_category: Option<String>,
    pub notes: Option<String>,
    pub is_recurring: bool,
    pub frequency: Option<String>,
    /// Only set when `category_type` is "subscription".
    /// "essential" → counted in the Needs (50 %) bucket.
    /// "lifestyle"  → counted in the Wants (30 %) bucket.
    pub subscription_type: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct NewExpense {
    pub amount: f64,
    pub date: String,
    pub category_type: String,
    pub custom_category: Option<String>,
    pub notes: Option<String>,
    pub is_recurring: bool,
    pub frequency: Option<String>,
    pub subscription_type: Option<String>,
}

// ── Earnings ──────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Earning {
    pub id: i64,
    pub amount: f64,
    pub source: String,
    pub date: String,
    pub category: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct NewEarning {
    pub amount: f64,
    pub source: String,
    pub date: String,
    pub category: Option<String>,
    pub notes: Option<String>,
}

// ── Analytics ─────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct CategoryBreakdown {
    pub category_type: String,
    pub total: f64,
    pub count: i64,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct SourceBreakdown {
    pub source: String,
    pub total: f64,
    pub count: i64,
}

#[derive(Debug, Serialize)]
pub struct DashboardAnalytics {
    /// Current month in YYYY-MM format (local time).
    pub month: String,
    pub total_earnings: f64,
    pub total_expenses: f64,
    /// Earnings minus expenses for the month.
    pub net_balance: f64,
    pub expenses_by_category: Vec<CategoryBreakdown>,
    pub earnings_by_source: Vec<SourceBreakdown>,
}
