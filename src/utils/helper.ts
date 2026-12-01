// Adresse deines Cloudflare-Helfers (kann in der Konfiguration überschrieben werden)
export const DEFAULT_HELPER_URL =
  "https://basislager-helfer.erich104git.workers.dev";

let helperUrl = DEFAULT_HELPER_URL;

export function setHelperUrl(url: string | undefined): void {
  const v = (url ?? "").trim().replace(/\/+$/, "");
  helperUrl = v || DEFAULT_HELPER_URL;
}

async function helperFetch(
  path: "page" | "image" | "resolve",
  target: string
): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${helperUrl}/${path}?url=${encodeURIComponent(target)}`);
  } catch {
    throw new Error(
      "Der Helfer ist nicht erreichbar. Prüfe die Adresse unter Konfiguration → Import."
    );
  }
  if (!res.ok) {
    let message = `Der Helfer antwortet mit Status ${res.status}.`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // Meldung bleibt allgemein
    }
    throw new Error(message);
  }
  return res;
}

// Webseite als Text holen
export async function fetchPage(url: string): Promise<string> {
  const res = await helperFetch("page", url);
  return await res.text();
}

// Bild holen (damit es verkleinert und gespeichert werden kann)
export async function fetchImageBlob(url: string): Promise<Blob> {
  const res = await helperFetch("image", url);
  return await res.blob();
}

// Google-Kurzlink in die lange Adresse auflösen
export async function resolveShortLink(url: string): Promise<string> {
  const res = await helperFetch("resolve", url);
  const data = (await res.json()) as { url?: string };
  if (!data.url) throw new Error("Kein Ziel gefunden.");
  return data.url;
}