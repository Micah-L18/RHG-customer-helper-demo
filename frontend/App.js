import { useState, useEffect, useRef, useCallback } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from "react-native";
import { API_URL } from "./config";

const GOLD = "#C8962E";
const DARK = "#16130F";
const PANEL = "#211C16";
const CREAM = "#F4F1EA";

export default function App() {
  const [tab, setTab] = useState("concierge");
  return (
    <SafeAreaView style={styles.app}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <Text style={styles.brand}>WHISKEY ROW</Text>
        <Text style={styles.brandSub}>AI Concierge · Scottsdale</Text>
      </View>
      <View style={styles.tabs}>
        <TabButton label="Concierge" active={tab === "concierge"} onPress={() => setTab("concierge")} />
        <TabButton label="Manager" active={tab === "manager"} onPress={() => setTab("manager")} />
      </View>
      {tab === "concierge" ? <Concierge /> : <Manager />}
    </SafeAreaView>
  );
}

function TabButton({ label, active, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.tab, active && styles.tabActive]}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

// --- Concierge chat -------------------------------------------------------
const GREETING = {
  role: "assistant",
  text: "Welcome to Whiskey Row! 🥃 I'm your concierge. Ask me about the menu, bottle service, or our upcoming live shows — or let me book you a table. What can I do for you?",
};

function Concierge() {
  const [messages, setMessages] = useState([GREETING]); // display only
  const [apiHistory, setApiHistory] = useState([]); // opaque Anthropic history
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  const scrollDown = useCallback(() => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }, []);
  useEffect(scrollDown, [messages, loading, scrollDown]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text }]);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history: apiHistory }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setApiHistory(data.history || []);
      const events = data.toolEvents || [];
      setMessages((m) => [
        ...m,
        ...events.map((e) => ({ role: "tool", text: describeTool(e) })),
        { role: "assistant", text: data.reply || "…" },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: `⚠️ ${err.message}. Is the backend running at ${API_URL}?` },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
    >
      <ScrollView ref={scrollRef} style={styles.chat} contentContainerStyle={styles.chatContent}>
        {messages.map((m, i) => (
          <Bubble key={i} msg={m} />
        ))}
        {loading && (
          <View style={[styles.bubble, styles.bubbleBot]}>
            <ActivityIndicator color={GOLD} />
          </View>
        )}
      </ScrollView>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Ask the concierge…"
          placeholderTextColor="#8A8175"
          onSubmitEditing={send}
          returnKeyType="send"
          editable={!loading}
        />
        <TouchableOpacity style={styles.sendBtn} onPress={send} disabled={loading}>
          <Text style={styles.sendText}>Send</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

function describeTool(e) {
  const i = e.input || {};
  switch (e.name) {
    case "check_availability":
      return `🔎 Checked availability — ${i.date}${i.time ? " " + i.time : ""}, party of ${i.party_size}`;
    case "create_reservation":
      return e.result?.success
        ? `✅ Reservation booked — ${i.name}, ${i.date} ${i.time}, party of ${i.party_size}`
        : `⛔ Couldn't book that slot`;
    case "add_to_waitlist":
      return `📝 Added to waitlist — ${i.name}, ${i.date}, party of ${i.party_size}`;
    default:
      return `⚙️ ${e.name}`;
  }
}

function Bubble({ msg }) {
  if (msg.role === "tool") {
    return (
      <View style={styles.toolPill}>
        <Text style={styles.toolText}>{msg.text}</Text>
      </View>
    );
  }
  const isUser = msg.role === "user";
  return (
    <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleBot]}>
      <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>{msg.text}</Text>
    </View>
  );
}

