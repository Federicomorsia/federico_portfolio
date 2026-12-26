"use client";

import { useEffect, useRef, useState } from "react";
import { PRESETS, fromVisible, toVisible, type Theme } from "@/lib/theme";

type Visible = { background: string; text: string; accent: string };

const VARS = [
  "--color-background",
  "--color-primary",
  "--color-accent",
] as const;

const toVisibleSet = (t: Theme): Visible => ({
  background: t.background,
  text: toVisible(t.primary, t.background),
  accent: toVisible(t.accent, t.background),
});

const toTheme = (v: Visible): Theme => ({
  background: v.background.toUpperCase(),
  primary: fromVisible(v.text, v.background),
  accent: fromVisible(v.accent, v.background),
});

function applyTheme(root: HTMLElement | null | undefined, theme: Theme) {
  if (!root) return;
  root.style.setProperty(VARS[0], theme.background);
  root.style.setProperty(VARS[1], theme.primary);
  root.style.setProperty(VARS[2], theme.accent);
}

export default function ThemeStudio({ initialTheme }: { initialTheme: Theme }) {
  const [colors, setColors] = useState<Visible>(() =>
    toVisibleSet(initialTheme),
  );
  const [saved, setSaved] = useState<Theme>(initialTheme);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const frame = useRef<HTMLIFrameElement>(null);

  const theme = toTheme(colors);
  const dirty = JSON.stringify(theme) !== JSON.stringify(saved);
  const activePreset = PRESETS.find(
    (p) => JSON.stringify(p.theme) === JSON.stringify(theme),
  );

  // Anteprima dal vivo su questa pagina e nell'iframe del sito
  useEffect(() => {
    applyTheme(document.documentElement, theme);
    applyTheme(frame.current?.contentDocument?.documentElement, theme);
  });

  // Uscendo dalla pagina si torna ai colori salvati nell'HTML
  useEffect(
    () => () =>
      VARS.forEach((v) => document.documentElement.style.removeProperty(v)),
    [],
  );

  async function save() {
    setStatus("saving");
    try {
      const res = await fetch("/api/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(theme),
      });
      if (!res.ok) throw new Error(await res.text());
      setSaved(await res.json());
      setStatus("saved");
    } catch (error) {
      console.error(error);
      setStatus("error");
    }
  }

  const field = (key: keyof Visible, label: string) => (
    <label className="flex cursor-pointer items-center gap-3">
      <input
        type="color"
        value={colors[key].toLowerCase()}
        onChange={(e) => {
          setColors((c) => ({ ...c, [key]: e.target.value.toUpperCase() }));
          setStatus("idle");
        }}
        className="h-10 w-10 cursor-pointer border-0 bg-transparent p-0"
      />
      <span style={{ mixBlendMode: "difference" }} className="text-primary">
        {label} <span className="opacity-70">{colors[key]}</span>
      </span>
    </label>
  );

  return (
    <div className="flex flex-col gap-8 text-sm md:text-base">
      <div style={{ mixBlendMode: "difference" }} className="text-primary">
        <h1 className="mb-2 text-2xl md:text-3xl">Mood room</h1>
        <p className="opacity-70">
          I colori sono quelli che si vedono a schermo. Salva per applicarli al
          sito.
        </p>
      </div>

      <div
        className="flex flex-wrap gap-4"
        style={{ mixBlendMode: "difference" }}
      >
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            onClick={() => {
              setColors(toVisibleSet(preset.theme));
              setStatus("idle");
            }}
            className={`underline underline-offset-2 ${
              activePreset?.id === preset.id
                ? "text-accent"
                : "text-primary hover:text-accent"
            }`}
          >
            {preset.name}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {field("background", "Sfondo")}
        {field("text", "Testo")}
        {field("accent", "Accent")}
      </div>

      <div
        className="flex items-center gap-4"
        style={{ mixBlendMode: "difference" }}
      >
        <button
          onClick={save}
          disabled={!dirty || status === "saving"}
          className="text-primary underline underline-offset-2 hover:text-accent disabled:no-underline disabled:opacity-50"
        >
          {status === "saving" ? "Salvo…" : "Salva tema"}
        </button>
        <span className="text-primary opacity-70">
          {status === "saved" && "Salvato."}
          {status === "error" && "Errore nel salvataggio, riprova."}
          {status === "idle" && dirty && "Modifiche non salvate"}
        </span>
      </div>

      <iframe
        ref={frame}
        src="/"
        title="Anteprima del sito"
        onLoad={() =>
          applyTheme(frame.current?.contentDocument?.documentElement, theme)
        }
        className="h-[70vh] w-full border border-current opacity-100"
      />
    </div>
  );
}
