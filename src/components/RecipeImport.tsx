import { useState } from "react";
import type { Recipe } from "../models/types";
import { fetchImageBlob, fetchPage } from "../utils/helper";
import {
  extractRecipeFromHtml,
  extractRecipeFromText,
  guessCategory,
} from "../utils/recipeImport";
import type { ImportedRecipe } from "../utils/recipeImport";
import { resizeImage } from "../utils/image";

type Props = {
  categories: string[];
  onCancel: () => void;
  onImported: (draft: Recipe) => void;
};

export default function RecipeImport({ categories, onCancel, onImported }: Props) {
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function toDraft(r: ImportedRecipe, source?: string) {
    let image: string | undefined;
    if (r.imageUrl) {
      try {
        const blob = await fetchImageBlob(r.imageUrl);
        image = await resizeImage(new File([blob], "bild", { type: blob.type }));
      } catch {
        // Ohne Bild weitermachen
      }
    }
    onImported({
      id: crypto.randomUUID(),
      title: r.title,
      category: guessCategory(r.categoryHints, categories),
      image,
      ingredients: r.ingredients,
      steps: r.steps,
      servings: r.servings,
      minutes: r.minutes,
      tags: r.tags,
      source,
      createdAt: new Date().toISOString(),
    });
  }

  async function importFromUrl() {
    const u = url.trim();
    if (!/^https?:\/\//i.test(u)) {
      setMessage("Bitte gib einen Link ein, der mit https:// beginnt.");
      return;
    }
    setBusy(true);
    setMessage("Seite wird abgerufen …");
    try {
      const html = await fetchPage(u);
      const r = extractRecipeFromHtml(html, u);
      if (!r) {
        setMessage(
          "Auf dieser Seite wurden keine Rezeptdaten gefunden. Du kannst das Rezept unten als Text einfügen."
        );
        return;
      }
      setMessage("Rezept gefunden, Bild wird geladen …");
      await toDraft(r, u);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Der Abruf ist fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  function importFromText() {
    const r = extractRecipeFromText(text);
    if (!r || (r.ingredients.length === 0 && r.steps.length === 0)) {
      setMessage("Im Text wurde nichts erkannt. Beginne mit dem Titel und nutze Überschriften wie „Zutaten“ und „Zubereitung“.");
      return;
    }
    toDraft(r, url.trim().startsWith("http") ? url.trim() : undefined);
  }

  return (
    <div>
      <h2>Rezept importieren</h2>

      <label>
        Link zum Rezept
        <div className="row">
          <input
            placeholder="https://…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !busy) importFromUrl();
            }}
          />
          <button className="primary" onClick={importFromUrl} disabled={busy}>
            {busy ? "Bitte warten …" : "Rezept abrufen"}
          </button>
        </div>
      </label>

      {message && <p className="muted">{message}</p>}

      <p className="muted">
        Die App liest die Rezeptdaten aus der Seite und füllt das Formular vor.
        Du prüfst alles und speicherst. Der Link wird als Quelle gespeichert.
      </p>

      <details className="settings-group">
        <summary>Stattdessen Text einfügen</summary>
        <div className="settings-body">
          <p className="muted">
            Beginne mit dem Titel in der ersten Zeile. Nutze Überschriften wie
            „Zutaten“ und „Zubereitung“, eine Zutat oder ein Schritt pro Zeile.
          </p>
          <textarea
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"Spaghetti Carbonara\nZutaten\n200 g Spaghetti\n100 g Speck\n2 Eier\nZubereitung\nSpaghetti kochen.\nSpeck anbraten."}
          />
          <div className="row" style={{ marginTop: 8 }}>
            <button onClick={importFromText}>Aus Text übernehmen</button>
          </div>
        </div>
      </details>

      <div className="row" style={{ marginTop: 16 }}>
        <button onClick={onCancel}>Abbrechen</button>
      </div>
    </div>
  );
}