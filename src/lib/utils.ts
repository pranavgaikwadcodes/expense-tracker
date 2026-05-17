import type { Earning, Expense } from "../types";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function dateToStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Returns YYYY-MM-DD for today in local time. */
export function todayStr(): string {
  return dateToStr(new Date());
}

/** First day, last day, and display label for the current calendar month. */
export function getMonthBounds(): { start: string; end: string; label: string } {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth();
  const start = `${y}-${pad(m + 1)}-01`;
  const lastDay = new Date(y, m + 1, 0).getDate();
  const end = `${y}-${pad(m + 1)}-${pad(lastDay)}`;
  const label = d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return { start, end, label };
}

export type RangePreset = "this_week" | "last_week" | "this_month" | "custom";

/** Returns {from, to} date strings for a named preset. */
export function getPresetRange(preset: RangePreset): { from: string; to: string } {
  const today = new Date();
  const dow = today.getDay(); // 0 = Sunday
  const daysFromMon = dow === 0 ? 6 : dow - 1;

  if (preset === "this_week") {
    const mon = new Date(today);
    mon.setDate(today.getDate() - daysFromMon);
    return { from: dateToStr(mon), to: dateToStr(today) };
  }
  if (preset === "last_week") {
    const thisMon = new Date(today);
    thisMon.setDate(today.getDate() - daysFromMon);
    const lastMon = new Date(thisMon);
    lastMon.setDate(thisMon.getDate() - 7);
    const lastSun = new Date(thisMon);
    lastSun.setDate(thisMon.getDate() - 1);
    return { from: dateToStr(lastMon), to: dateToStr(lastSun) };
  }
  if (preset === "this_month") {
    const { start, end } = getMonthBounds();
    return { from: start, to: end };
  }
  // "custom" — caller supplies own from/to
  return { from: dateToStr(today), to: dateToStr(today) };
}

/** Parses a YYYY-MM-DD string as local midnight to avoid UTC-offset day drift. */
export function fmtDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Symbols for quick display in form inputs. Populated for the most common codes. */
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$", EUR: "€", GBP: "£", INR: "₹", JPY: "¥",
  CAD: "CA$", AUD: "A$", CHF: "Fr", CNY: "¥", MXN: "MX$",
  BRL: "R$", SGD: "S$",
};

export function currencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency] ?? currency;
}

export function fmtAmount(n: number, currency = "USD"): string {
  const safe = Number.isFinite(n) ? n : 0;
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(safe);
}

// ── Trend data ────────────────────────────────────────────────────────────────

export interface TrendPoint {
  date: string;
  label: string;
  earnings: number;
  expenses: number;
}

/**
 * Merges raw earnings and expenses lists into daily data points spanning
 * every calendar date in [from, to], suitable for recharts.
 */
export function buildTrendData(
  earnings: Earning[],
  expenses: Expense[],
  from: string,
  to: string,
): TrendPoint[] {
  const pts = new Map<string, { earnings: number; expenses: number }>();

  const cur = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  while (cur <= end) {
    pts.set(dateToStr(cur), { earnings: 0, expenses: 0 });
    cur.setDate(cur.getDate() + 1);
  }

  for (const e of earnings) {
    const p = pts.get(e.date);
    if (p) p.earnings += e.amount;
  }
  for (const e of expenses) {
    const p = pts.get(e.date);
    if (p) p.expenses += e.amount;
  }

  return Array.from(pts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, data]) => ({
      date,
      label: new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      ...data,
    }));
}
