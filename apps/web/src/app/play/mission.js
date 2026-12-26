import scenes from "./scenes.json";

// Only the scripted exercise runs here. No operational login, AI calls or dispatches.
export function begin(id = 1) {
  return {id, plan: null, recovery: null};
}

export function allocate(accepted) {
  // Retain C's first 8 kg and the canteen sale. At 10 kg, C can take
  // the balance alone. A full refusal needs B as well.
  const remaining = 22 - accepted;
  const b = remaining > 12 ? Math.min(16, remaining) : 0;
  return {A: accepted, B: b, C: 8 + remaining - b};
}

export function advance(state, to) {
  if (!scenes[state.id].actions.some(action => action.to === to)) return state;
  if ([1, 2, 8, 23, 25, 31, 32, 33].includes(to)) return begin(to);
  const next = {...state, id: to};
  if (to === 28 || to === 27) next.plan = allocate(to === 28 ? 22 : 10);
  if (to === 9 || to === 34 || to === 24) next.plan = allocate(0);
  if (to === 34) next.backup = true;
  if (to === 11) next.recovery = "feed";
  if (to === 22 || to === 26) next.recovery = "compost";
  return next;
}

export function receipts({id, plan, recovery}) {
  const rows = [];
  if (![11,12,22,24,26,38].includes(id)) return rows;
  if (plan) {
    for (const [site, kg] of Object.entries(plan)) {
      if (kg) rows.push(["Charity " + site, "Donation", kg]);
    }
  }
  if (recovery) rows.push([recovery === "feed" ? "Farm" : "Processor", recovery === "feed" ? "Feed" : "Trimmings", 8]);
  if (id !== 26) rows.push(["Processor", "Sauce", 4]);
  if (plan && id !== 11) rows.push(["Canteen", "Resale", 8]);
  return rows;
}

export function totals(rows) {
  const sum = data => data.reduce((total, row) => total + row[2], 0);
  const donated = sum(rows.filter(row => row[1] === "Donation"));
  return {weight: sum(rows), donated, meals: donated * 1000 / 400};
}
