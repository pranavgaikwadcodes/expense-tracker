use crate::db::AppState;
use crate::error::AppError;
use crate::models::{Earning, NewEarning};

fn validate_earning(earning: &NewEarning) -> Result<(), AppError> {
    if earning.amount <= 0.0 || !earning.amount.is_finite() {
        return Err(AppError::Validation("Amount must be greater than zero.".into()));
    }
    if earning.source.trim().is_empty() {
        return Err(AppError::Validation("Source is required.".into()));
    }
    let date = earning.date.trim();
    if date.len() != 10 || date.as_bytes()[4] != b'-' || date.as_bytes()[7] != b'-' {
        return Err(AppError::Validation("Date must be in YYYY-MM-DD format.".into()));
    }
    Ok(())
}

#[tauri::command]
pub async fn add_earning(
    state: tauri::State<'_, AppState>,
    earning: NewEarning,
) -> Result<Earning, AppError> {
    validate_earning(&earning)?;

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

#[tauri::command]
pub async fn update_earning(
    state: tauri::State<'_, AppState>,
    id: i64,
    earning: NewEarning,
) -> Result<Earning, AppError> {
    validate_earning(&earning)?;

    let row = sqlx::query_as::<_, Earning>(
        "UPDATE earnings
         SET amount = ?, source = ?, date = ?, category = ?, notes = ?
         WHERE id = ?
         RETURNING *",
    )
    .bind(earning.amount)
    .bind(&earning.source)
    .bind(&earning.date)
    .bind(&earning.category)
    .bind(&earning.notes)
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::Validation(format!("Earning {id} not found.")))?;

    Ok(row)
}

#[tauri::command]
pub async fn delete_earning(
    state: tauri::State<'_, AppState>,
    id: i64,
) -> Result<(), AppError> {
    sqlx::query("DELETE FROM earnings WHERE id = ?")
        .bind(id)
        .execute(&state.db)
        .await?;
    Ok(())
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
