// Whiskey Row — venue knowledge base.
// For a single venue this is small enough to inject directly into the system
// prompt (prompt-as-RAG). At multi-venue scale you'd move this to a vector
// store + retrieval; see README "Roadmap".

export const VENUE = {
  name: "Whiskey Row",
  city: "Scottsdale, AZ",
  tagline:
    "A high-energy whiskey bar and live-music hall — Nashville bar culture meets the desert.",
  hours: {
    "Mon–Wed": "4:00 PM – 12:00 AM",
    "Thu": "4:00 PM – 2:00 AM",
    "Fri–Sat": "2:00 PM – 2:00 AM",
    "Sun": "12:00 PM – 12:00 AM",
  },
  dressCode:
    "Casual-chic. No athletic wear, no flip-flops after 8 PM. Bottle-service tables trend dressier.",
};

export const MENU = {
  whiskeyFlights: [
    { name: "Bourbon Trail Flight", price: 32, notes: "Buffalo Trace, Woodford Reserve, Angel's Envy — pours of 0.75 oz each." },
    { name: "Top Shelf Flight", price: 58, notes: "Blanton's, Eagle Rare 10yr, Michter's 10yr Bourbon." },
    { name: "Rye Renegade Flight", price: 36, notes: "Bulleit Rye, Sazerac Rye, High West Double Rye." },
  ],
  cocktails: [
    { name: "Smoked Old Fashioned", price: 18, notes: "Bulleit Bourbon, demerara, bitters, applewood smoke. House signature." },
    { name: "Desert Paloma", price: 15, notes: "Blanco tequila, grapefruit, lime, agave, soda." },
    { name: "Nashville Mule", price: 14, notes: "Tennessee whiskey, ginger beer, lime." },
    { name: "Prickly Pear Margarita", price: 16, notes: "Reposado, prickly pear, lime, Tajín rim." },
  ],
  food: [
    { name: "Nashville Hot Chicken Sliders", price: 17, notes: "Three sliders, comeback sauce, pickles." },
    { name: "Brisket Loaded Fries", price: 16, notes: "Smoked brisket, queso, scallion, BBQ drizzle." },
    { name: "Pretzel Bites & Beer Cheese", price: 12, notes: "Warm pretzels, lager beer cheese." },
    { name: "Bourbon Glazed Wings", price: 15, notes: "One pound, bourbon-bbq or hot honey." },
    { name: "Smoked Brisket Board", price: 28, notes: "Half pound brisket, cornbread, slaw, pickles. Shareable." },
  ],
  bottleService: [
    { name: "Tier 1 — The Welcome", price: 350, notes: "One premium bottle (Tito's, Bacardí, or Espolòn), mixers, reserved high-top for up to 6. Great for casual groups." },
    { name: "Tier 2 — The Headliner", price: 650, notes: "Two bottles incl. one top-shelf whiskey (Woodford or Don Julio Blanco), mixers, dedicated server, stage-side table for up to 10. Most popular for birthdays." },
    { name: "Tier 3 — The Encore", price: 1200, notes: "Three bottles incl. Blanton's + Don Julio 1942, champagne welcome, premium booth for up to 14, sparkler presentation. Best for big celebrations." },
  ],
};

export const EVENTS = [
  { date: "2026-06-26", title: "Friday Live: The Copper Spurs", time: "9:00 PM", notes: "Live country-rock band. No cover before 8 PM." },
  { date: "2026-06-27", title: "Saturday Headliner: DJ Mesa", time: "10:00 PM", notes: "Open-format DJ. $10 cover after 9 PM." },
  { date: "2026-07-04", title: "Independence Day Rooftop Party", time: "7:00 PM", notes: "Firework views from the rooftop, holiday cocktail menu. Bottle service strongly recommended — books out fast." },
  { date: "2026-07-12", title: "Whiskey 101 Tasting Class", time: "6:00 PM", notes: "Guided tasting of 5 whiskeys with the head bartender. $45/person, reservation required." },
  { date: "2026-12-31", title: "New Year's Eve Gala", time: "8:00 PM", notes: "Champagne toast, live band + DJ, premium open bar packages. SOLD OUT for general tables — waitlist only." },
];

// Render the knowledge base as a compact text block for the system prompt.
export function buildVenueContext() {
  const lines = [];
  lines.push(`VENUE: ${VENUE.name} — ${VENUE.city}`);
  lines.push(VENUE.tagline);
  lines.push("");
  lines.push("HOURS:");
  for (const [days, h] of Object.entries(VENUE.hours)) lines.push(`  ${days}: ${h}`);
  lines.push(`DRESS CODE: ${VENUE.dressCode}`);
  lines.push("");
  lines.push("WHISKEY FLIGHTS:");
  for (const i of MENU.whiskeyFlights) lines.push(`  - ${i.name} ($${i.price}): ${i.notes}`);
  lines.push("COCKTAILS:");
  for (const i of MENU.cocktails) lines.push(`  - ${i.name} ($${i.price}): ${i.notes}`);
  lines.push("FOOD:");
  for (const i of MENU.food) lines.push(`  - ${i.name} ($${i.price}): ${i.notes}`);
  lines.push("BOTTLE SERVICE:");
  for (const i of MENU.bottleService) lines.push(`  - ${i.name} ($${i.price}): ${i.notes}`);
  lines.push("");
  lines.push("UPCOMING EVENTS:");
  for (const e of EVENTS) lines.push(`  - ${e.date} — ${e.title} @ ${e.time}: ${e.notes}`);
  return lines.join("\n");
}
