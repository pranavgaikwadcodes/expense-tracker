import type { Earning, Expense } from "../types";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface BudgetBreakdown {
  income: number;
  totalExpenses: number;
  netBalance: number;
  /** need + debt + tax + essential subscriptions */
  needsAmt: number;
  /** want + lifestyle subscriptions (and unclassified subscriptions) */
  wantsAmt: number;
  /** investment */
  investmentsAmt: number;
  needsPct: number;
  wantsPct: number;
  investmentsPct: number;
}

export type StatusKey = "excellent" | "good" | "fair" | "overspending" | "critical";

export interface HealthScore {
  score: number;
  label: string;
  statusKey: StatusKey;
  alerts: string[];
}

// ── Style map (all class strings must be literal for Tailwind scanning) ───────

export const HEALTH_STYLE: Record<
  StatusKey,
  { badge: string; scoreText: string; barBg: string }
> = {
  excellent: {
    badge: "border border-emerald-200 bg-emerald-50 text-emerald-700",
    scoreText: "text-emerald-600",
    barBg: "bg-emerald-500",
  },
  good: {
    badge: "border border-green-200 bg-green-50 text-green-700",
    scoreText: "text-green-600",
    barBg: "bg-green-500",
  },
  fair: {
    badge: "border border-amber-200 bg-amber-50 text-amber-700",
    scoreText: "text-amber-600",
    barBg: "bg-amber-500",
  },
  overspending: {
    badge: "border border-orange-200 bg-orange-50 text-orange-700",
    scoreText: "text-orange-600",
    barBg: "bg-orange-500",
  },
  critical: {
    badge: "border border-red-200 bg-red-50 text-red-700",
    scoreText: "text-red-600",
    barBg: "bg-red-500",
  },
};

// ── Computation ───────────────────────────────────────────────────────────────

/**
 * Buckets expenses into the three 50/30/20 categories:
 *
 *  Needs  (50 %) — need · debt · tax · subscription[essential]
 *  Wants  (30 %) — want · subscription[lifestyle] · subscription[null]
 *  Invest (20 %) — investment
 *
 * Unclassified subscriptions (subscription_type = null, legacy data) fall
 * into Wants as the conservative default.
 */
export function computeBudget(earnings: Earning[], expenses: Expense[]): BudgetBreakdown {
  const income = earnings.reduce((s, e) => s + e.amount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  let needsAmt = 0;
  let wantsAmt = 0;
  let investmentsAmt = 0;

  for (const e of expenses) {
    switch (e.category_type) {
      case "need":
      case "debt":
      case "tax":
        needsAmt += e.amount;
        break;

      case "subscription":
        if (e.subscription_type === "essential") {
          needsAmt += e.amount;
        } else {
          // "lifestyle" or null (legacy) → Wants
          wantsAmt += e.amount;
        }
        break;

      case "want":
        wantsAmt += e.amount;
        break;

      case "investment":
        investmentsAmt += e.amount;
        break;
    }
  }

  const pct = (n: number) => (income > 0 ? (n / income) * 100 : 0);

  return {
    income,
    totalExpenses,
    netBalance: income - totalExpenses,
    needsAmt,
    wantsAmt,
    investmentsAmt,
    needsPct: pct(needsAmt),
    wantsPct: pct(wantsAmt),
    investmentsPct: pct(investmentsAmt),
  };
}

export function computeHealthScore(bd: BudgetBreakdown): HealthScore | null {
  if (bd.income === 0) return null;

  let score = 100;
  const alerts: string[] = [];

  if (bd.wantsPct > 30) {
    score -= Math.min(40, (bd.wantsPct - 30) * 2);
    alerts.push(
      `Wants & lifestyle spending are ${bd.wantsPct.toFixed(0)}% of income — target is ≤30%`,
    );
  }
  if (bd.investmentsPct < 20) {
    score -= Math.min(35, (20 - bd.investmentsPct) * 1.75);
    alerts.push(`Investments are ${bd.investmentsPct.toFixed(0)}% of income — target is ≥20%`);
  }
  if (bd.needsPct > 50) {
    score -= Math.min(20, bd.needsPct - 50);
    alerts.push(
      `Needs, debt & essential costs are ${bd.needsPct.toFixed(0)}% of income — target is ≤50%`,
    );
  }
  if (bd.totalExpenses > bd.income) {
    score -= 15;
    alerts.push("Total expenses exceed income this period");
  }

  score = Math.max(0, Math.round(score));

  let statusKey: StatusKey;
  let label: string;
  if (score >= 85) {
    statusKey = "excellent";
    label = "Excellent";
  } else if (score >= 65) {
    statusKey = "good";
    label = "Good";
  } else if (score >= 45) {
    statusKey = "fair";
    label = "Fair";
  } else if (score >= 25) {
    statusKey = "overspending";
    label = "Overspending Alert";
  } else {
    statusKey = "critical";
    label = "Critical";
  }

  return { score, label, statusKey, alerts };
}
