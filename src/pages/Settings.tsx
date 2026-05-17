import { useState } from "react";
import { Settings2, Download, Upload, Trash2, CheckCircle, AlertCircle } from "lucide-react";
import { open, save } from "@tauri-apps/plugin-dialog";
import { useApp } from "../context/AppContext";
import { backupDatabase, loadBackupDatabase, resetAllData } from "../lib/api";
import { fmtAmount } from "../lib/utils";
import Modal from "../components/Modal";

// ── constants ─────────────────────────────────────────────────────────────────

const CURRENCIES = [
  { code: "USD", label: "US Dollar (USD)" },
  { code: "EUR", label: "Euro (EUR)" },
  { code: "GBP", label: "British Pound (GBP)" },
  { code: "INR", label: "Indian Rupee (INR)" },
  { code: "JPY", label: "Japanese Yen (JPY)" },
  { code: "CAD", label: "Canadian Dollar (CAD)" },
  { code: "AUD", label: "Australian Dollar (AUD)" },
  { code: "CHF", label: "Swiss Franc (CHF)" },
  { code: "CNY", label: "Chinese Yuan (CNY)" },
  { code: "MXN", label: "Mexican Peso (MXN)" },
  { code: "BRL", label: "Brazilian Real (BRL)" },
  { code: "SGD", label: "Singapore Dollar (SGD)" },
];

// ── small helper components ───────────────────────────────────────────────────

function StatusBanner({ message, error }: { message: string; error: boolean }) {
  return (
    <div className={[
      "flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm",
      error
        ? "border border-red-200 bg-red-50 text-red-700"
        : "border border-emerald-200 bg-emerald-50 text-emerald-700",
    ].join(" ")}>
      {error
        ? <AlertCircle size={15} className="mt-0.5 shrink-0" />
        : <CheckCircle size={15} className="mt-0.5 shrink-0" />}
      {message}
    </div>
  );
}

// ── component ─────────────────────────────────────────────────────────────────

export default function Settings() {
  const { currency, setCurrency, invalidate } = useApp();

  // data management state
  const [dataStatus, setDataStatus] = useState<{ message: string; error: boolean } | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  function clearStatus() { setDataStatus(null); }

  // ── export ──────────────────────────────────────────────────────────────────

  async function handleExport() {
    clearStatus();
    const path = await save({
      defaultPath: `expense-tracker-backup-${new Date().toISOString().slice(0, 10)}.db`,
      filters: [{ name: "SQLite Database", extensions: ["db"] }],
    });
    if (!path) return;

    setExportBusy(true);
    try {
      await backupDatabase(path);
      setDataStatus({ message: `Backup saved to ${path}`, error: false });
    } catch (err) {
      setDataStatus({ message: String(err), error: true });
    } finally {
      setExportBusy(false);
    }
  }

  // ── import ──────────────────────────────────────────────────────────────────

  async function handleImport() {
    clearStatus();
    const path = await open({
      multiple: false,
      filters: [{ name: "SQLite Database", extensions: ["db"] }],
    });
    if (!path || typeof path !== "string") return;

    setImportBusy(true);
    try {
      await loadBackupDatabase(path);
      invalidate();
      setDataStatus({ message: "Backup loaded successfully. All views have been refreshed.", error: false });
    } catch (err) {
      setDataStatus({ message: String(err), error: true });
    } finally {
      setImportBusy(false);
    }
  }

  // ── reset ───────────────────────────────────────────────────────────────────

  async function handleReset() {
    setResetBusy(true);
    try {
      await resetAllData();
      setShowResetConfirm(false);
      invalidate();
      setDataStatus({ message: "All data has been cleared. The app is now empty.", error: false });
    } catch (err) {
      setShowResetConfirm(false);
      setDataStatus({ message: String(err), error: true });
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center gap-3">
        <Settings2 size={20} className="text-gray-400" />
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Settings</h1>
          <p className="mt-0.5 text-sm text-gray-500">App preferences and data management.</p>
        </div>
      </div>

      <div className="max-w-lg space-y-5">
        {/* ── Display ── */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-gray-700">Display</h2>

          <div>
            <label className="block text-sm font-medium text-gray-700">Currency</label>
            <p className="mt-0.5 text-xs text-gray-400">
              All monetary values are displayed using this currency symbol.
            </p>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)}
              className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400">
              {CURRENCIES.map(({ code, label }) => (
                <option key={code} value={code}>{label}</option>
              ))}
            </select>
            <p className="mt-2 text-xs text-gray-400">Preview: {fmtAmount(1234.56, currency)}</p>
          </div>
        </div>

        {/* ── Data management ── */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-1 text-sm font-semibold text-gray-700">Data Management</h2>
          <p className="mb-4 text-xs text-gray-400">
            Back up your data to a file or restore from a previous export.
          </p>

          {dataStatus && <div className="mb-4"><StatusBanner {...dataStatus} /></div>}

          <div className="space-y-3">
            {/* Export */}
            <button onClick={handleExport} disabled={exportBusy}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60 transition-colors">
              <Download size={16} className="shrink-0 text-indigo-500" />
              <div>
                <p className="font-medium text-gray-800">{exportBusy ? "Exporting…" : "Export Backup File"}</p>
                <p className="mt-0.5 text-xs text-gray-400">
                  Save a copy of all your earnings and expenses to a .db file.
                </p>
              </div>
            </button>

            {/* Import */}
            <button onClick={handleImport} disabled={importBusy}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60 transition-colors">
              <Upload size={16} className="shrink-0 text-indigo-500" />
              <div>
                <p className="font-medium text-gray-800">{importBusy ? "Loading…" : "Load Backup File"}</p>
                <p className="mt-0.5 text-xs text-gray-400">
                  Restore data from a previously exported .db file. Current data will be replaced.
                </p>
              </div>
            </button>

            {/* Danger zone */}
            <div className="mt-2 rounded-lg border border-red-100 bg-red-50/50 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-red-500">Danger Zone</p>
              <button onClick={() => { clearStatus(); setShowResetConfirm(true); }}
                className="flex w-full items-center gap-3 rounded-lg border border-red-200 bg-white px-4 py-3 text-left text-sm font-medium text-red-700 hover:bg-red-50 transition-colors">
                <Trash2 size={16} className="shrink-0 text-red-500" />
                <div>
                  <p className="font-medium">Reset All Application Data</p>
                  <p className="mt-0.5 text-xs text-red-400">
                    Permanently delete every earning and expense. This cannot be undone.
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Reset confirm modal ── */}
      {showResetConfirm && (
        <Modal title="Reset All Data" onClose={() => setShowResetConfirm(false)}>
          <div className="space-y-4">
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-sm font-semibold text-red-700">This action is irreversible.</p>
              <p className="mt-1 text-sm text-red-600">
                All earnings and expenses will be permanently deleted. Your currency setting will be
                preserved. Consider exporting a backup first.
              </p>
            </div>
            <p className="text-sm text-gray-600">Type to confirm you understand, then click the button below.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowResetConfirm(false)}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                Cancel
              </button>
              <button onClick={handleReset} disabled={resetBusy}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60 transition-colors">
                {resetBusy ? "Resetting…" : "Yes, Delete Everything"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
