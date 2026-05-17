import { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Receipt } from "lucide-react";
import Modal from "../components/Modal";
import { getExpenses, addExpense } from "../lib/api";
import { getMonthBounds, todayStr, fmtDate, fmtAmount } from "../lib/utils";
import type { Expense, CategoryType } from "../types";

// ── constants ─────────────────────────────────────────────────────────────────

const CATEGORY_TYPES: { value: CategoryType; label: string }[] = [
  { value: "need", label: "Need" },
  { value: "want", label: "Want" },
  { value: "investment", label: "Investment" },
  { value: "subscription", label: "Subscription" },
];

const CATEGORY_BADGE: Record<CategoryType, string> = {
  need: "bg-blue-100 text-blue-700",
  want: "bg-purple-100 text-purple-700",
  investment: "bg-emerald-100 text-emerald-700",
  subscription: "bg-amber-100 text-amber-700",
};

const FREQUENCIES = ["Daily", "Weekly", "Bi-weekly", "Monthly", "Quarterly", "Yearly"];

const INPUT =
  "w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 " +
  "placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

// ── form helpers ──────────────────────────────────────────────────────────────

type FormState = {
  amount: string;
  date: string;
  category_type: CategoryType;
  custom_category: string;
  notes: string;
  is_recurring: boolean;
  frequency: string;
};

const blankForm = (): FormState => ({
  amount: "",
  date: todayStr(),
  category_type: "need",
  custom_category: "",
  notes: "",
  is_recurring: false,
  frequency: "",
});

// ── component ─────────────────────────────────────────────────────────────────

