// AI inference for intake: suggestions only. Rules decide, a person confirms.
// Never infer temperature, holding time or use-by: missing evidence stays on hold.
const has = (s, words) => words.some((w) => new RegExp(`\\b${w}\\b`, "i").test(s));
const MEAT = ["chicken","beef","lamb","mutton","pork","bacon","ham","sausage","meat","turkey","duck","kebab","shawarma","biryani with chicken"];
const SEAFOOD = ["fish","shrimp","prawn","prawns","crab","salmon","tuna","seafood","squid","oyster"];
const ALCOHOL = ["wine","beer","alcohol","rum","vodka","whisky","whiskey","champagne"];
const ALLERGEN_WORDS = {
  milk: ["milk","cheese","cream","butter","yogurt","yoghurt","dairy","paneer","labneh","custard","ice cream"],
  gluten: ["bread","bun","pasta","noodle","noodles","flour","cake","pastry","pizza","sandwich","wrap","croissant","biscuit","cookie"],
  nuts: ["peanut","almond","cashew","walnut","pistachio","hazelnut","nut","nuts","satay"],
  eggs: ["egg","eggs","mayonnaise","mayo","omelette","omelet"],
  soy: ["soy","tofu","edamame","tempeh"],
  fish: ["fish","salmon","tuna","anchovy"],
  shellfish: ["shrimp","prawn","prawns","crab","lobster","oyster","mussel","shellfish"],
  sesame: ["sesame","tahini","hummus"],
};
export function inferDish(name = "", category = "") {
  const s = String(name).toLowerCase().trim();
  const allergens = Object.entries(ALLERGEN_WORDS).filter(([, w]) => has(s, w)).map(([k]) => k);
  if (category === "dairy" && !allergens.includes("milk")) allergens.push("milk");
  if (category === "seafood" && !allergens.some((a) => a === "fish" || a === "shellfish")) allergens.push("fish");
  const meat = has(s, MEAT) || category === "protein_meat";
  const seafood = has(s, SEAFOOD) || category === "seafood";
  const alcohol = has(s, ALCOHOL);
  const animal = meat || seafood || allergens.includes("milk") || allergens.includes("eggs");
  const known = s.length > 2 || !!category;
  let guessedCategory = category || "";
  if (!guessedCategory && known) {
    if (seafood) guessedCategory = "seafood";
    else if (meat) guessedCategory = "protein_meat";
    else if (has(s, ["bread","cake","pastry","croissant","bun","muffin"])) guessedCategory = "bakery";
    else if (has(s, ["salad","vegetable","vegetables","fruit","produce","trimmings","peels"])) guessedCategory = "produce";
    else if (has(s, ["juice","coffee","tea","milkshake","beverage","drink"])) guessedCategory = "beverages";
    else if (has(s, ["cheese","yogurt","yoghurt","cream","dairy"])) guessedCategory = "dairy";
    else if (s) guessedCategory = "prepared_meals";
  }
  const compostLike = has(s, ["peels","peelings","scraps","trimmings","grounds","compost"]);
  return {
    known,
    allergens,
    category: guessedCategory,
    // Halal can never be verified by inference. No meat/alcohol only means likely.
    halal: !known ? "unknown" : meat || alcohol ? "unknown" : "likely",
    halalReason: meat ? "Meat present — confirm halal source" : alcohol ? "Alcohol mentioned — review" : "No meat or alcohol in name/category",
    vegetarian: !known ? "unknown" : meat || seafood ? "no" : "likely",
    vegan: !known || animal ? "unknown" : "likely",
    destination: compostLike ? "compost" : "donation",
    destinationReason: compostLike ? "Trimmings/scraps usually compost" : "Edible surplus usually donation, safety permitting",
    confidence: s.length > 8 ? 0.82 : known ? 0.65 : 0,
    // Explicitly never invented:
    temp: null, hours: null, expired: null,
  };
}
export function safetyLight(lot, categoryMeta = {}) {
  if (lot.expired === true) return { level: "hold", reason: "Expired — hold for review" };
  if (lot.allergen_status === "unknown") return { level: "hold", reason: "Allergens unknown — hold" };
  if (lot.temp === "" || lot.temp == null || lot.hours === "" || lot.hours == null || lot.expired == null)
    return { level: "hold", reason: "Missing temperature, time or use-by evidence — hold" };
  const high = categoryMeta[lot.category]?.highRisk;
  if (high && +lot.temp > 5 && +lot.temp < 60) return { level: "hold", reason: "High-risk food in danger zone 5–60°C" };
  if (lot.packaging === "open") return { level: "amber", reason: "Open packaging — reviewer checks" };
  return { level: "green", reason: "Evidence complete — supervisor still approves" };
}

// Parse explicit facts the kitchen wrote in a note. These become confirm-each
// suggestions only — nothing is applied silently, and absent facts stay absent.
export function parseNote(text = "") {
  const s = String(text);
  const low = s.toLowerCase();
  const out = { allergens: [] };
  const kg = low.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilos?|kilograms?)\b/);
  const g = !kg && low.match(/(\d+(?:\.\d+)?)\s*(?:g|grams?)\b/);
  if (kg) out.grams = Math.round(+kg[1] * 1000);
  else if (g) out.grams = Math.round(+g[1]);
  const temp = low.match(/(-?\d+(?:\.\d+)?)\s*(?:°\s*)?[c℃]\b/) || low.match(/temp(?:erature)?\s*(?:is\s*)?(-?\d+(?:\.\d+)?)/);
  if (temp) out.temp = +temp[1];
  const hrs = low.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\b/) || low.match(/prepared\s+(\d+(?:\.\d+)?)\s*h\b/);
  const mins = !hrs && low.match(/prepared\s+(\d+)\s*(?:min|minutes?)\s+ago/);
  if (hrs) out.hours = +hrs[1];
  else if (mins) out.hours = Math.round((+mins[1] / 60) * 100) / 100;
  if (/\bsealed\b/.test(low)) out.packaging = "sealed";
  else if (/\bcovered\b/.test(low)) out.packaging = "covered";
  else if (/\bopen(?:\s+tray)?\b/.test(low)) out.packaging = "open";
  if (/\bexpired\b/.test(low)) out.expired = true;
  else if (/\bin date\b|\bwithin date\b|\buse[- ]by (?:today|tomorrow)\b/.test(low)) out.expired = false;
  const contains = low.match(/contains?\s+([a-z, and]+)/);
  const scope = contains ? contains[1] : low;
  out.allergens = Object.entries(ALLERGEN_WORDS).filter(([, w]) => has(scope, w)).map(([k]) => k);
  if (/\bno allergens?\b|\ballergen[- ]free\b/.test(low)) { out.allergens = []; out.allergen_status = "none"; }
  else if (out.allergens.length) out.allergen_status = "listed";
  if (/\bvegetarian\b/.test(low)) out.vegetarian = true;
  // Halal is never confirmed from a note alone; only flag for kitchen source check.
  if (/\bhalal\b/.test(low)) out.halalMentioned = true;
  // Name guess: text before the first fact, trimmed of quantities.
  const head = s.split(/[,;]/)[0].replace(/^\s*\d+(?:\.\d+)?\s*(?:kg|g)\s+(?:of\s+)?/i, "").trim();
  if (head && head.length > 2 && !/^\d/.test(head)) out.name = head.slice(0, 100);
  out.confidence = 0.9; // explicit written facts, still confirm-each
  out.provenance = "kitchen note (explicit text)";
  return out;
}
