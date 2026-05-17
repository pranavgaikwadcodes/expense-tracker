import { invoke } from "@tauri-apps/api/core";
import type { Earning, NewEarning, Expense, NewExpense, DashboardAnalytics } from "../types";

// ── Earnings ──────────────────────────────────────────────────────────────────

export const getEarnings = (from: string | null, to: string | null) =>
  invoke<Earning[]>("get_earnings", { from, to });

export const addEarning = (earning: NewEarning) =>
  invoke<Earning>("add_earning", { earning });

export const updateEarning = (id: number, earning: NewEarning) =>
  invoke<Earning>("update_earning", { id, earning });

export const deleteEarning = (id: number) =>
  invoke<void>("delete_earning", { id });

// ── Expenses ──────────────────────────────────────────────────────────────────

export const getExpenses = (from: string | null, to: string | null) =>
  invoke<Expense[]>("get_expenses", { from, to });

export const addExpense = (expense: NewExpense) =>
  invoke<Expense>("add_expense", { expense });

export const updateExpense = (id: number, expense: NewExpense) =>
  invoke<Expense>("update_expense", { id, expense });

export const deleteExpense = (id: number) =>
  invoke<void>("delete_expense", { id });

// ── Analytics ─────────────────────────────────────────────────────────────────

export const getDashboardAnalytics = () =>
  invoke<DashboardAnalytics>("get_dashboard_analytics");

// ── Settings ──────────────────────────────────────────────────────────────────

export const getSetting = (key: string) =>
  invoke<string | null>("get_setting", { key });

export const setSetting = (key: string, value: string) =>
  invoke<void>("set_setting", { key, value });

// ── Data management ───────────────────────────────────────────────────────────

export const backupDatabase = (path: string) =>
  invoke<void>("backup_database", { path });

export const loadBackupDatabase = (path: string) =>
  invoke<void>("load_backup_database", { path });

export const resetAllData = () =>
  invoke<void>("reset_all_data");
