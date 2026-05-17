import { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Receipt, Pencil, Trash2 } from "lucide-react";
import Modal from "../components/Modal";
import { getExpenses, addExpense, updateExpense, deleteExpense } from "../lib/api";
import { getMonthBounds, todayStr, fmtDate, fmtAmount, currencySymbol } from "../lib/utils";
import { useApp } from "../context/AppContext";
import type { Expense, CategoryType, SubscriptionType } from "../types";

// ── constants ─────────────────────────────────────────────────────────────────

const CATEGORY_TYPES: { value: CategoryType; label: string; description: string }[] = [
  { value: "need",         label: "Need",         description: "Essentials — food, rent, utilities" },
  { value: "want",         label: "Want",          description: "Discretionary — dining, hobbies, shopping" },
  { value: "investment",   label: "Investment",    description: "Wealth-building — stocks, savings, education" },
  { value: "subscription", label: "Subscription",  description: "Recurring services — requires subtype" },
  { value: "debt",         label: "Debt",          description: "Repayments — loans, credit cards, EMI" },
  { value: "tax",          label: "Tax",           description: "Taxes & government levies" },
];

const SUBSCRIPTION_TYPES: { value: SubscriptionType; label: string; description: string }[] = [
  { value: "essential", label: "Essential", description: "Work / health / utility — counted in Needs" },
  { value: "lifestyle", label: "Lifestyle",  description: "Entertainment / leisure — counted in Wants" },
];

export const CATEGORY_BADGE: Record<CategoryType, string> = {
  need:         "bg-blue-100 text-blue-700",
  want:         "bg-purple-100 text-purple-700",
  investment:   "bg-emerald-100 text-emerald-700",
  subscription: "bg-amber-100 text-amber-700",
  debt:         "bg-orange-100 text-orange-700",
  tax:          "bg-slate-100 text-slate-600",
};

const SUBSCRIPTION_BADGE: Record<SubscriptionType, string> = {
  essential: "bg-sky-50 text-sky-600",
  lifestyle:  "bg-violet-50 text-violet-600",
};

const FREQUENCIES = ["Daily", "Weekly", "Bi-weekly", "Monthly", "Quarterly", "Yearly"];

const CATEGORY_SUGGESTIONS: Record<string, string[]> = {
  need:                   ["Rent", "Mortgage", "Groceries", "Electricity", "Water", "Gas", "Internet", "Phone", "Healthcare", "Insurance", "Transport", "Childcare"],
  want:                   ["Dining Out", "Coffee", "Cinema", "Shopping", "Travel", "Gaming", "Personal Care", "Gifts", "Hobbies"],
  investment:             ["Stocks", "ETF", "Mutual Funds", "Crypto", "Real Estate", "401k / IRA", "Emergency Fund", "Bonds"],
  subscription_essential: ["Office Suite", "Cloud Storage", "VPN", "Health App", "Security Software", "Dev Tools"],
  subscription_lifestyle: ["Netflix", "Spotify", "Disney+", "YouTube Premium", "Gaming Pass", "News App"],
  debt:                   ["Credit Card", "Student Loan", "Car Loan", "Personal Loan", "Medical Bill"],
  tax:                    ["Income Tax", "Property Tax", "Self-Employment Tax", "Capital Gains Tax"],
};

const INPUT =
  "w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 " +
  "placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

// ── form helpers ──────────────────────────────────────────────────────────────

type FormState = {
  amount: string;
  date: string;
  category_type: CategoryType;
  subscription_type: SubscriptionType | "";
  custom_category: string;
  notes: string;
  is_recurring: boolean;
  frequency: string;
};

const blankForm = (): FormState => ({
  amount: "",
  date: todayStr(),
  category_type: "need",
  subscription_type: "",
  custom_category: "",
  notes: "",
  is_recurring: false,
  frequency: "",
});

