// Tool definitions (Claude function-calling schemas) + their server-side
// executors. The executors are the validation layer between Claude and the DB —
// Claude proposes a tool call, but only this code touches SQLite.
import db, { DEFAULT_CAPACITY } from "./db.js";

export const tools = [
  {
    name: "check_availability",
    description:
      "Check table/reservation availability at Whiskey Row for a given date, party size, and (optionally) time. Always call this before creating a reservation.",
    input_schema: {
      type: "object",
      properties: {
        date: { type: "string", description: "ISO date, e.g. 2026-06-26" },
        party_size: { type: "integer", description: "Number of guests" },
        time: { type: "string", description: "Requested time in 24h HH:MM, e.g. 21:00" },
      },
      required: ["date", "party_size"],
    },
  },
  {
    name: "create_reservation",
    description:
      "Create a confirmed reservation. Only call this AFTER check_availability confirms a slot is open.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Guest name on the reservation" },
        date: { type: "string", description: "ISO date" },
        time: { type: "string", description: "Time in 24h HH:MM" },
        party_size: { type: "integer" },
        notes: { type: "string", description: "Bottle service tier, occasion, seating preference, etc." },
      },
      required: ["name", "date", "time", "party_size"],
    },
  },
  {
    name: "add_to_waitlist",
    description:
      "Add a guest to the waitlist when no availability exists for their requested date.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        date: { type: "string", description: "ISO date" },
        party_size: { type: "integer" },
      },
      required: ["name", "date", "party_size"],
    },
  },
];

const slotsForDate = db.prepare(
  "SELECT time, seats_remaining FROM availability WHERE date = ? ORDER BY time"
);
const slotForDateTime = db.prepare(
  "SELECT seats_remaining FROM availability WHERE date = ? AND time = ?"
);

function checkAvailability({ date, party_size, time }) {
  if (time) {
    const row = slotForDateTime.get(date, time);
    const seats = row ? row.seats_remaining : DEFAULT_CAPACITY;
    return {
      date,
      time,
      party_size,
      available: seats >= party_size,
      seats_remaining: seats,
    };
  }

  // No specific time: report which seeded slots can fit the party.
  const rows = slotsForDate.all(date);
  if (rows.length === 0) {
    // No seeded constraints for this date — treat as wide open.
    return {
      date,
      party_size,
      available: true,
      open_times: ["19:00", "20:00", "21:00", "22:00"],
      note: "Open seating available — pick any time.",
    };
  }
  const openTimes = rows
    .filter((r) => r.seats_remaining >= party_size)
    .map((r) => r.time);
  return {
    date,
    party_size,
    available: openTimes.length > 0,
    open_times: openTimes,
  };
}

const insertReservation = db.prepare(
  "INSERT INTO reservations (name, date, time, party_size, notes) VALUES (?, ?, ?, ?, ?)"
);
const decrementSeats = db.prepare(
  "UPDATE availability SET seats_remaining = MAX(0, seats_remaining - ?) WHERE date = ? AND time = ?"
);

function createReservation({ name, date, time, party_size, notes }) {
  // Guard: never confirm a booking into a slot that can't hold the party.
  const slot = slotForDateTime.get(date, time);
  const seats = slot ? slot.seats_remaining : DEFAULT_CAPACITY;
  if (seats < party_size) {
    return {
      success: false,
      reason: "no_availability",
      message: `That slot can't seat ${party_size}. Offer the waitlist or a different time.`,
    };
  }
  const info = insertReservation.run(name, date, time, party_size, notes ?? null);
  if (slot) decrementSeats.run(party_size, date, time);
  return {
    success: true,
    reservation_id: info.lastInsertRowid,
    name,
    date,
    time,
    party_size,
    notes: notes ?? null,
  };
}

const insertWaitlist = db.prepare(
  "INSERT INTO waitlist (name, date, party_size) VALUES (?, ?, ?)"
);

function addToWaitlist({ name, date, party_size }) {
  const info = insertWaitlist.run(name, date, party_size);
  return { success: true, waitlist_id: info.lastInsertRowid, name, date, party_size };
}

// Dispatch a tool_use block from Claude to its executor. Returns a JSON-able result.
export function runTool(name, input) {
  switch (name) {
    case "check_availability":
      return checkAvailability(input);
    case "create_reservation":
      return createReservation(input);
    case "add_to_waitlist":
      return addToWaitlist(input);
    default:
      return { error: `Unknown tool: ${name}` };
  }
}
