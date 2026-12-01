export type MapsResult =
  | { kind: "place"; lat: number; lng: number; name?: string }
  | { kind: "short" } // Kurzlink oder Link ohne Koordinaten
  | { kind: "none" };

function valid(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

// Erkennt Koordinaten, Google-Maps-Links und Apple-Karten-Links
export function parseMapsInput(input: string): MapsResult {
  const text = input.trim();
  if (!text) return { kind: "none" };

  // 1) Nur Koordinaten, z. B. "47.4979, 19.0402"
  const plain = text.match(
    /^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/
  );
  if (plain) {
    const lat = Number(plain[1]);
    const lng = Number(plain[2]);
    return valid(lat, lng) ? { kind: "place", lat, lng } : { kind: "none" };
  }

  // 2) Links
  if (!/^https?:\/\//i.test(text)) return { kind: "none" };
  if (/(maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs|share\.google)/i.test(text)) {
    return { kind: "short" };
  }

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { kind: "none" };
  }
  const host = url.hostname.toLowerCase();
  const isGoogleMaps =
    host.includes("google.") &&
    (host.startsWith("maps.") || url.pathname.startsWith("/maps"));
  const isAppleMaps = host === "maps.apple.com";
  if (!isGoogleMaps && !isAppleMaps) return { kind: "none" };
  if (isAppleMaps && url.pathname.startsWith("/p/")) return { kind: "short" };

  let full = url.href;
  try {
    full = decodeURIComponent(full);
  } catch {
    // Adresse bleibt unverändert
  }

  // Koordinaten: erst der genaue Ortspunkt, dann der Kartenmittelpunkt, dann Parameter
  let m: RegExpMatchArray | null = full.match(
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/
  );
  if (!m) m = full.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (!m) {
    for (const key of ["q", "ll", "query", "destination", "center", "sll"]) {
      const v = url.searchParams.get(key);
      const mm = v
        ? v.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/)
        : null;
      if (mm) {
        m = mm;
        break;
      }
    }
  }
  if (!m) return { kind: "none" };

  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (!valid(lat, lng)) return { kind: "none" };

  // Name aus dem Link (Google: /maps/place/NAME/, Apple: q=NAME)
  let name: string | undefined;
  const placeMatch = url.pathname.match(/\/maps\/place\/([^/]+)/);
  if (placeMatch) {
    const raw = placeMatch[1].replace(/\+/g, " ");
    try {
      name = decodeURIComponent(raw);
    } catch {
      name = raw;
    }
  }
  if (!name) {
    const q = url.searchParams.get("q");
    if (q && !/^-?\d/.test(q)) name = q;
  }
  if (name) {
    name = name.split(",")[0].trim();
    // Reine Koordinatenangaben (z. B. 47°29'52"N) sind kein Name
    if (!name || /^[\d°'"′″.,\s+NSEWnsew-]+$/.test(name)) name = undefined;
  }

  return { kind: "place", lat, lng, name };
}