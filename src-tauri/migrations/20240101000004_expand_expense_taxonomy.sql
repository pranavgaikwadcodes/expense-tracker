-- Expand category_type to include 'debt' and 'tax', and add subscription_type.
-- SQLite cannot ALTER a CHECK constraint in place, so we recreate the table.

CREATE TABLE expenses_new (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    amount            REAL    NOT NULL,
    date              TEXT    NOT NULL,
    category_type     TEXT    NOT NULL
                      CHECK(category_type IN ('need','want','investment','subscription','debt','tax')),
    custom_category   TEXT,
    notes             TEXT,
    is_recurring      INTEGER NOT NULL DEFAULT 0,
    frequency         TEXT,
    -- Only meaningful when category_type = 'subscription'.
    -- 'essential' -> counts toward Needs bucket; 'lifestyle' -> counts toward Wants bucket.
    subscription_type TEXT
                      CHECK(subscription_type IN ('essential','lifestyle'))
);

INSERT INTO expenses_new
    (id, amount, date, category_type, custom_category, notes, is_recurring, frequency)
SELECT  id, amount, date, category_type, custom_category, notes, is_recurring, frequency
FROM    expenses;

DROP TABLE expenses;

ALTER TABLE expenses_new RENAME TO expenses;
