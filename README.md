# 🥃 Whiskey Row — AI Venue Concierge (Demo)

A proof-of-concept guest concierge for **Whiskey Row** (a Restaurants Hospitality Group bar).
Guests chat with an AI host that answers menu / event / bottle-service questions grounded
in a venue knowledge base (RAG), and books reservations or joins a waitlist through **real
tool calls** that persist to a database.

> Built to the "Plan 1 — AI Venue Concierge" brief, with the requested stack:
> **Node + Express backend · React Native (Expo) frontend · SQLite database.**

---

## What it does

- **Grounded answers** — Claude answers questions using an injected menu + events doc; it
  won't invent items or prices (single-venue RAG via the system prompt).
- **Three working tools** — `check_availability`, `create_reservation`, `add_to_waitlist`.
  Claude decides when to call them; the server executes them against SQLite.
- **Validation layer** — Claude never writes to the DB directly. Tool executors re-check
  availability before confirming a booking, so a hallucinated slot can't double-book.
- **Manager view** — a second screen lists live reservations + waitlist, so bookings are
  visibly real.
- **Two demo paths seeded** — an open Friday (successful booking) and a sold-out New
  Year's Eve (waitlist fallback).

---

## Architecture

```
┌────────────────────┐     ┌───────────────────┐     ┌────────────────────┐
│  React Native app  │────▶│  Express /api/chat │────▶│  Claude API        │
│  (Expo)            │◀────│  agent loop        │◀────│  (tool calling)    │
│  · Concierge chat  │     └─────────┬─────────┘     └────────────────────┘
│  · Manager view    │               │
└────────────────────┘        ┌──────▼───────┐   ┌──────────────────────┐
                              │  Tool exec /   │──▶│  SQLite               │
                              │  validation    │   │  reservations,        │
                              └──────┬───────┘   │  waitlist, availability│
                                     │           └──────────────────────┘
                              ┌──────▼───────┐
                              │  RAG: menu +  │  (injected into system prompt)
                              │  events doc   │
                              └──────────────┘
```

**Agent loop:** send user message + system prompt (with menu/events context) + tools →
if Claude returns a `tool_use` block, execute it against the DB and return a `tool_result`
→ repeat until Claude returns a final text answer.

Model: **`claude-opus-4-8`** via the official `@anthropic-ai/sdk`.

---

## Project layout

```
backend/
  server.js        Express app + Claude agent loop + manager endpoints
  tools.js         Tool schemas + executors (the validation layer)
  db.js            SQLite setup + seeded availability
  data/venue.js    Whiskey Row menu / events / hours (the RAG knowledge base)
frontend/
  App.js           Concierge chat + Manager view (single screen, two tabs)
  config.js        Backend URL (set your LAN IP for a physical phone)
```

---

## Run it

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # then paste your key into .env
# ANTHROPIC_API_KEY=sk-ant-...  (get one at https://console.anthropic.com/)
npm start
```

The API comes up on `http://localhost:3001`. A `whiskeyrow.db` SQLite file is created and
seeded automatically on first run.

Quick check (no app needed):

```bash
curl -s localhost:3001/api/health
curl -s -X POST localhost:3001/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"What bottle service do you recommend for a birthday of 8?"}'
```

### 2. Frontend (Expo)

```bash
cd frontend
npm install
npm start        # then press w (web), i (iOS sim), or a (Android emulator)
```

**Physical phone (Expo Go):** `localhost` points at the phone, not your computer. Edit
`frontend/config.js` (or set `EXPO_PUBLIC_API_URL`) to your machine's LAN IP, e.g.
`http://192.168.1.42:3001`, and make sure the phone is on the same Wi-Fi.

---

## Demo script (~3 min)

1. **Menu question** — "What's a good whiskey flight for someone new to bourbon?"
   → grounded recommendation from the knowledge base.
2. **Bottle-service rec** — "It's my buddy's 30th, party of 8 — what should we get?"
   → suggests the Tier 2 "Headliner" package.
3. **Successful booking** — "Book us a table Friday June 26 at 9pm, 8 people, name Marcus."
   → Claude checks availability, books it. Open the **Manager** tab → it's there.
4. **Waitlist fallback** — "Can we get a table for New Year's Eve, party of 4, name Riley?"
   → it's sold out, Claude offers the waitlist → confirm → see it land in **Manager**.

---

## Design notes / talking points

- **Why prompt-as-RAG?** A single venue's menu fits comfortably in the system prompt — no
  vector DB needed, which is cheaper and lower-latency. At multi-venue scale you'd switch to
  embeddings + retrieval and per-venue prompt caching to control token cost.
- **Reliability** — Claude proposes tool calls; only `tools.js` touches the DB, and
  `create_reservation` re-validates availability before inserting. Claude can't write a
  booking the data doesn't support.
- **Stateless API** — the client sends the full conversation history each turn, matching the
  Messages API model.

## Roadmap (this is a v0)

- Real availability integration with the venue's booking system + idempotency keys.
- Payments / deposits for bottle service.
- SMS / email confirmations.
- Multi-venue with retrieval + per-venue prompt caching.
- Auth + an ops analytics dashboard fed by what guests ask for.

---

_Cut from v0 (intentionally): payments, SMS, multi-venue, auth._
