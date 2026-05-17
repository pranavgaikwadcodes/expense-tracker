import { useState, useEffect, useMemo } from "react";
import { Plus, TrendingUp, Receipt, AlertTriangle, CheckCircle } from "lucide-react";
import BudgetBar from "../components/BudgetBar";
import { getEarnings, getExpenses } from "../lib/api";
import { getMonthBounds, fmtDate, fmtAmount } from "../lib/utils";
import { computeBudget, computeHealthScore, HEALTH_STYLE } from "../lib/budget";
import { useApp } from "../context/AppContext";
import type { View } from "../App";
import type { Earning, Expense } from "../types";

interface Props {
  onNavigate: (view: View) => void;
}

// ── recent-activity helpers ───────────────────────────────────────────────────

interface ActivityRow {
  key: string;
  date: string;
  description: string;
  sub: string;
  amount: number;
  positive: boolean;
}

function mergeActivity(earnings: Earning[], expenses: Expense[]): ActivityRow[] {
  const rows: ActivityRow[] = [
    ...earnings.map((e) => ({
      key: `e-${e.id}`,
      date: e.date,
      description: e.source,
      sub: e.category ?? "Earning",
      amount: e.amount,
      positive: true,
    })),
    ...expenses.map((e) => ({
      key: `x-${e.id}`,
      date: e.date,
      description: e.custom_category ?? e.category_type,
      sub: e.category_type.charAt(0).toUpperCase() + e.category_type.slice(1),
      amount: e.amount,
      positive: false,
    })),
  ];
  return rows.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
}

// ── component ─────────────────────────────────────────────────────────────────

export default function Dashboard({ onNavigate }: Props) {
  const { start: monthStart, end: monthEnd, label: monthLabel } = useMemo(getMonthBounds, []);
  const { refreshKey, currency } = useApp();

  const [earnings, setEarnings] = useState<Earning[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([getEarnings(monthStart, monthEnd), getExpenses(monthStart, monthEnd)])
      .then(([e, x]) => {
        setEarnings(e);
        setExpenses(x);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [monthStart, monthEnd, refreshKey]);

  const budget = computeBudget(earnings, expenses);
  const health = computeHealthScore(budget);
  const activity = mergeActivity(earnings, expenses);
  const style = health ? HEALTH_STYLE[health.statusKey] : null;

  const totalEarnings = budget.income;
  const totalExpenses = budget.totalExpenses;
  const netBalance = budget.netBalance;

  return (
    <div className="p-8">
      {/* ── Header ── */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Overview</h1>
          <p className="mt-0.5 text-sm text-gray-500">{monthLabel}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onNavigate("earnings")}
            className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors shadow-sm"
          >
            <TrendingUp size={14} />
            Add Earning
          </button>
          <button
            onClick={() => onNavigate("expenses")}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors shadow-sm"
          >
            <Plus size={14} />
            Log Expense
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* ── Stat cards ── */}
      <div className="mb-5 grid grid-cols-3 gap-4">
        {[
          { label: "Earnings", value: totalEarnings, color: "text-emerald-600", sub: "income this month" },
          { label: "Expenses", value: totalExpenses, color: "text-rose-600", sub: "spent this month" },
          {
            label: "Net Balance",
            value: netBalance,
            color: netBalance >= 0 ? "text-indigo-600" : "text-red-600",
            sub: netBalance >= 0 ? "surplus" : "deficit",
          },
        ].map(({ label, value, color, sub }) => (
          <div
            key={label}
            className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p>
            <p className={`mt-2 text-2xl font-bold ${color} ${loading ? "opacity-30" : ""}`}>
              {loading ? "—" : fmtAmount(value, currency)}
            </p>
            <p className="mt-0.5 text-xs text-gray-400">{sub}</p>
          </div>
        ))}
      </div>

      {/* ── Two-column row: Health score + Recent activity ── */}
      <div className="grid grid-cols-5 gap-4">
        {/* ── Financial health ── */}
        <div className="col-span-3 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-700">Financial Health · 50/30/20</h2>
            {health && style ? (
              <div className="flex items-center gap-2">
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}>
                  {health.label}
                </span>
                <span className={`text-lg font-bold ${style.scoreText}`}>{health.score}</span>
                <span className="text-xs text-gray-400">/ 100</span>
              </div>
            ) : (
              <span className="text-xs text-gray-400">Add data to see your score</span>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-8 animate-pulse rounded bg-gray-100" />
              ))}
            </div>
          ) : budget.income === 0 ? (
            <p className="py-4 text-center text-sm text-gray-400">
              Log earnings first to see your budget breakdown.
            </p>
          ) : (
            <div className="space-y-4">
              <BudgetBar
                label="Needs"
                hint="Essentials, debt, tax & essential subscriptions · target ≤50%"
                actualPct={budget.needsPct}
                targetPct={50}
                amount={budget.needsAmt}
              />
              <BudgetBar
                label="Wants"
                hint="Discretionary & lifestyle subscriptions · target ≤30%"
                actualPct={budget.wantsPct}
                targetPct={30}
                amount={budget.wantsAmt}
              />
              <BudgetBar
                label="Investments"
                hint="Wealth-building & savings · target ≥20%"
                actualPct={budget.investmentsPct}
                targetPct={20}
                amount={budget.investmentsAmt}
                higherIsBetter
              />
            </div>
          )}

          {health && health.alerts.length > 0 && (
            <div className="mt-4 space-y-1.5 border-t border-gray-100 pt-4">
              {health.alerts.map((a) => (
                <div key={a} className="flex items-start gap-2 text-xs text-amber-700">
                  <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                  {a}
                </div>
              ))}
            </div>
          )}
          {health && health.alerts.length === 0 && budget.income > 0 && (
            <div className="mt-4 flex items-center gap-2 border-t border-gray-100 pt-4 text-xs text-emerald-600">
              <CheckCircle size={12} className="shrink-0" />
              Your budget allocation is on track.
            </div>
          )}
        </div>

        {/* ── Recent activity ── */}
        <div className="col-span-2 rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-gray-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-gray-700">Recent Activity</h2>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-6 animate-pulse rounded bg-gray-100" />
              ))}
            </div>
          ) : activity.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Receipt size={20} className="mb-2 text-gray-300" />
              <p className="text-xs text-gray-400">No activity this month</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {activity.map((row) => (
                <li key={row.key} className="flex items-center justify-between px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-800">{row.description}</p>
                    <p className="text-xs text-gray-400">
                      {fmtDate(row.date)} · {row.sub}
                    </p>
                  </div>
                  <span
                    className={`ml-3 shrink-0 text-sm font-semibold ${
                      row.positive ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {row.positive ? "+" : "−"}
                    {fmtAmount(row.amount, currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
