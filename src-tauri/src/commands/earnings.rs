use crate::db::AppState;
use crate::error::AppError;
use crate::models::{Earning, NewEarning};

#[tauri::command]
pub async fn add_earning(
    state: tauri::State<'_, AppState>,
    earning: NewEarning,
) -> Result<Earning, AppError> {
    let row = sqlx::query_as::<_, Earning>(
        "INSERT INTO earnings (amount, source, date, category, notes)
         VALUES (?, ?, ?, ?, ?)
         RETURNING *",
    )
    .bind(earning.amount)
    .bind(&earning.source)
    .bind(&earning.date)
    .bind(&earning.category)
    .bind(&earning.notes)
    .fetch_one(&state.db)
    .await?;

    Ok(row)
}

/// Returns earnings ordered by date descending.
/// Both `from` and `to` are optional ISO-8601 date strings (YYYY-MM-DD).
#[tauri::command]
pub async fn get_earnings(
    state: tauri::State<'_, AppState>,
    from: Option<String>,
    to: Option<String>,
) -> Result<Vec<Earning>, AppError> {
    let rows = sqlx::query_as::<_, Earning>(
        "SELECT * FROM earnings
         WHERE (? IS NULL OR date >= ?)
           AND (? IS NULL OR date <= ?)
         ORDER BY date DESC",
    )
    .bind(from.as_deref())
    .bind(from.as_deref())
    .bind(to.as_deref())
    .bind(to.as_deref())
    .fetch_all(&state.db)
    .await?;

    Ok(rows)
}
