use crate::db::AppState;
use crate::error::AppError;

fn escape_sqlite_string(s: &str) -> String {
    s.replace('\'', "''")
}

/// Creates a clean, consistent backup of the active database using SQLite's
/// VACUUM INTO, which handles in-flight writes gracefully.
#[tauri::command]
pub async fn backup_database(
    state: tauri::State<'_, AppState>,
    path: String,
) -> Result<(), AppError> {
    if path.trim().is_empty() {
        return Err(AppError::Validation("Backup path is required.".into()));
    }

    // VACUUM INTO fails if the destination already exists — remove it first.
    if std::path::Path::new(&path).exists() {
        std::fs::remove_file(&path)
            .map_err(|e| AppError::Validation(format!("Could not overwrite existing file: {e}")))?;
    }

    let escaped = escape_sqlite_string(&path);
    sqlx::query(&format!("VACUUM INTO '{escaped}'"))
        .execute(&state.db)
        .await?;

    Ok(())
}

/// Replaces all data in the active database with the contents of a backup .db
/// file. Uses SQLite ATTACH + a single exclusive transaction so the operation
/// is atomic — on failure the original data is fully preserved.
#[tauri::command]
pub async fn load_backup_database(
    state: tauri::State<'_, AppState>,
    path: String,
) -> Result<(), AppError> {
    if path.trim().is_empty() {
        return Err(AppError::Validation("Backup path is required.".into()));
    }
    if !std::path::Path::new(&path).exists() {
        return Err(AppError::Validation("Selected file does not exist.".into()));
    }

    let escaped = escape_sqlite_string(&path);
    let mut conn = state.db.acquire().await?;

    // ATTACH must be outside a transaction
    sqlx::query(&format!("ATTACH DATABASE '{escaped}' AS backup"))
        .execute(&mut *conn)
        .await
        .map_err(|e| AppError::Validation(format!("Failed to open backup file: {e}")))?;

    // Atomic replacement inside an exclusive transaction
    let result: Result<(), sqlx::Error> = async {
        sqlx::query("BEGIN EXCLUSIVE").execute(&mut *conn).await?;
        sqlx::query("DELETE FROM main.earnings").execute(&mut *conn).await?;
        sqlx::query("INSERT INTO main.earnings SELECT * FROM backup.earnings")
            .execute(&mut *conn)
            .await?;
        sqlx::query("DELETE FROM main.expenses").execute(&mut *conn).await?;
        sqlx::query("INSERT INTO main.expenses SELECT * FROM backup.expenses")
            .execute(&mut *conn)
            .await?;
        sqlx::query("COMMIT").execute(&mut *conn).await?;
        Ok(())
    }
    .await;

    if let Err(e) = result {
        let _ = sqlx::query("ROLLBACK").execute(&mut *conn).await;
        let _ = sqlx::query("DETACH DATABASE backup").execute(&mut *conn).await;
        return Err(AppError::Validation(format!(
            "Restore failed — original data is intact. Detail: {e}"
        )));
    }

    sqlx::query("DETACH DATABASE backup")
        .execute(&mut *conn)
        .await?;

    Ok(())
}

/// Deletes all rows from earnings and expenses. Settings (e.g. currency) are
/// preserved because they are user preferences, not financial data.
#[tauri::command]
pub async fn reset_all_data(state: tauri::State<'_, AppState>) -> Result<(), AppError> {
    let mut tx = state.db.begin().await?;
    sqlx::query("DELETE FROM expenses").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM earnings").execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(())
}
