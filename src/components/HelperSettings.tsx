import { useState } from "react";
import type { Library } from "../models/types";
import { DEFAULT_HELPER_URL } from "../utils/helper";

type Props = {
  library: Library;
  onChange: (library: Library) => void;
};

export default function HelperSettings({ library, onChange }: Props) {
  const saved = library.settings.helperUrl ?? "";
  const [text, setText] = useState(saved);
  const [status, setStatus] = useState("");

  function commit() {
    const v = text.trim().replace(/\/+$/, "");
    if (v === saved) return;
    if (v && !/^https:\/\//i.test(v)) {
      setStatus("Die Adresse muss mit https:// beginnen.");
      return;
    }
    setStatus("");
    onChange({
      ...library,
      settings: { ...library.settings, helperUrl: v || undefined },
    });
  }

  async function test() {
    const base = (text.trim() || DEFAULT_HELPER_URL).replace(/\/+$/, "");
    setStatus("Teste …");
    try {
      const res = await fetch(`${base}/ping`);
      const body = await res.text();
      setStatus(res.ok ? `✓ ${body}` : `Antwort mit Status ${res.status}.`);
    } catch {
      setStatus("Keine Verbindung. Prüfe die Adresse.");
    }
  }

  return (
    <details className="settings-group">
      <summary>Import</summary>
      <div className="settings-body">
        <h3>Helfer (Cloudflare)</h3>
        <p className="muted">
          Der Helfer holt Rezeptseiten und Bilder für den Import und löst
          Google-Maps-Kurzlinks auf. Leer lassen, um die voreingestellte Adresse
          zu nutzen.
        </p>
        <label style={{ marginTop: 0 }}>
          Adresse des Helfers
          <input
            value={text}
            placeholder={DEFAULT_HELPER_URL}
            onChange={(e) => setText(e.target.value)}
            onBlur={commit}
          />
        </label>
        <div className="row" style={{ marginTop: 8 }}>
          <button onClick={test}>Verbindung testen</button>
        </div>
        {status && <p className="muted">{status}</p>}
      </div>
    </details>
  );
}