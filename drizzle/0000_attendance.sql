CREATE TABLE people (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  team TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id),
  code TEXT NOT NULL,
  start TEXT NOT NULL,
  end TEXT NOT NULL,
  minutes INTEGER,
  old_shift TEXT,
  new_shift TEXT,
  mark TEXT,
  status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  change_type TEXT,
  partner_id INTEGER REFERENCES people(id),
  approved_by TEXT
);
--> statement-breakpoint
CREATE INDEX events_period ON events(code, start, end);
--> statement-breakpoint
CREATE UNIQUE INDEX one_tardy_per_day ON events(person_id, start) WHERE code = 'T';
--> statement-breakpoint
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