// --- Manager view ---------------------------------------------------------
function Manager() {
  const [reservations, setReservations] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [r, w] = await Promise.all([
        fetch(`${API_URL}/api/reservations`).then((x) => x.json()),
        fetch(`${API_URL}/api/waitlist`).then((x) => x.json()),
      ]);
      setReservations(r);
      setWaitlist(w);
    } catch {
      setError(`Couldn't reach the backend at ${API_URL}`);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.managerContent}>
      <View style={styles.managerHead}>
        <Text style={styles.sectionTitle}>Bookings</Text>
        <TouchableOpacity onPress={load} style={styles.refreshBtn}>
          <Text style={styles.refreshText}>↻ Refresh</Text>
        </TouchableOpacity>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      {loading && <ActivityIndicator color={GOLD} style={{ marginTop: 20 }} />}

      <Text style={styles.subhead}>Reservations ({reservations.length})</Text>
      {reservations.length === 0 && !loading && <Text style={styles.empty}>No reservations yet.</Text>}
      {reservations.map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.cardName}>{r.name}</Text>
          <Text style={styles.cardLine}>
            {r.date} · {r.time} · party of {r.party_size}
          </Text>
          {r.notes ? <Text style={styles.cardNotes}>“{r.notes}”</Text> : null}
        </View>
      ))}

      <Text style={[styles.subhead, { marginTop: 24 }]}>Waitlist ({waitlist.length})</Text>
      {waitlist.length === 0 && !loading && <Text style={styles.empty}>Waitlist is empty.</Text>}
      {waitlist.map((w) => (
        <View key={w.id} style={[styles.card, styles.cardWait]}>
          <Text style={styles.cardName}>{w.name}</Text>
          <Text style={styles.cardLine}>
            {w.date} · party of {w.party_size}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: DARK },
  flex: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  brand: { color: GOLD, fontSize: 26, fontWeight: "800", letterSpacing: 3 },
  brandSub: { color: "#9A9082", fontSize: 12, letterSpacing: 1, marginTop: 2 },
  tabs: { flexDirection: "row", paddingHorizontal: 16, gap: 10, marginBottom: 6 },
  tab: { paddingVertical: 8, paddingHorizontal: 18, borderRadius: 20, backgroundColor: PANEL },
  tabActive: { backgroundColor: GOLD },
  tabText: { color: "#B8AE9E", fontWeight: "600" },
  tabTextActive: { color: DARK },

  chat: { flex: 1 },
  chatContent: { padding: 16, paddingBottom: 8 },
  bubble: { maxWidth: "82%", borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14, marginVertical: 5 },
  bubbleBot: { backgroundColor: PANEL, alignSelf: "flex-start", borderTopLeftRadius: 4 },
  bubbleUser: { backgroundColor: GOLD, alignSelf: "flex-end", borderTopRightRadius: 4 },
  bubbleText: { color: CREAM, fontSize: 15, lineHeight: 21 },
  bubbleTextUser: { color: DARK },
  toolPill: { alignSelf: "center", backgroundColor: "#2C2419", borderRadius: 12, paddingVertical: 6, paddingHorizontal: 12, marginVertical: 4 },
  toolText: { color: GOLD, fontSize: 12, fontStyle: "italic" },

  inputRow: { flexDirection: "row", padding: 12, gap: 10, borderTopWidth: 1, borderTopColor: "#2A241C", backgroundColor: DARK },
  input: { flex: 1, backgroundColor: PANEL, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, color: CREAM, fontSize: 15 },
  sendBtn: { backgroundColor: GOLD, borderRadius: 22, paddingHorizontal: 18, justifyContent: "center" },
  sendText: { color: DARK, fontWeight: "700" },

  managerContent: { padding: 16, paddingBottom: 40 },
  managerHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { color: CREAM, fontSize: 20, fontWeight: "700" },
  refreshBtn: { backgroundColor: PANEL, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 14 },
  refreshText: { color: GOLD, fontWeight: "600" },
  subhead: { color: GOLD, fontSize: 14, fontWeight: "700", letterSpacing: 1, marginTop: 16, marginBottom: 8, textTransform: "uppercase" },
  empty: { color: "#7C7367", fontStyle: "italic" },
  error: { color: "#E0786A", marginTop: 12 },
  card: { backgroundColor: PANEL, borderRadius: 14, padding: 14, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: GOLD },
  cardWait: { borderLeftColor: "#7C7367" },
  cardName: { color: CREAM, fontSize: 16, fontWeight: "700" },
  cardLine: { color: "#B8AE9E", marginTop: 3 },
  cardNotes: { color: "#9A9082", fontStyle: "italic", marginTop: 4 },
});
