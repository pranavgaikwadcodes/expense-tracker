# Expense Tracker

A local-first desktop expense tracker built with **Tauri v2**, **React 19**, **TypeScript**, and **SQLite**. All data lives on your machine — no accounts, no sync, no cloud.

---

## Features

- **Earnings log** — record income by source with optional category and notes; filter by date range
- **Expense logger** — categorise spending as Need / Want / Investment / Subscription with optional recurrence tracking
- **Dashboard** — monthly stat cards, recent activity feed, and a live 50/30/20 financial health score
- **Analytics** — earnings-vs-expenses trend chart (This Week / Last Week / This Month / Custom range) and per-category expense breakdown
- **50/30/20 budget scoring** — automatic health badge (Excellent → Critical) with tailored alerts when spending drifts outside target thresholds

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

---

## Project Structure

```
expense-tracker/
├── src/                        # React frontend
│   ├── components/
│   │   ├── BudgetBar.tsx       # 50/30/20 progress bar
│   │   ├── Modal.tsx           # Reusable dialog
│   │   └── Sidebar.tsx         # Navigation sidebar
│   ├── lib/
│   │   ├── api.ts              # Tauri invoke wrappers
│   │   ├── budget.ts           # 50/30/20 scoring logic
│   │   └── utils.ts            # Date helpers, formatters, trend builder
│   ├── pages/
│   │   ├── Dashboard.tsx
│   │   ├── Earnings.tsx
│   │   ├── ExpenseLogger.tsx
│   │   └── Analytics.tsx
│   ├── types.ts                # Shared TypeScript types
│   └── App.tsx
├── src-tauri/                  # Rust backend
│   ├── src/
│   │   ├── commands/           # Tauri IPC commands
│   │   │   ├── analytics.rs
│   │   │   ├── earnings.rs
│   │   │   └── expenses.rs
│   │   ├── db.rs               # AppState (SqlitePool)
│   │   ├── error.rs            # Serialisable AppError
│   │   ├── models.rs           # Rust data structs
│   │   └── lib.rs              # App entry point + setup
│   ├── migrations/             # SQL migration files (run on startup)
│   │   ├── ...001_create_earnings.sql
│   │   ├── ...002_create_expenses.sql
│   │   └── ...003_create_settings.sql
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
expenses (id, amount, date, category_type, custom_category, notes, is_recurring, frequency)
-- category_type: 'need' | 'want' | 'investment' | 'subscription'

-- Key-value app settings (reserved for future use)
settings (key, value)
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

All Tauri commands are async and return serialised errors as strings on failure.

| Command | Arguments | Returns |
|---|---|---|
| `add_earning` | `NewEarning` | `Earning` |
| `get_earnings` | `from?: string, to?: string` | `Earning[]` |
| `add_expense` | `NewExpense` | `Expense` |
| `get_expenses` | `from?: string, to?: string` | `Expense[]` |
| `get_dashboard_analytics` | — | `DashboardAnalytics` |

Date arguments use ISO-8601 format (`YYYY-MM-DD`). Passing `null` removes the filter.

---

## IDE Setup

- [VS Code](https://code.visualstudio.com/) with the [Tauri extension](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) and [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
