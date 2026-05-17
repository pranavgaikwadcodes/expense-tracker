use crate::db::AppState;
use crate::error::AppError;
use crate::models::{Expense, NewExpense};

#[tauri::command]
pub async fn add_expense(
    state: tauri::State<'_, AppState>,
    expense: NewExpense,
) -> Result<Expense, AppError> {
    let row = sqlx::query_as::<_, Expense>(
        "INSERT INTO expenses
             (amount, date, category_type, custom_category, notes, is_recurring, frequency)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         RETURNING *",
    )
    .bind(expense.amount)
    .bind(&expense.date)
    .bind(&expense.category_type)
    .bind(&expense.custom_category)
    .bind(&expense.notes)
    .bind(expense.is_recurring)
    .bind(&expense.frequency)
    .fetch_one(&state.db)
    .await?;

    Ok(row)
}

/// Returns expenses ordered by date descending.
/// Both `from` and `to` are optional ISO-8601 date strings (YYYY-MM-DD).
#[tauri::command]
pub async fn get_expenses(
    state: tauri::State<'_, AppState>,
    from: Option<String>,
    to: Option<String>,
) -> Result<Vec<Expense>, AppError> {
    // Binding Option<&str> twice per filter lets SQLite's "? IS NULL" pattern
    // skip the predicate entirely when no value is supplied.
    let rows = sqlx::query_as::<_, Expense>(
        "SELECT * FROM expenses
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
