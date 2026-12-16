ALTER TABLE people ADD COLUMN roster_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX people_roster_key ON people(roster_key);
--> statement-breakpoint
CREATE VIEW current_people AS
SELECT id, name, role, team
FROM people
WHERE roster_key IS NOT NULL
   OR NOT EXISTS (SELECT 1 FROM settings WHERE key = 'staff-roster');
