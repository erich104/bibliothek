export type IngredientLine = {
  name: string;
  amount?: string;
  unit?: string;
};

export type ImportedRecipe = {
  title: string;
  imageUrl?: string;
  ingredients: IngredientLine[];
  steps: string[];
  servings?: number;
  minutes?: number;
  tags: string[];
  categoryHints: string[];
};

const UNITS = new Set([
  "g",
  "kg",
  "mg",
  "ml",
  "l",
  "dl",
  "cl",
  "el",
  "tl",
  "prise",
  "prisen",
  "pck",
  "päckchen",
  "pkg",
  "dose",
  "dosen",
  "bund",
  "stück",
  "stk",
  "zehe",
  "zehen",
  "scheibe",
  "scheiben",
  "tasse",
  "tassen",
  "becher",
  "cm",
  "msp",
  "messerspitze",
  "handvoll",
  "zweig",
  "zweige",
  "stängel",
  "kugel",
  "kugeln",
  "glas",
  "gläser",
  "blatt",
  "blätter",
  "kopf",
  "köpfe",
  "würfel",
  "cup",
  "cups",
  "tbsp",
  "tsp",
  "oz",
  "lb",
  "lbs",
]);

// HTML-Text in normalen Text umwandeln (Tags entfernen, Sonderzeichen auflösen)
function textOf(html: string, keepLines = false): string {
  const prepared = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|div)>/gi, "\n");
  const doc = new DOMParser().parseFromString(prepared, "text/html");
  const raw = doc.documentElement.textContent ?? "";
  return keepLines
    ? raw.replace(/[ \t]+/g, " ").trim()
    : raw.replace(/\s+/g, " ").trim();
}

function stringsOf(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (typeof v === "number") return [String(v)];
  if (Array.isArray(v)) return v.flatMap(stringsOf);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.name === "string") return [o.name];
  }
  return [];
}

// "200 g Mehl" -> Menge 200, Einheit g, Name Mehl
export function parseIngredient(raw: string): IngredientLine {
  const s = raw.replace(/\s+/g, " ").trim();
  const m = s.match(
    /^((?:\d+(?:[.,]\d+)?(?:\s+\d+\/\d+)?|\d+\/\d+|[½¼¾⅓⅔⅛])(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)\s*(.*)$/
  );
  if (!m) return { name: s };

  const amount = m[1].trim();
  let rest = m[2].trim();
  let unit: string | undefined;
  const w = rest.match(/^(\S+)\s*(.*)$/);
  if (w) {
    const key = w[1].toLowerCase().replace(/\.$/, "");
    if (UNITS.has(key)) {
      unit = w[1];
      rest = w[2].trim();
    }
  }
  return { amount, unit, name: rest || s };
}

// Schritte aus Text, Listen und HowTo-Strukturen einsammeln
function collectSteps(v: unknown, out: string[]): void {
  if (typeof v === "string") {
    for (const line of textOf(v, true).split("\n")) {
      const t = line.replace(/^\s*(?:schritt\s*)?\d+\s*[.):-]\s*/i, "").trim();
      if (t) out.push(t);
    }
    return;
  }
  if (Array.isArray(v)) {
    v.forEach((x) => collectSteps(x, out));
    return;
  }
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (o.itemListElement) {
      collectSteps(o.itemListElement, out);
    } else if (typeof o.text === "string") {
      collectSteps(o.text, out);
    } else if (typeof o.name === "string") {
      collectSteps(o.name, out);
    }
  }
}

// "PT1H30M" -> 90
function minutesFromIso(v: unknown): number | undefined {
  if (typeof v !== "string") return undefined;
  const m = v.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!m) return undefined;
  const total =
    (Number(m[1] ?? 0) * 24 + Number(m[2] ?? 0)) * 60 + Number(m[3] ?? 0);
  return total > 0 ? total : undefined;
}

function imageUrlOf(v: unknown, base: string): string | undefined {
  const first = Array.isArray(v) ? v[0] : v;
  let u: unknown = first;
  if (first && typeof first === "object") {
    const o = first as Record<string, unknown>;
    u = o.url ?? o["@id"];
  }
  if (typeof u !== "string") return undefined;
  try {
    return new URL(u, base).href;
  } catch {
    return undefined;
  }
}

function isRecipeType(t: unknown): boolean {
  if (typeof t === "string") {
    const s = t.toLowerCase();
    return s === "recipe" || s.endsWith("/recipe");
  }
  if (Array.isArray(t)) return t.some(isRecipeType);
  return false;
}

function findRecipe(node: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 6 || node === null || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n, depth + 1);
      if (r) return r;
    }
    return null;
  }
  const obj = node as Record<string, unknown>;
  if (isRecipeType(obj["@type"])) return obj;
  for (const key of ["@graph", "mainEntity", "itemListElement"]) {
    if (obj[key]) {
      const r = findRecipe(obj[key], depth + 1);
      if (r) return r;
    }
  }
  return null;
}

