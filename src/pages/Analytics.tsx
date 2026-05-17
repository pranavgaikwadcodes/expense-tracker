import { useState, useEffect, useCallback, useMemo } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import BudgetBar from "../components/BudgetBar";
import { getEarnings, getExpenses } from "../lib/api";
import {
  getMonthBounds,
  getPresetRange,
  buildTrendData,
  fmtAmount,
  todayStr,
  type RangePreset,
} from "../lib/utils";
import { computeBudget, computeHealthScore, HEALTH_STYLE } from "../lib/budget";
import { useApp } from "../context/AppContext";
import type { Earning, Expense } from "../types";

// ── constants ─────────────────────────────────────────────────────────────────

interface BreakdownItem {
  key: string;
  label: string;
  badgeClass: string;
  barClass: string;
  total: number;
}

const BREAKDOWN_META: Record<string, { label: string; badgeClass: string; barClass: string }> = {
  need:                   { label: "Need",                     badgeClass: "bg-blue-100 text-blue-700",      barClass: "bg-blue-400" },
  want:                   { label: "Want",                     badgeClass: "bg-purple-100 text-purple-700",  barClass: "bg-purple-400" },
  investment:             { label: "Investment",               badgeClass: "bg-emerald-100 text-emerald-700",barClass: "bg-emerald-400" },
  subscription_essential: { label: "Subscription · Essential", badgeClass: "bg-sky-100 text-sky-700",        barClass: "bg-sky-400" },
  subscription_lifestyle: { label: "Subscription · Lifestyle", badgeClass: "bg-violet-100 text-violet-700", barClass: "bg-violet-400" },
  subscription:           { label: "Subscription",             badgeClass: "bg-amber-100 text-amber-700",    barClass: "bg-amber-400" },
  debt:                   { label: "Debt",                     badgeClass: "bg-orange-100 text-orange-700",  barClass: "bg-orange-400" },
  tax:                    { label: "Tax",                      badgeClass: "bg-slate-100 text-slate-600",    barClass: "bg-slate-400" },
};

const PRESETS: { key: RangePreset; label: string }[] = [
  { key: "this_week", label: "This Week" },
  { key: "last_week", label: "Last Week" },
  { key: "this_month", label: "This Month" },
  { key: "custom", label: "Custom" },
];

type ChartView = "both" | "expenses" | "earnings";

const CHART_VIEWS: { key: ChartView; label: string }[] = [
  { key: "both", label: "Combined" },
  { key: "expenses", label: "Expenses Only" },
  { key: "earnings", label: "Earnings Only" },
];

// ── chart tooltip ─────────────────────────────────────────────────────────────

function ChartTooltip({ active, payload, label, currency }: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
  currency: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-lg text-xs">
      <p className="mb-2 font-semibold text-gray-700">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="capitalize text-gray-600">{p.name}:</span>
          <span className="font-semibold text-gray-800">{fmtAmount(p.value, currency)}</span>
        </div>
      ))}
    </div>
  );
}

// ── component ─────────────────────────────────────────────────────────────────