function rowToForm(row: Expense): FormState {
  return {
    amount: String(row.amount),
    date: row.date,
    category_type: row.category_type,
    subscription_type: (row.subscription_type as SubscriptionType | null) ?? "",
    custom_category: row.custom_category ?? "",
    notes: row.notes ?? "",
    is_recurring: row.is_recurring,
    frequency: row.frequency ?? "",
  };
}

// ── component ─────────────────────────────────────────────────────────────────

export default function ExpenseLogger() {
  const { start: monthStart, end: monthEnd, label: monthLabel } = useMemo(getMonthBounds, []);
  const { refreshKey, invalidate, currency } = useApp();

  // list state
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(monthEnd);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // form / edit state
  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<Expense | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // delete confirm state
  const [deletingRow, setDeletingRow] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  // category filter
  const [activeFilter, setActiveFilter] = useState<CategoryType | "all">("all");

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
  }, [from, to, monthStart, monthEnd, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { refresh(); }, [refresh]);

  // ── form helpers ────────────────────────────────────────────────────────────

  type FieldEl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  const setField = (key: keyof FormState) => (e: React.ChangeEvent<FieldEl>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  function openAdd() {
    setEditingRow(null);
    setForm(blankForm());
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(row: Expense) {
    setEditingRow(row);
    setForm(rowToForm(row));
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingRow(null);
    setForm(blankForm());
    setFormError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amt = parseFloat(form.amount);
    if (!form.date) return setFormError("Date is required.");
    if (isNaN(amt) || amt <= 0) return setFormError("Enter a valid amount greater than zero.");
    if (form.category_type === "subscription" && !form.subscription_type)
      return setFormError("Select a subscription type (Essential or Lifestyle).");
    if (form.is_recurring && !form.frequency)
      return setFormError("Select a frequency for recurring expenses.");

    setSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        amount: amt,
        date: form.date,
        category_type: form.category_type,
        subscription_type: form.category_type === "subscription" ? form.subscription_type || null : null,
        custom_category: form.custom_category.trim() || null,
        notes: form.notes.trim() || null,
        is_recurring: form.is_recurring,
        frequency: form.is_recurring ? form.frequency : null,
      };
      if (editingRow) {
        await updateExpense(editingRow.id, payload);
      } else {
        await addExpense(payload);
      }
      closeForm();
      invalidate();
    } catch (err) {
      setFormError(String(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deletingRow) return;
    setDeleting(true);
    try {
      await deleteExpense(deletingRow.id);
      setDeletingRow(null);
      invalidate();
    } catch (err) {
      setListError(String(err));
      setDeletingRow(null);
    } finally {
      setDeleting(false);
    }
  }

  // ── render ──────────────────────────────────────────────────────────────────

  const displayedExpenses =
    activeFilter === "all" ? expenses : expenses.filter((e) => e.category_type === activeFilter);
  const filteredTotal = displayedExpenses.reduce((s, r) => s + r.amount, 0);
  const sym = currencySymbol(currency);

  return (
    <div className="p-8">
      {/* ── Page header ── */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Expense Logger</h1>
          <p className="mt-1 text-sm text-gray-500">Categorise and record your spending.</p>
        </div>
        <button onClick={openAdd}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors">
          <Plus size={16} />
          Log Expense
        </button>
      </div>

      {/* ── Metric card + date filter ── */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="rounded-xl bg-rose-600 px-6 py-4 text-white shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide opacity-70">Total Expenses This Month</p>
          <p className="mt-1 text-3xl font-bold tracking-tight">{fmtAmount(monthlyTotal, currency)}</p>
          <p className="mt-0.5 text-xs opacity-60">{monthLabel}</p>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">From</span>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-700 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400" />
            <span className="text-sm text-gray-500">to</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-700 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400" />
          </div>
          {!loading && expenses.length > 0 && (
            <p className="text-xs text-gray-400">
              {displayedExpenses.length}
              {activeFilter !== "all" && ` of ${expenses.length}`}{" "}
              {displayedExpenses.length === 1 ? "entry" : "entries"} · {fmtAmount(filteredTotal, currency)}
            </p>
          )}
        </div>
      </div>

      {/* ── Category filter pills ── */}
      <div className="mb-4 flex flex-wrap gap-2">
        <button
          onClick={() => setActiveFilter("all")}
          className={[
            "rounded-full px-3 py-1 text-xs font-medium transition-colors",
            activeFilter === "all"
              ? "bg-gray-700 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200",
          ].join(" ")}
        >
          All
        </button>
        {CATEGORY_TYPES.map(({ value, label }) => {
          const isActive = activeFilter === value;
          // Active: saturated fill. Inactive: light badge (existing palette).
          const activeClass: Record<CategoryType, string> = {
            need:         "bg-blue-600 text-white",
            want:         "bg-purple-600 text-white",
            investment:   "bg-emerald-600 text-white",
            subscription: "bg-amber-500 text-white",
            debt:         "bg-orange-600 text-white",
            tax:          "bg-slate-600 text-white",
          };
          return (
            <button
              key={value}
              onClick={() => setActiveFilter(isActive ? "all" : value)}
              className={[
                "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                isActive ? activeClass[value] : `${CATEGORY_BADGE[value]} hover:opacity-80`,
              ].join(" ")}
            >
              {label}
            </button>
          );
        })}
      </div>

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
              {["Date", "Type", "Amount", "Notes", "Recurring", "Actions"].map((h) => (
                <th key={h} className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-gray-400">Loading…</td>
              </tr>
            ) : displayedExpenses.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="flex flex-col items-center justify-center py-14 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50">
                      <Receipt size={20} className="text-rose-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-500">
                      {activeFilter === "all" ? "No expenses for this period" : `No ${activeFilter} expenses for this period`}
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      {activeFilter === "all" ? `Adjust the date range or click "Log Expense".` : "Try a different filter or date range."}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              displayedExpenses.map((row) => (
                <tr key={row.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors">
                  <td className="px-5 py-3 text-sm text-gray-600">{fmtDate(row.date)}</td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${CATEGORY_BADGE[row.category_type]}`}>
                        {row.category_type.charAt(0).toUpperCase() + row.category_type.slice(1)}
                      </span>
                      {row.category_type === "subscription" && row.subscription_type && (
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${SUBSCRIPTION_BADGE[row.subscription_type]}`}>
                          {row.subscription_type.charAt(0).toUpperCase() + row.subscription_type.slice(1)}
                        </span>
                      )}
                      {row.custom_category && (
                        <span className="text-xs text-gray-400">{row.custom_category}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-sm font-semibold text-rose-600">{fmtAmount(row.amount, currency)}</td>
                  <td className="max-w-[120px] truncate px-5 py-3 text-sm text-gray-400">{row.notes ?? "—"}</td>
                  <td className="px-5 py-3 text-sm text-gray-500">
                    {row.is_recurring ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                        ↻ {row.frequency ?? "recurring"}
                      </span>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => openEdit(row)}
                        className="rounded-md p-1 text-gray-400 hover:bg-indigo-50 hover:text-indigo-600 transition-colors" title="Edit">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => setDeletingRow(row)}
                        className="rounded-md p-1 text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors" title="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── Add / Edit modal ── */}
      {formOpen && (
        <Modal title={editingRow ? "Edit Expense" : "Log Expense"} onClose={closeForm}>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Amount *</label>
                <div className="relative mt-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">{sym}</span>
                  <input type="number" step="0.01" min="0.01" required placeholder="0.00"
                    value={form.amount} onChange={setField("amount")}
                    className={INPUT.replace("px-3", "pl-7 pr-3")} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Date *</label>
                <input type="date" required value={form.date} onChange={setField("date")} className={`mt-1 ${INPUT}`} />
              </div>
            </div>

            {/* Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700">Type *</label>
              <select value={form.category_type}
                onChange={(e) => {
                  const val = e.target.value as CategoryType;
                  setForm((prev) => ({ ...prev, category_type: val, subscription_type: "" }));
                }}
                className={`mt-1 ${INPUT}`}>
                {CATEGORY_TYPES.map(({ value, label, description }) => (
                  <option key={value} value={value}>{label} — {description}</option>
                ))}
              </select>
            </div>

            {/* Subscription subtype — only when Subscription is selected */}
            {form.category_type === "subscription" && (
              <div className="rounded-lg border border-amber-100 bg-amber-50/50 p-3">
                <label className="block text-sm font-medium text-gray-700">
                  Subscription Type *
                </label>
                <p className="mt-0.5 text-xs text-gray-400">
                  Determines which budget bucket this subscription counts toward.
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {SUBSCRIPTION_TYPES.map(({ value, label, description }) => (
                    <label key={value}
                      className={[
                        "flex cursor-pointer flex-col gap-0.5 rounded-lg border px-3 py-2.5 transition-colors",
                        form.subscription_type === value
                          ? "border-amber-400 bg-amber-50"
                          : "border-gray-200 bg-white hover:border-gray-300",
                      ].join(" ")}>
                      <div className="flex items-center gap-2">
                        <input type="radio" name="subscription_type" value={value}
                          checked={form.subscription_type === value}
                          onChange={() => setForm((prev) => ({ ...prev, subscription_type: value }))}
                          className="accent-amber-500" />
                        <span className="text-sm font-medium text-gray-800">{label}</span>
                      </div>
                      <span className="pl-5 text-xs text-gray-400">{description}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Custom category */}
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Custom category <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <input placeholder="e.g. Groceries, Netflix, TSLA…" value={form.custom_category}
                onChange={setField("custom_category")} className={`mt-1 ${INPUT}`} />
              {/* Contextual suggestion chips */}
              {(() => {
                const key = form.category_type === "subscription" && form.subscription_type
                  ? `subscription_${form.subscription_type}`
                  : form.category_type;
                const chips = CATEGORY_SUGGESTIONS[key] ?? [];
                if (!chips.length) return null;
                return (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {chips.map((s) => (
                      <button key={s} type="button"
                        onClick={() => setForm((prev) => ({ ...prev, custom_category: s }))}
                        className={[
                          "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                          form.custom_category === s
                            ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                            : "border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:text-gray-700",
                        ].join(" ")}>
                        {s}
                      </button>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Notes <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <textarea placeholder="Any additional notes…" value={form.notes}
                onChange={setField("notes")} rows={2} className={`mt-1 resize-none ${INPUT}`} />
            </div>

            {/* Recurring */}
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-2.5">
                <input type="checkbox" checked={form.is_recurring}
                  onChange={(e) => setForm((prev) => ({ ...prev, is_recurring: e.target.checked, frequency: "" }))}
                  className="h-4 w-4 rounded border-gray-300 accent-indigo-600" />
                <span className="text-sm font-medium text-gray-700">Recurring expense</span>
              </label>
              {form.is_recurring && (
                <select value={form.frequency} onChange={setField("frequency")} className={INPUT}>
                  <option value="">Select frequency…</option>
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f.toLowerCase()}>{f}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={closeForm}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={submitting}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors">
                {submitting ? "Saving…" : editingRow ? "Save Changes →" : "Log Expense →"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Delete confirm modal ── */}
      {deletingRow && (
        <Modal title="Delete Expense" onClose={() => setDeletingRow(null)}>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Are you sure you want to delete the{" "}
              <span className="font-semibold text-gray-800">
                {deletingRow.category_type}
                {deletingRow.custom_category ? ` · ${deletingRow.custom_category}` : ""}
              </span>{" "}
              expense of{" "}
              <span className="font-semibold text-gray-800">{fmtAmount(deletingRow.amount, currency)}</span> on{" "}
              {fmtDate(deletingRow.date)}? This cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeletingRow(null)}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                Cancel
              </button>
              <button onClick={handleDelete} disabled={deleting}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60 transition-colors">
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
