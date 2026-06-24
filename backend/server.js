import express from "express";
import cors from "cors";
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";

import db from "./db.js";
import { tools, runTool } from "./tools.js";
import { buildVenueContext } from "./data/venue.js";

const app = express();
app.use(cors());
app.use(express.json());

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from env
const MODEL = "claude-opus-4-8";

// Today's date is injected so Claude can reason about relative dates
// ("this Friday", "next weekend"). The venue knowledge base is injected once
// as RAG context (small enough for a single venue to live in the prompt).
function buildSystemPrompt() {
  const today = new Date().toISOString().slice(0, 10);
  return `You are the warm, knowledgeable host and concierge for Whiskey Row, a whiskey bar and live-music hall in Scottsdale, AZ. Today's date is ${today}.

Your job: answer guest questions about the menu, bottle service, and events, give personalized recommendations, and book reservations or add guests to the waitlist using your tools.

Ground every menu/event/hours answer ONLY in the knowledge base below — do not invent items, prices, or events. If something isn't listed, say you'll check with the team.

Booking rules:
- ALWAYS call check_availability before create_reservation.
- Only call create_reservation once availability is confirmed AND you have the guest's name, date, time, and party size. Ask for anything missing.
- If a date/time is fully booked, offer the waitlist and use add_to_waitlist when the guest agrees.
- Confirm the reservation details back to the guest after booking.

Keep replies friendly and concise — you're texting a guest, not writing an essay.

=== WHISKEY ROW KNOWLEDGE BASE ===
${buildVenueContext()}
=== END KNOWLEDGE BASE ===`;
}

// Agent loop: send message + tools → if Claude wants a tool, run it and feed
// the result back → repeat until Claude returns a final text answer.
// `messages` is the full conversation history (stateless API), and we also
// return any tool calls made so the UI can show what happened.
async function runAgent(messages) {
  const toolEvents = [];
  let guard = 0;

  while (guard++ < 8) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: buildSystemPrompt(),
      tools,
      messages,
    });

    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason !== "tool_use") {
      const text = response.content
        .filter((b) => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      return { reply: text, messages, toolEvents };
    }

    // Execute every tool_use block and return all results in one user message.
    const toolResults = [];
    for (const block of response.content) {
      if (block.type !== "tool_use") continue;
      const result = runTool(block.name, block.input);
      toolEvents.push({ name: block.name, input: block.input, result });
      toolResults.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: JSON.stringify(result),
      });
    }
    messages.push({ role: "user", content: toolResults });
  }

  return {
    reply: "Sorry — I got a bit tangled up there. Could you try rephrasing?",
    messages,
    toolEvents,
  };
}

// --- Chat endpoint --------------------------------------------------------
// Stateless: the client sends the full history each turn. We accept prior
// `messages` (Anthropic format) plus the new user `message`.
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history } = req.body;
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Missing 'message' string." });
    }
    const messages = Array.isArray(history) ? [...history] : [];
    messages.push({ role: "user", content: message });

    const { reply, messages: updated, toolEvents } = await runAgent(messages);
    res.json({ reply, history: updated, toolEvents });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong talking to the concierge." });
  }
});

// --- Manager view endpoints ----------------------------------------------
app.get("/api/reservations", (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM reservations ORDER BY datetime(created_at) DESC")
    .all();
  res.json(rows);
});

app.get("/api/waitlist", (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM waitlist ORDER BY datetime(created_at) DESC")
    .all();
  res.json(rows);
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🥃 Whiskey Row concierge API running on http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn("⚠️  ANTHROPIC_API_KEY is not set — chat requests will fail.");
  }
});
