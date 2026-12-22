/**
 * Tema del sito: tre colori "grezzi" applicati come variabili CSS.
 * Testo e accent sono resi con mix-blend-mode: difference, quindi il colore
 * visibile a schermo è |sfondo - colore| per canale (vedi toVisible/fromVisible).
 */
export type Theme = {
  background: string;
  primary: string;
  accent: string;
};

export type ThemePreset = { id: string; name: string; theme: Theme };

export const PRESETS: ThemePreset[] = [
  {
    id: "acid",
    name: "Acid",
    theme: { background: "#EFEFEF", primary: "#BBDAF7", accent: "#2D00FB" },
  },
  {
    id: "cloudy",
    name: "Cloudy",
    // Sfondo grigio chiarissimo; a schermo testo #ADADAD, accent #D4D4D4
    theme: { background: "#EEEEEE", primary: "#414141", accent: "#1A1A1A" },
  },
];

export const DEFAULT_THEME: Theme = PRESETS[0].theme;

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Restituisce un tema valido oppure null. */
export function parseTheme(input: unknown): Theme | null {
  if (!input || typeof input !== "object") return null;
  const t = input as Record<string, unknown>;
  const keys = ["background", "primary", "accent"] as const;
  if (!keys.every((k) => typeof t[k] === "string" && HEX.test(t[k] as string))) {
    return null;
  }
  return {
    background: (t.background as string).toUpperCase(),
    primary: (t.primary as string).toUpperCase(),
    accent: (t.accent as string).toUpperCase(),
  };
}

export function themeToCss(theme: Theme): string {
  // html:root batte il :root di global.css indipendentemente dall'ordine dei fogli
  return `html:root{--color-background:${theme.background};--color-primary:${theme.primary};--color-accent:${theme.accent}}`;
}

const toRgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]) =>
  "#" + rgb.map((c) => c.toString(16).padStart(2, "0")).join("").toUpperCase();

/** Colore che si vede a schermo sopra lo sfondo (blend difference). */
export function toVisible(raw: string, background: string): string {
  const b = toRgb(background);
  return toHex(toRgb(raw).map((c, i) => Math.abs(b[i] - c)));
}

/** Colore grezzo da impostare per ottenere `visible` sopra lo sfondo. */
export function fromVisible(visible: string, background: string): string {
  const b = toRgb(background);
  return toHex(
    toRgb(visible).map((v, i) => {
      if (b[i] - v >= 0) return b[i] - v;
      return Math.min(255, b[i] + v); // se non raggiungibile esattamente, si avvicina il più possibile
    }),
  );
}
