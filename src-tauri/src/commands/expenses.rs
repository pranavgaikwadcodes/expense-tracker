use crate::db::AppState;
use crate::error::AppError;
use crate::models::{Expense, NewExpense};

const VALID_TYPES: &[&str] = &["need", "want", "investment", "subscription", "debt", "tax"];

fn validate_expense(expense: &NewExpense) -> Result<(), AppError> {
    if expense.amount <= 0.0 || !expense.amount.is_finite() {
        return Err(AppError::Validation("Amount must be greater than zero.".into()));
    }
    let date = expense.date.trim();
    if date.len() != 10 || date.as_bytes()[4] != b'-' || date.as_bytes()[7] != b'-' {
        return Err(AppError::Validation("Date must be in YYYY-MM-DD format.".into()));
    }
    if !VALID_TYPES.contains(&expense.category_type.as_str()) {
        return Err(AppError::Validation("Invalid expense type.".into()));
    }
    if expense.category_type == "subscription" {
        match expense.subscription_type.as_deref() {
            Some("essential") | Some("lifestyle") => {}
            _ => {
                return Err(AppError::Validation(
                    "Subscription type is required for subscription expenses.".into(),
                ))
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn add_expense(
    state: tauri::State<'_, AppState>,
    expense: NewExpense,
) -> Result<Expense, AppError> {
    validate_expense(&expense)?;

    let row = sqlx::query_as::<_, Expense>(
        "INSERT INTO expenses
             (amount, date, category_type, custom_category, notes,
              is_recurring, frequency, subscription_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         RETURNING *",
    )
    .bind(expense.amount)
    .bind(&expense.date)
    .bind(&expense.category_type)
    .bind(&expense.custom_category)
    .bind(&expense.notes)
    .bind(expense.is_recurring)
    .bind(&expense.frequency)
    .bind(&expense.subscription_type)
    .fetch_one(&state.db)
    .await?;

    Ok(row)
}

#[tauri::command]
pub async fn update_expense(
    state: tauri::State<'_, AppState>,
    id: i64,
    expense: NewExpense,
) -> Result<Expense, AppError> {
    validate_expense(&expense)?;

    let row = sqlx::query_as::<_, Expense>(
        "UPDATE expenses
         SET amount = ?, date = ?, category_type = ?, custom_category = ?,
             notes = ?, is_recurring = ?, frequency = ?, subscription_type = ?
         WHERE id = ?
         RETURNING *",
    )
    .bind(expense.amount)
    .bind(&expense.date)
    .bind(&expense.category_type)
    .bind(&expense.custom_category)
    .bind(&expense.notes)
    .bind(expense.is_recurring)
    .bind(&expense.frequency)
    .bind(&expense.subscription_type)
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::Validation(format!("Expense {id} not found.")))?;

    Ok(row)
}

#[tauri::command]
pub async fn delete_expense(
    state: tauri::State<'_, AppState>,
    id: i64,
) -> Result<(), AppError> {
    sqlx::query("DELETE FROM expenses WHERE id = ?")
        .bind(id)
        .execute(&state.db)
        .await?;
    Ok(())
}

/// Returns expenses ordered by date descending.
/// Both `from` and `to` are optional ISO-8601 date strings (YYYY-MM-DD).
#[tauri::command]
pub async fn get_expenses(
    state: tauri::State<'_, AppState>,
    from: Option<String>,
    to: Option<String>,
) -> Result<Vec<Expense>, AppError> {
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
