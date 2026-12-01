export type GeoResult = {
  name: string;
  lat: number;
  lng: number;
  country?: string;
};

type NominatimItem = {
  display_name: string;
  lat: string;
  lon: string;
  address?: { country?: string };
};

// Sucht Orte nach Namen. Bitte nur auf Knopfdruck aufrufen, nicht bei jedem Tastendruck
// (die kostenlose Suche erlaubt nur wenige Anfragen pro Sekunde).
export async function searchPlaces(query: string): Promise<GeoResult[]> {
  const url =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&accept-language=de&q=" +
    encodeURIComponent(query);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Suche fehlgeschlagen (${res.status})`);
  const data = (await res.json()) as NominatimItem[];
  return data.map((d) => ({
    name: d.display_name,
    lat: Number(d.lat),
    lng: Number(d.lon),
    country: d.address?.country,
  }));
}

// Land zu Koordinaten ermitteln (z. B. nach dem Einfügen eines Maps-Links)
export async function reverseCountry(
  lat: number,
  lng: number
): Promise<string | undefined> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=5&accept-language=de&lat=${lat}&lon=${lng}`;
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const data = (await res.json()) as { address?: { country?: string } };
    return data.address?.country;
  } catch {
    return undefined;
  }
}