import { invoke } from "@tauri-apps/api/core";
import type { Earning, NewEarning, Expense, NewExpense, DashboardAnalytics } from "../types";

export const getEarnings = (from: string | null, to: string | null) =>
  invoke<Earning[]>("get_earnings", { from, to });

export const addEarning = (earning: NewEarning) =>
  invoke<Earning>("add_earning", { earning });

export const getExpenses = (from: string | null, to: string | null) =>
  invoke<Expense[]>("get_expenses", { from, to });

export const addExpense = (expense: NewExpense) =>
  invoke<Expense>("add_expense", { expense });

export const getDashboardAnalytics = () =>
  invoke<DashboardAnalytics>("get_dashboard_analytics");
