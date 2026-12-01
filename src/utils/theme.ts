import type { ThemeId } from "../models/types";

export const THEMES: {
  id: ThemeId;
  label: string;
  description: string;
  colors: string[];
}[] = [
  {
    id: "standard",
    label: "Standard",
    description: "das bisherige Aussehen",
    colors: ["#fafaf7", "#2f6f4f", "#ffffff"],
  },
  {
    id: "paper",
    label: "Schlicht",
    description: "Papier und Tinte, ruhig und flach",
    colors: ["#f7f6f2", "#1f2937", "#2f6f4f"],
  },
  {
    id: "night",
    label: "Nachtkarte",
    description: "dunkel mit Leuchtfarben, Navigation unten",
    colors: ["#0b1220", "#fbbf24", "#22d3ee"],
  },
  {
    id: "sticker",
    label: "Lagerfeuer",
    description: "bunt und rund, mit Emojis und Konfetti",
    colors: ["#fff7e6", "#ff6b6b", "#4ecdc4", "#ffd23f"],
  },
];

const KEY = "basislager-theme";

const BROWSER_COLOR: Record<ThemeId, string> = {
  standard: "#2f6f4f",
  paper: "#f7f6f2",
  night: "#0b1220",
  sticker: "#fff7e6",
};

function isThemeId(v: unknown): v is ThemeId {
  return THEMES.some((t) => t.id === v);
}

// Design anwenden und auf diesem Gerät merken
export function applyTheme(id: ThemeId): void {
  const root = document.documentElement;
  if (id === "standard") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", id);

  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", BROWSER_COLOR[id]);

  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Merken nicht möglich, ist nicht schlimm
  }
}

// Zuletzt auf diesem Gerät benutztes Design
export function loadSavedTheme(): ThemeId {
  try {
    const v = localStorage.getItem(KEY);
    return isThemeId(v) ? v : "standard";
  } catch {
    return "standard";
  }
}

// Konfetti beim Abhaken (nur im Design "Lagerfeuer")
function burst(x: number, y: number): void {
  const colors = ["#ff6b6b", "#ffd23f", "#4ecdc4", "#7b6cf6", "#ff9f1c"];
  const count = 14;
  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    el.className = "confetti-piece";
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.background = colors[i % colors.length];
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const dist = 40 + Math.random() * 40;
    el.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    el.style.setProperty("--dy", `${Math.sin(angle) * dist - 20}px`);
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 800);
  }
}

export function initThemeEffects(): void {
  document.addEventListener("change", (e) => {
    if (document.documentElement.getAttribute("data-theme") !== "sticker") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || t.type !== "checkbox" || !t.checked) {
      return;
    }
    const r = t.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2);
  });
}