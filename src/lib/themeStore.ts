import { promises as fs } from "fs";
import path from "path";
import { getStore } from "@netlify/blobs";
import { DEFAULT_THEME, parseTheme, type Theme } from "./theme";

const STORE = "site-theme";
const KEY = "current";
// In locale (next dev senza Netlify) il tema finisce in questo file
const LOCAL_FILE = path.join(process.cwd(), ".theme.local.json");
const isDev = process.env.NODE_ENV === "development";

export async function readTheme(): Promise<Theme> {
  try {
    if (isDev) {
      const raw = await fs.readFile(LOCAL_FILE, "utf8").catch(() => null);
      return (raw && parseTheme(JSON.parse(raw))) || DEFAULT_THEME;
    }
    const data = await getStore({ name: STORE, consistency: "strong" }).get(KEY, { type: "json" });
    return parseTheme(data) || DEFAULT_THEME;
  } catch (error) {
    console.error("Lettura tema fallita, uso il default:", error);
    return DEFAULT_THEME;
  }
}

export async function writeTheme(theme: Theme): Promise<void> {
  if (isDev) {
    await fs.writeFile(LOCAL_FILE, JSON.stringify(theme, null, 2));
    return;
  }
  await getStore({ name: STORE, consistency: "strong" }).setJSON(KEY, theme);
}