function mapRecipe(
  r: Record<string, unknown>,
  pageUrl: string
): ImportedRecipe | null {
  const title = textOf(stringsOf(r.name)[0] ?? "");
  const ingredients = stringsOf(r.recipeIngredient ?? r.ingredients)
    .map((s) => textOf(s))
    .filter(Boolean)
    .map(parseIngredient);
  const steps: string[] = [];
  collectSteps(r.recipeInstructions, steps);
  if (!title && ingredients.length === 0 && steps.length === 0) return null;

  let minutes = minutesFromIso(r.totalTime);
  if (!minutes) {
    const sum =
      (minutesFromIso(r.prepTime) ?? 0) + (minutesFromIso(r.cookTime) ?? 0);
    minutes = sum > 0 ? sum : undefined;
  }

  const yieldText = stringsOf(r.recipeYield).join(" ");
  const servings = Number(yieldText.match(/\d+/)?.[0]) || undefined;

  const tags = Array.from(
    new Set(
      stringsOf(r.keywords)
        .flatMap((k) => k.split(","))
        .map((k) => textOf(k))
        .filter((k) => k && k.length <= 24)
    )
  ).slice(0, 6);

  return {
    title: title || "Importiertes Rezept",
    imageUrl: imageUrlOf(r.image, pageUrl),
    ingredients,
    steps,
    servings,
    minutes,
    tags,
    categoryHints: stringsOf(r.recipeCategory).map((c) => textOf(c)),
  };
}

// Sucht in einer Webseite nach strukturierten Rezeptdaten (schema.org/Recipe)
export function extractRecipeFromHtml(
  html: string,
  pageUrl: string
): ImportedRecipe | null {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const scripts = Array.from(
    doc.querySelectorAll('script[type="application/ld+json"]')
  );
  for (const s of scripts) {
    const raw = s.textContent ?? "";
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      try {
        json = JSON.parse(raw.replace(/[\u0000-\u001f]+/g, " "));
      } catch {
        continue;
      }
    }
    const r = findRecipe(json);
    if (r) {
      const mapped = mapRecipe(r, pageUrl);
      if (mapped) return mapped;
    }
  }
  return null;
}

// Notlösung: Rezepttext mit Überschriften wie "Zutaten" und "Zubereitung"
export function extractRecipeFromText(text: string): ImportedRecipe | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return null;

  const isIngredientsHead = (l: string) => /^(zutaten|ingredients)\b/i.test(l);
  const isStepsHead = (l: string) =>
    /^(zubereitung|zubereitungsschritte|anleitung|schritte|directions|instructions|so wird)/i.test(
      l
    );
  const stripNumber = (l: string) =>
    l.replace(/^\s*(?:schritt\s*)?\d+\s*[.):-]\s*/i, "");

  const title = lines[0];
  const rest = lines.slice(1);
  const ingredients: IngredientLine[] = [];
  const steps: string[] = [];
  let mode: "none" | "ingredients" | "steps" = "none";
  let sawHeading = false;

  for (const line of rest) {
    if (isIngredientsHead(line)) {
      mode = "ingredients";
      sawHeading = true;
    } else if (isStepsHead(line)) {
      mode = "steps";
      sawHeading = true;
    } else if (mode === "ingredients") {
      ingredients.push(parseIngredient(line));
    } else if (mode === "steps") {
      steps.push(stripNumber(line));
    }
  }

  // Ohne Überschriften: alles nach dem Titel als Zubereitung
  if (!sawHeading) rest.forEach((l) => steps.push(stripNumber(l)));

  return { title, ingredients, steps, tags: [], categoryHints: [] };
}

const CATEGORY_WORDS: Record<string, string[]> = {
  Hauptgang: ["hauptgang", "hauptgericht", "hauptspeise", "main", "dinner", "mittagessen", "abendessen"],
  Vorspeise: ["vorspeise", "starter", "appetizer", "suppe", "salat", "snack"],
  Nachspeise: ["nachspeise", "dessert", "nachtisch", "süßspeise", "pudding"],
  Kuchen: ["kuchen", "torte", "backen", "cake", "gebäck", "plätzchen", "muffin"],
  Getränk: ["getränk", "drink", "cocktail", "smoothie"],
};

// Passende deiner Kategorien zu den Angaben der Rezeptseite
export function guessCategory(
  hints: string[],
  categories: string[]
): string | undefined {
  const text = hints.join(" ").toLowerCase();
  if (!text) return undefined;
  for (const c of categories) {
    if (text.includes(c.toLowerCase())) return c;
  }
  for (const [name, words] of Object.entries(CATEGORY_WORDS)) {
    if (categories.includes(name) && words.some((w) => text.includes(w))) {
      return name;
    }
  }
  return undefined;
}