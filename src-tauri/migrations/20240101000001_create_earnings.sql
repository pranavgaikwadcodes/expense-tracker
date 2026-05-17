CREATE TABLE IF NOT EXISTS earnings (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    amount   REAL    NOT NULL,
    source   TEXT    NOT NULL,
    date     TEXT    NOT NULL,
    category TEXT,
    notes    TEXT
);
