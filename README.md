# Expense Tracker

A local-first desktop expense tracker built with **Tauri v2**, **React 19**, **TypeScript**, and **SQLite**. All data lives on your machine — no accounts, no sync, no cloud.

---

## Features

- **Earnings log** — record income by source with optional category and notes; filter by any date range; edit and delete entries
- **Expense logger** — categorise spending across 6 types (Need, Want, Investment, Subscription, Debt, Tax) with contextual category suggestions, optional recurrence tracking, and edit/delete support
- **Subscription subtypes** — subscriptions are further split into Essential (counts toward Needs) and Lifestyle (counts toward Wants), reflected in both logging and analytics
- **Dashboard** — monthly stat cards (earnings, expenses, net balance), recent activity feed, and a live 50/30/20 financial health score with bucket hints
- **Analytics** — earnings-vs-expenses trend chart with Combined / Expenses Only / Earnings Only toggle; This Week / Last Week / This Month / Custom date range picker; expense breakdown by type including subscription subtypes
- **50/30/20 budget scoring** — automatic health badge (Excellent → Critical) with per-bucket hints and tailored alerts when spending drifts outside target thresholds
- **Currency support** — 12 currencies with locale-aware formatting; persisted per-device in the settings table
- **Data management** — export a portable backup (SQLite VACUUM INTO), import/restore a backup, and reset all data from the Settings page

---

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop shell | Tauri v2 |
| Frontend | React 19 + TypeScript + Vite 7 |
| Styling | Tailwind CSS v4 (Vite plugin) |
| Icons | lucide-react |
| Charts | recharts |
| Database | SQLite via sqlx 0.8 (bundled, no install required) |
| Migrations | sqlx embedded migrations (run automatically on launch) |
| File dialogs | tauri-plugin-dialog |

---

## Project Structure

```
expense-tracker/
├── src/                              # React frontend
│   ├── components/
│   │   ├── BudgetBar.tsx             # 50/30/20 progress bar with hint + target marker
│   │   ├── Modal.tsx                 # Scrollable dialog with sticky header
│   │   └── Sidebar.tsx               # Navigation sidebar
│   ├── context/
│   │   └── AppContext.tsx            # Global refreshKey, invalidate(), currency
│   ├── lib/
│   │   ├── api.ts                    # Tauri invoke wrappers
│   │   ├── budget.ts                 # 50/30/20 bucketing + health score
│   │   └── utils.ts                  # Date helpers, formatters, trend builder
│   ├── pages/
│   │   ├── Dashboard.tsx
│   │   ├── Earnings.tsx
│   │   ├── ExpenseLogger.tsx
│   │   ├── Analytics.tsx
│   │   └── Settings.tsx
│   ├── types.ts                      # Shared TypeScript types
│   └── App.tsx
├── src-tauri/                        # Rust backend
│   ├── src/
│   │   ├── commands/                 # Tauri IPC commands
│   │   │   ├── analytics.rs          # get_dashboard_analytics
│   │   │   ├── data.rs               # backup / restore / reset
│   │   │   ├── earnings.rs           # CRUD for earnings
│   │   │   ├── expenses.rs           # CRUD for expenses
│   │   │   └── settings.rs           # get_setting / set_setting
│   │   ├── db.rs                     # AppState (SqlitePool)
│   │   ├── error.rs                  # Serialisable AppError
│   │   ├── models.rs                 # Rust data structs
│   │   └── lib.rs                    # App entry point + plugin registration
│   ├── migrations/                   # SQL migration files (run on startup)
│   │   ├── ...001_create_earnings.sql
│   │   ├── ...002_create_expenses.sql
│   │   ├── ...003_create_settings.sql
│   │   └── ...004_expand_expense_taxonomy.sql
│   └── Cargo.toml
└── package.json
```

---

## Database

The SQLite database (`app.db`) is created automatically in the OS-appropriate app data directory:

| Platform | Path |
|---|---|
| Windows | `%APPDATA%\com.pranavgaikwadcodes.expense-tracker\app.db` |
| macOS | `~/Library/Application Support/com.pranavgaikwadcodes.expense-tracker/app.db` |
| Linux | `~/.local/share/com.pranavgaikwadcodes.expense-tracker/app.db` |

Migrations run on every launch and are idempotent — sqlx tracks applied migrations in a `_sqlx_migrations` table.

### Schema

```sql
-- Income sources
earnings (id, amount, source, date, category, notes)

-- Spending records
expenses (
  id, amount, date,
  category_type,      -- 'need' | 'want' | 'investment' | 'subscription' | 'debt' | 'tax'
  custom_category,
  notes,
  is_recurring, frequency,
  subscription_type   -- 'essential' | 'lifestyle' (required when category_type = 'subscription')
)

-- Key-value app settings (currency, etc.)
settings (key UNIQUE, value)
```

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [Rust](https://rustup.rs/) (stable toolchain)
- Tauri v2 system dependencies — see [Tauri prerequisites](https://tauri.app/start/prerequisites/)

### Install & run

```bash
# Install JS dependencies
npm install

# Start in development mode (hot-reload frontend + Rust backend)
npm run tauri dev

# Build a release binary
npm run tauri build
```

---

## IPC Commands

All Tauri commands are async and return serialised errors as strings on failure. Date arguments use ISO-8601 format (`YYYY-MM-DD`); passing `null` removes the filter.

### Earnings

| Command | Arguments | Returns |
|---|---|---|
| `get_earnings` | `from?: string, to?: string` | `Earning[]` |
| `add_earning` | `NewEarning` | `Earning` |
| `update_earning` | `id: number, NewEarning` | `Earning` |
| `delete_earning` | `id: number` | — |

### Expenses

| Command | Arguments | Returns |
|---|---|---|
| `get_expenses` | `from?: string, to?: string` | `Expense[]` |
| `add_expense` | `NewExpense` | `Expense` |
| `update_expense` | `id: number, NewExpense` | `Expense` |
| `delete_expense` | `id: number` | — |

### Analytics & Settings

| Command | Arguments | Returns |
|---|---|---|
| `get_dashboard_analytics` | — | `DashboardAnalytics` |
| `get_setting` | `key: string` | `string \| null` |
| `set_setting` | `key: string, value: string` | — |

### Data Management

| Command | Arguments | Description |
|---|---|---|
| `backup_database` | `dest_path: string` | Exports a portable copy via `VACUUM INTO` |
| `load_backup_database` | `src_path: string` | Atomically replaces current data from a backup file |
| `reset_all_data` | — | Deletes all earnings and expenses (settings preserved) |

---

## IDE Setup

- [VS Code](https://code.visualstudio.com/) with the [Tauri extension](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) and [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
