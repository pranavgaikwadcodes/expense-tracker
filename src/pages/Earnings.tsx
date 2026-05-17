import { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, TrendingUp, Pencil, Trash2 } from "lucide-react";
import Modal from "../components/Modal";
import { getEarnings, addEarning, updateEarning, deleteEarning } from "../lib/api";
import { getMonthBounds, todayStr, fmtDate, fmtAmount, currencySymbol } from "../lib/utils";
import { useApp } from "../context/AppContext";
import type { Earning } from "../types";

// ── constants ─────────────────────────────────────────────────────────────────

const SOURCE_SUGGESTIONS = ["Salary", "Freelance", "Business", "Investment", "Rental", "Gift", "Other"];

const INPUT =
  "w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 " +
  "placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

// ── form helpers ──────────────────────────────────────────────────────────────

type FormState = { amount: string; source: string; date: string; category: string; notes: string };

const blankForm = (): FormState => ({
  amount: "",
  source: "",
  date: todayStr(),
  category: "",
  notes: "",
});

function rowToForm(row: Earning): FormState {
  return {
    amount: String(row.amount),
    source: row.source,
    date: row.date,
    category: row.category ?? "",
    notes: row.notes ?? "",
  };
}

// ── component ─────────────────────────────────────────────────────────────────

export default function Earnings() {
  const { start: monthStart, end: monthEnd, label: monthLabel } = useMemo(getMonthBounds, []);
  const { refreshKey, invalidate, currency } = useApp();

  // list state
  const [earnings, setEarnings] = useState<Earning[]>([]);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(monthEnd);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // form / edit state
  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<Earning | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // delete confirm state
  const [deletingRow, setDeletingRow] = useState<Earning | null>(null);
  const [deleting, setDeleting] = useState(false);

  // ── data loading ────────────────────────────────────────────────────────────

  const refresh = useCallback(async () => {
    getEarnings(monthStart, monthEnd).then((rows) =>
      setMonthlyTotal(rows.reduce((s, r) => s + r.amount, 0))
    );
    setLoading(true);
    setListError(null);
    try {
      setEarnings(await getEarnings(from, to));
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

  function openEdit(row: Earning) {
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
    if (!form.source.trim()) return setFormError("Source is required.");
    if (!form.date) return setFormError("Date is required.");
    if (isNaN(amt) || amt <= 0) return setFormError("Enter a valid amount greater than zero.");

    setSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        amount: amt,
        source: form.source.trim(),
        date: form.date,
        category: form.category.trim() || null,
        notes: form.notes.trim() || null,
      };
      if (editingRow) {
        await updateEarning(editingRow.id, payload);
      } else {
        await addEarning(payload);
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
      await deleteEarning(deletingRow.id);
      setDeletingRow(null);
      invalidate();
    } catch (err) {
      // Surface error inside the confirm modal reusing listError
      setListError(String(err));
      setDeletingRow(null);
    } finally {
      setDeleting(false);
    }
  }

  // ── render ──────────────────────────────────────────────────────────────────

  const filteredTotal = earnings.reduce((s, r) => s + r.amount, 0);
  const sym = currencySymbol(currency);

  return (
    <div className="p-8">
      {/* ── Page header ── */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Earnings</h1>
          <p className="mt-1 text-sm text-gray-500">Track all your income sources.</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
        >
          <Plus size={16} />
          Add Earning
        </button>
      </div>

      {/* ── Metric card + date filter ── */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="rounded-xl bg-indigo-600 px-6 py-4 text-white shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide opacity-70">
            Total Earnings This Month
          </p>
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
          {!loading && earnings.length > 0 && (
            <p className="text-xs text-gray-400">
              {earnings.length} {earnings.length === 1 ? "entry" : "entries"} · {fmtAmount(filteredTotal, currency)}
            </p>
          )}
        </div>
      </div>

      {listError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {listError}
        </div>
      )}

      {/* ── Earnings table ── */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              {["Date", "Source", "Category", "Amount", "Notes", "Actions"].map((h) => (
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
            ) : earnings.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="flex flex-col items-center justify-center py-14 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50">
                      <TrendingUp size={20} className="text-indigo-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-500">No earnings for this period</p>
                    <p className="mt-1 text-xs text-gray-400">Adjust the date range or click "Add Earning".</p>
                  </div>
                </td>
              </tr>
            ) : (
              earnings.map((row) => (
                <tr key={row.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors">
                  <td className="px-5 py-3 text-sm text-gray-600">{fmtDate(row.date)}</td>
                  <td className="px-5 py-3 text-sm font-medium text-gray-800">{row.source}</td>
                  <td className="px-5 py-3 text-sm text-gray-500">{row.category ?? "—"}</td>
                  <td className="px-5 py-3 text-sm font-semibold text-emerald-600">{fmtAmount(row.amount, currency)}</td>
                  <td className="max-w-[140px] truncate px-5 py-3 text-sm text-gray-400">{row.notes ?? "—"}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEdit(row)}
                        className="rounded-md p-1 text-gray-400 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                        title="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => setDeletingRow(row)}
                        className="rounded-md p-1 text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                        title="Delete"
                      >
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
        <Modal title={editingRow ? "Edit Earning" : "Add Earning"} onClose={closeForm}>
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

            <div>
              <label className="block text-sm font-medium text-gray-700">Source *</label>
              <input list="earning-sources" required placeholder="e.g. Salary, Freelance…"
                value={form.source} onChange={setField("source")} className={`mt-1 ${INPUT}`} />
              <datalist id="earning-sources">
                {SOURCE_SUGGESTIONS.map((s) => <option key={s} value={s} />)}
              </datalist>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Category <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <input placeholder="e.g. Side project, Dividends…" value={form.category}
                onChange={setField("category")} className={`mt-1 ${INPUT}`} />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Notes <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <textarea placeholder="Any additional notes…" value={form.notes}
                onChange={setField("notes")} rows={2} className={`mt-1 resize-none ${INPUT}`} />
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button type="button" onClick={closeForm}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={submitting}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors">
                {submitting ? "Saving…" : editingRow ? "Save Changes →" : "Add Earning →"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Delete confirm modal ── */}
      {deletingRow && (
        <Modal title="Delete Earning" onClose={() => setDeletingRow(null)}>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Are you sure you want to delete the earning{" "}
              <span className="font-semibold text-gray-800">"{deletingRow.source}"</span> for{" "}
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
