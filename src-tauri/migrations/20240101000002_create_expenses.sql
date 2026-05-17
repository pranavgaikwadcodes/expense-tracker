CREATE TABLE IF NOT EXISTS expenses (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    amount          REAL    NOT NULL,
    date            TEXT    NOT NULL,
    category_type   TEXT    NOT NULL CHECK(category_type IN ('need', 'want', 'investment', 'subscription')),
    custom_category TEXT,
    notes           TEXT,
    is_recurring    INTEGER NOT NULL DEFAULT 0,
    frequency       TEXT
);