export default function Analytics() {
  const { start: monthStart, end: monthEnd, label: monthLabel } = useMemo(getMonthBounds, []);
  const { refreshKey, currency } = useApp();

  const [preset, setPreset] = useState<RangePreset>("this_month");
  const [customFrom, setCustomFrom] = useState(monthStart);
  const [customTo, setCustomTo] = useState(todayStr());
  const [chartView, setChartView] = useState<ChartView>("both");

  const { from, to } = useMemo(() => {
    if (preset === "custom") return { from: customFrom, to: customTo };
    return getPresetRange(preset);
  }, [preset, customFrom, customTo]);

  const [earnings, setEarnings] = useState<Earning[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [monthEarnings, setMonthEarnings] = useState<Earning[]>([]);
  const [monthExpenses, setMonthExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [e, x, me, mx] = await Promise.all([
        getEarnings(from, to),
        getExpenses(from, to),
        getEarnings(monthStart, monthEnd),
        getExpenses(monthStart, monthEnd),
      ]);
      setEarnings(e);
      setExpenses(x);
      setMonthEarnings(me);
      setMonthExpenses(mx);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [from, to, monthStart, monthEnd, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  // ── derived data ─────────────────────────────────────────────────────────────

  const trendData = useMemo(
    () => buildTrendData(earnings, expenses, from, to),
    [earnings, expenses, from, to]
  );

  const xInterval = trendData.length <= 7 ? 0 : trendData.length <= 14 ? 1 : 3;

  const yFmt = (v: number) => {
    if (!Number.isFinite(v) || v === 0) return fmtAmount(0, currency).replace(/\d/g, "0");
    return v >= 1000
      ? `${fmtAmount(v / 1000, currency).replace(/\.00$/, "")}k`
      : fmtAmount(v, currency).replace(/\.00$/, "");
  };

  const byCategory = useMemo((): BreakdownItem[] => {
    const map: Record<string, number> = {};
    for (const e of expenses) {
      const key = e.category_type === "subscription" && e.subscription_type
        ? `subscription_${e.subscription_type}`
        : e.category_type;
      map[key] = (map[key] ?? 0) + e.amount;
    }
    return Object.entries(map)
      .map(([key, total]) => ({
        key,
        label: BREAKDOWN_META[key]?.label ?? key,
        badgeClass: BREAKDOWN_META[key]?.badgeClass ?? "bg-gray-100 text-gray-600",
        barClass: BREAKDOWN_META[key]?.barClass ?? "bg-gray-400",
        total,
      }))
      .sort((a, b) => b.total - a.total);
  }, [expenses]);

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  const monthBudget = computeBudget(monthEarnings, monthExpenses);
  const health = computeHealthScore(monthBudget);
  const hStyle = health ? HEALTH_STYLE[health.statusKey] : null;

  const isEmptyChart = trendData.every((p) => p.earnings === 0 && p.expenses === 0);

  return (
    <div className="p-8">
      {/* ── Header + range picker ── */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Analytics</h1>
          <p className="mt-1 text-sm text-gray-500">Trends and budget insights.</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-gray-200 bg-white">
            {PRESETS.map(({ key, label }) => (
              <button key={key} onClick={() => setPreset(key)}
                className={[
                  "px-3 py-1.5 text-xs font-medium transition-colors",
                  preset === key ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-50",
                ].join(" ")}>
                {label}
              </button>
            ))}
          </div>

          {preset === "custom" && (
            <div className="flex items-center gap-1.5">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs text-gray-700 focus:border-indigo-400 focus:outline-none" />
              <span className="text-xs text-gray-400">to</span>
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs text-gray-700 focus:border-indigo-400 focus:outline-none" />
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* ── Trend chart ── */}
      <div className="mb-5 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        {/* Chart header: legend + view toggle */}
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-semibold text-gray-700">Earnings vs. Expenses</h2>
            <div className="flex gap-3 text-xs text-gray-500">
              {(chartView === "both" || chartView === "expenses") && (
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-rose-400" />
                  Expenses
                </span>
              )}
              {(chartView === "both" || chartView === "earnings") && (
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-4 rounded bg-indigo-500" />
                  Earnings
                </span>
              )}
            </div>
          </div>

          {/* Chart view toggle */}
          <div className="flex overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
            {CHART_VIEWS.map(({ key, label }) => (
              <button key={key} onClick={() => setChartView(key)}
                className={[
                  "px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap",
                  chartView === key
                    ? "bg-white text-gray-800 shadow-sm"
                    : "text-gray-500 hover:text-gray-700",
                ].join(" ")}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <p className="text-sm text-gray-400">Loading…</p>
          </div>
        ) : isEmptyChart ? (
          <div className="flex h-48 items-center justify-center text-center">
            <div>
              <p className="text-sm font-medium text-gray-400">No data for this period</p>
              <p className="mt-1 text-xs text-gray-300">Try a different range.</p>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={210}>
            <ComposedChart data={trendData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#9ca3af" }}
                axisLine={false} tickLine={false} interval={xInterval} />
              <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false}
                tickLine={false} tickFormatter={yFmt} width={52} />
              <Tooltip content={<ChartTooltip currency={currency} />} />
              {(chartView === "both" || chartView === "expenses") && (
                <Bar dataKey="expenses" fill="#fb7185" radius={[3, 3, 0, 0]} maxBarSize={36} name="Expenses" />
              )}
              {(chartView === "both" || chartView === "earnings") && (
                <Line dataKey="earnings" type="monotone" stroke="#6366f1" strokeWidth={2}
                  dot={{ fill: "#6366f1", r: 2.5, strokeWidth: 0 }} activeDot={{ r: 4 }} name="Earnings" />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Bottom two columns: Health score | Category breakdown ── */}
      <div className="grid grid-cols-5 gap-4">
        {/* ── 50/30/20 health ── */}
        <div className="col-span-3 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-gray-700">50/30/20 Budget Health</h2>
              <p className="text-xs text-gray-400">{monthLabel} (current month)</p>
            </div>
            {health && hStyle ? (
              <div className="flex items-center gap-2">
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${hStyle.badge}`}>
                  {health.label}
                </span>
                <span className={`text-xl font-bold ${hStyle.scoreText}`}>{health.score}</span>
                <span className="text-xs text-gray-400">/ 100</span>
              </div>
            ) : (
              <span className="text-xs text-gray-400">
                {monthBudget.income === 0 ? "Add earnings to see score" : "—"}
              </span>
            )}
          </div>

          {monthBudget.income === 0 ? (
            <p className="py-4 text-center text-sm text-gray-400">
              Log earnings for {monthLabel} to compute your budget score.
            </p>
          ) : (
            <div className="space-y-4">
              <BudgetBar label="Needs" hint="Essentials, debt, tax & essential subscriptions · target ≤50%" actualPct={monthBudget.needsPct} targetPct={50} amount={monthBudget.needsAmt} />
              <BudgetBar label="Wants" hint="Discretionary & lifestyle subscriptions · target ≤30%" actualPct={monthBudget.wantsPct} targetPct={30} amount={monthBudget.wantsAmt} />
              <BudgetBar label="Investments" hint="Wealth-building & savings · target ≥20%" actualPct={monthBudget.investmentsPct} targetPct={20} amount={monthBudget.investmentsAmt} higherIsBetter />
            </div>
          )}

          {health?.alerts && health.alerts.length > 0 && (
            <ul className="mt-4 space-y-1.5 border-t border-gray-100 pt-4">
              {health.alerts.map((a) => (
                <li key={a} className="flex items-start gap-2 text-xs text-amber-700">
                  <span className="mt-0.5 shrink-0">⚠</span>
                  {a}
                </li>
              ))}
            </ul>
          )}
          {health?.alerts.length === 0 && monthBudget.income > 0 && (
            <p className="mt-4 border-t border-gray-100 pt-4 text-xs text-emerald-600">
              ✓ Your budget allocation is on track for {monthLabel}.
            </p>
          )}
        </div>

        {/* ── Expense breakdown for selected range ── */}
        <div className="col-span-2 rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-gray-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-gray-700">Expense Breakdown</h2>
            <p className="text-xs text-gray-400">Selected range</p>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-7 animate-pulse rounded bg-gray-100" />)}
            </div>
          ) : byCategory.length === 0 ? (
            <div className="flex items-center justify-center py-10">
              <p className="text-xs text-gray-400">No expenses in this period</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {byCategory.map(({ key, label, badgeClass, barClass, total }) => {
                const pct = totalExpenses > 0 ? (total / totalExpenses) * 100 : 0;
                return (
                  <li key={key} className="px-5 py-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass}`}>
                        {label}
                      </span>
                      <div className="text-right">
                        <span className="text-sm font-semibold text-gray-800">{fmtAmount(total, currency)}</span>
                        <span className="ml-1.5 text-xs text-gray-400">{pct.toFixed(0)}%</span>
                      </div>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
