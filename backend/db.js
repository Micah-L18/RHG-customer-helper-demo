// SQLite persistence layer (better-sqlite3 — synchronous, zero-ops for a demo).
// Tables: reservations, waitlist, availability.
import Database from "better-sqlite3";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const db = new Database(join(__dirname, "whiskeyrow.db"));
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    party_size INTEGER NOT NULL,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS waitlist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    date TEXT NOT NULL,
    party_size INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- seats_remaining per (date, time) slot. Missing rows fall back to DEFAULT_CAPACITY.
  CREATE TABLE IF NOT EXISTS availability (
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    seats_remaining INTEGER NOT NULL,
    PRIMARY KEY (date, time)
  );
`);

export const DEFAULT_CAPACITY = 40;

// Seed availability so the demo can show BOTH a successful booking and a
// fully-booked → waitlist fallback. Idempotent: only seeds once.
function seedAvailability() {
  const count = db.prepare("SELECT COUNT(*) AS n FROM availability").get().n;
  if (count > 0) return;

  const insert = db.prepare(
    "INSERT INTO availability (date, time, seats_remaining) VALUES (?, ?, ?)"
  );
  const seed = db.transaction((rows) => {
    for (const r of rows) insert.run(r.date, r.time, r.seats);
  });

  const slots = ["19:00", "20:00", "21:00", "22:00"];
  const rows = [];

  // A normal Friday with open tables (happy path).
  for (const t of slots) rows.push({ date: "2026-06-26", time: t, seats: 24 });
  // A busy Saturday — tight but bookable for small parties.
  for (const t of slots) rows.push({ date: "2026-06-27", time: t, seats: 6 });
  // New Year's Eve — fully booked, forces the waitlist path.
  for (const t of ["20:00", "21:00", "22:00", "23:00"])
    rows.push({ date: "2026-12-31", time: t, seats: 0 });

  seed(rows);
}
seedAvailability();

export default db;