export default function ExpenseLogger() {
  const { start: monthStart, end: monthEnd, label: monthLabel } = useMemo(getMonthBounds, []);

  // list state
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(monthEnd);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // form state
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(blankForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // ── data loading ────────────────────────────────────────────────────────────

  const refresh = useCallback(async () => {
    getExpenses(monthStart, monthEnd).then((rows) =>
      setMonthlyTotal(rows.reduce((s, r) => s + r.amount, 0))
    );

    setLoading(true);
    setListError(null);
    try {
      setExpenses(await getExpenses(from, to));
    } catch (e) {
      setListError(String(e));
    } finally {
      setLoading(false);
    }
  }, [from, to, monthStart, monthEnd]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // ── form helpers ────────────────────────────────────────────────────────────

  type FieldEl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  const setField =
    (key: keyof FormState) => (e: React.ChangeEvent<FieldEl>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));

  function closeForm() {
    setFormOpen(false);
    setForm(blankForm());
    setFormError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amt = parseFloat(form.amount);
    if (isNaN(amt) || amt <= 0) return setFormError("Enter a valid amount greater than zero.");
    if (form.is_recurring && !form.frequency)
      return setFormError("Select a frequency for recurring expenses.");

    setSubmitting(true);
    setFormError(null);
    try {
      await addExpense({
        amount: amt,
        date: form.date,
        category_type: form.category_type,
        custom_category: form.custom_category.trim() || null,
        notes: form.notes.trim() || null,
        is_recurring: form.is_recurring,
        frequency: form.is_recurring ? form.frequency : null,
      });
      closeForm();
      refresh();
    } catch (err) {
      setFormError(String(err));
    } finally {
      setSubmitting(false);
    }
  }

  // ── render ──────────────────────────────────────────────────────────────────

  const filteredTotal = expenses.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="p-8">
      {/* ── Page header ── */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Expense Logger</h1>
          <p className="mt-1 text-sm text-gray-500">Categorise and record your spending.</p>
        </div>
        <button
          onClick={() => setFormOpen(true)}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
        >
          <Plus size={16} />
          Log Expense
        </button>
      </div>

      {/* ── Metric card + date filter ── */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="rounded-xl bg-rose-600 px-6 py-4 text-white shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide opacity-70">
            Total Expenses This Month
          </p>
          <p className="mt-1 text-3xl font-bold tracking-tight">{fmtAmount(monthlyTotal)}</p>
          <p className="mt-0.5 text-xs opacity-60">{monthLabel}</p>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">From</span>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-700 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
            />
            <span className="text-sm text-gray-500">to</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-700 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
            />
          </div>
          {!loading && expenses.length > 0 && (
            <p className="text-xs text-gray-400">
              {expenses.length} {expenses.length === 1 ? "entry" : "entries"} ·{" "}
              {fmtAmount(filteredTotal)}
            </p>
          )}
        </div>
      </div>

      {/* ── Category legend ── */}
      <div className="mb-4 flex gap-2">
        {CATEGORY_TYPES.map(({ value, label }) => (
          <span
            key={value}
            className={`rounded-full px-3 py-1 text-xs font-medium ${CATEGORY_BADGE[value]}`}
          >
            {label}
          </span>
        ))}
      </div>

      {/* ── Error banner ── */}
      {listError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {listError}
        </div>
      )}

      {/* ── Expenses table ── */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              {["Date", "Type & Category", "Amount", "Notes", "Recurring"].map((h) => (
                <th
                  key={h}
                  className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-sm text-gray-400">
                  Loading…
                </td>
              </tr>
            ) : expenses.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <div className="flex flex-col items-center justify-center py-14 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50">
                      <Receipt size={20} className="text-rose-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-500">No expenses for this period</p>
                    <p className="mt-1 text-xs text-gray-400">
                      Adjust the date range or click "Log Expense".
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              expenses.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors"
                >
                  <td className="px-5 py-3 text-sm text-gray-600">{fmtDate(row.date)}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${CATEGORY_BADGE[row.category_type]}`}
                    >
                      {row.category_type.charAt(0).toUpperCase() + row.category_type.slice(1)}
                    </span>
                    {row.custom_category && (
                      <span className="ml-1.5 text-xs text-gray-400">{row.custom_category}</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-sm font-semibold text-rose-600">
                    {fmtAmount(row.amount)}
                  </td>
                  <td className="max-w-[140px] truncate px-5 py-3 text-sm text-gray-400">
                    {row.notes ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-500">
                    {row.is_recurring ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                        ↻ {row.frequency ?? "recurring"}
                      </span>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── Log Expense modal ── */}
      {formOpen && (
        <Modal title="Log Expense" onClose={closeForm}>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>
            )}

            <div className="grid grid-cols-2 gap-4">
              {/* Amount */}
              <div>
                <label className="block text-sm font-medium text-gray-700">Amount *</label>
                <div className="relative mt-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">
                    $
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={form.amount}
                    onChange={setField("amount")}
                    className={INPUT.replace("px-3", "pl-7 pr-3")}
                  />
                </div>
              </div>

              {/* Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700">Date *</label>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={setField("date")}
                  className={`mt-1 ${INPUT}`}
                />
              </div>
            </div>

            {/* Expense type */}
            <div>
              <label className="block text-sm font-medium text-gray-700">Type *</label>
              <select
                value={form.category_type}
                onChange={setField("category_type")}
                className={`mt-1 ${INPUT}`}
              >
                {CATEGORY_TYPES.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {/* Custom category */}
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Custom category{" "}
                <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <input
                placeholder="e.g. Groceries, Netflix, TSLA…"
                value={form.custom_category}
                onChange={setField("custom_category")}
                className={`mt-1 ${INPUT}`}
              />
            </div>

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Notes{" "}
                <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <textarea
                placeholder="Any additional notes…"
                value={form.notes}
                onChange={setField("notes")}
                rows={2}
                className={`mt-1 resize-none ${INPUT}`}
              />
            </div>

            {/* Recurring */}
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={form.is_recurring}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, is_recurring: e.target.checked, frequency: "" }))
                  }
                  className="h-4 w-4 rounded border-gray-300 accent-indigo-600"
                />
                <span className="text-sm font-medium text-gray-700">Recurring expense</span>
              </label>

              {form.is_recurring && (
                <select
                  value={form.frequency}
                  onChange={setField("frequency")}
                  className={INPUT}
                >
                  <option value="">Select frequency…</option>
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f.toLowerCase()}>
                      {f}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
              >
                {submitting ? "Saving…" : "Log Expense →"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
