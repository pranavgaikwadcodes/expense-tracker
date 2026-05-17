use sqlx::sqlite::SqliteConnectOptions;
use sqlx::SqlitePool;
use std::fs;
use tauri::Manager;

mod commands;
mod db;
mod error;
mod models;

use commands::{
    add_earning, add_expense, backup_database, delete_earning, delete_expense,
    get_dashboard_analytics, get_earnings, get_expenses, get_setting, load_backup_database,
    reset_all_data, set_setting, update_earning, update_expense,
};
use db::AppState;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            fs::create_dir_all(&app_data_dir)?;
            let db_path = app_data_dir.join("app.db");

            let pool = tauri::async_runtime::block_on(async {
                let opts = SqliteConnectOptions::new()
                    .filename(&db_path)
                    .create_if_missing(true);

                let pool = SqlitePool::connect_with(opts)
                    .await
                    .expect("Failed to open SQLite database");

                sqlx::migrate!("./migrations")
                    .run(&pool)
                    .await
                    .expect("Failed to run database migrations");

                pool
            });

            app.manage(AppState { db: pool });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            add_expense,
            update_expense,
            delete_expense,
            get_expenses,
            add_earning,
            update_earning,
            delete_earning,
            get_earnings,
            get_dashboard_analytics,
            get_setting,
            set_setting,
            backup_database,
            load_backup_database,
            reset_all_data,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
