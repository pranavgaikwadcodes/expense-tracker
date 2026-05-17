import { useApp } from "../context/AppContext";
import { fmtAmount } from "../lib/utils";

interface Props {
  label: string;
  /** One-line description of what's included in this bucket. */
  hint?: string;
  /** Actual percentage of income (0–100+). */
  actualPct: number;
  /** Target percentage (50 for needs, 30 for wants, 20 for investments). */
  targetPct: number;
  amount: number;
  /**
   * When true the score improves by being ABOVE the target (investments).
   * When false (default) the score improves by staying BELOW the target.
   */
  higherIsBetter?: boolean;
}

function barColor(actual: number, target: number, higherIsBetter: boolean): string {
  if (higherIsBetter) {
    if (actual >= target) return "bg-emerald-400";
    if (actual >= target * 0.75) return "bg-amber-400";
    return "bg-red-400";
  }
  if (actual <= target) return "bg-emerald-400";
  if (actual <= target * 1.2) return "bg-amber-400";
  return "bg-red-400";
}

function textColor(actual: number, target: number, higherIsBetter: boolean): string {
  if (higherIsBetter) {
    if (actual >= target) return "text-emerald-600";
    if (actual >= target * 0.75) return "text-amber-600";
    return "text-red-600";
  }
  if (actual <= target) return "text-emerald-600";
  if (actual <= target * 1.2) return "text-amber-600";
  return "text-red-600";
}

export default function BudgetBar({
  label,
  hint,
  actualPct,
  targetPct,
  amount,
  higherIsBetter = false,
}: Props) {
  const { currency } = useApp();

  // Guard against NaN/Infinity that can appear when income is 0
  const safePct = Number.isFinite(actualPct) ? actualPct : 0;

  // Scale: target sits at the 2/3 mark so there's visible room on both sides
  const scale = targetPct * 1.5;
  const barWidth = Math.min((safePct / scale) * 100, 100);
  const markerPos = (targetPct / scale) * 100; // always ≈66.7%

  const color = barColor(safePct, targetPct, higherIsBetter);
  const tColor = textColor(safePct, targetPct, higherIsBetter);

  return (
    <div>
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <div>
          <span className="text-xs font-medium text-gray-700">{label}</span>
          {hint && <p className="text-xs text-gray-400">{hint}</p>}
        </div>
        <div className="flex shrink-0 items-baseline gap-1.5 pt-0.5">
          <span className={`text-xs font-semibold ${tColor}`}>{safePct.toFixed(1)}%</span>
          <span className="text-xs text-gray-300">/ {targetPct}% target</span>
          <span className="text-xs text-gray-400">({fmtAmount(amount, currency)})</span>
        </div>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-gray-100">
        <div
          className={`absolute left-0 top-0 h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${barWidth}%` }}
        />
        {/* Target marker */}
        <div
          className="absolute top-0 h-full w-px bg-gray-400/60"
          style={{ left: `${markerPos}%` }}
        />
      </div>
    </div>
  );
}
