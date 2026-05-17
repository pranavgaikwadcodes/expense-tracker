use crate::db::AppState;
use crate::error::AppError;
use crate::models::{CategoryBreakdown, DashboardAnalytics, SourceBreakdown};

/// Aggregates earnings and expenses for the current calendar month (local time).
#[tauri::command]
pub async fn get_dashboard_analytics(
    state: tauri::State<'_, AppState>,
) -> Result<DashboardAnalytics, AppError> {
    // SQLite 'localtime' modifier converts the UTC 'now' to the system's local
    // time zone, so month boundaries stay correct for users outside UTC.
    let month: String = sqlx::query_scalar(
        "SELECT strftime('%Y-%m', 'now', 'localtime')",
    )
    .fetch_one(&state.db)
    .await?;

    let total_earnings: f64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(amount), 0.0)
         FROM earnings
         WHERE strftime('%Y-%m', date) = strftime('%Y-%m', 'now', 'localtime')",
    )
    .fetch_one(&state.db)
    .await?;

    let total_expenses: f64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(amount), 0.0)
         FROM expenses
         WHERE strftime('%Y-%m', date) = strftime('%Y-%m', 'now', 'localtime')",
    )
    .fetch_one(&state.db)
    .await?;

    let expenses_by_category = sqlx::query_as::<_, CategoryBreakdown>(
        "SELECT category_type,
                COALESCE(SUM(amount), 0.0) AS total,
                COUNT(*)                   AS count
         FROM expenses
         WHERE strftime('%Y-%m', date) = strftime('%Y-%m', 'now', 'localtime')
         GROUP BY category_type
         ORDER BY total DESC",
    )
    .fetch_all(&state.db)
    .await?;

    let earnings_by_source = sqlx::query_as::<_, SourceBreakdown>(
        "SELECT source,
                COALESCE(SUM(amount), 0.0) AS total,
                COUNT(*)                   AS count
         FROM earnings
         WHERE strftime('%Y-%m', date) = strftime('%Y-%m', 'now', 'localtime')
         GROUP BY source
         ORDER BY total DESC",
    )
    .fetch_all(&state.db)
    .await?;

    Ok(DashboardAnalytics {
        month,
        total_earnings,
        total_expenses,
        net_balance: total_earnings - total_expenses,
        expenses_by_category,
        earnings_by_source,
    })
}
