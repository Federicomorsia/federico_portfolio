import { promises as fs } from "fs";
import path from "path";
import { getStore } from "@netlify/blobs";
import { DEFAULT_THEME, parseTheme, type Theme } from "./theme";

const STORE = "site-theme";
const KEY = "current";
// Oltre questo tempo si rinuncia e si usano i colori di default:
// /theme.css blocca il rendering, quindi non deve mai restare appeso.
const READ_TIMEOUT_MS = 1500;
// In locale (next dev senza Netlify) il tema finisce in questo file
const LOCAL_FILE = path.join(process.cwd(), ".theme.local.json");
const isDev = process.env.NODE_ENV === "development";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout dopo ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function readTheme(): Promise<Theme> {
  const started = Date.now();
  try {
    if (isDev) {
      const raw = await fs.readFile(LOCAL_FILE, "utf8").catch(() => null);
      return (raw && parseTheme(JSON.parse(raw))) || DEFAULT_THEME;
    }
    const data = await withTimeout(
      getStore(STORE).get(KEY, { type: "json" }),
      READ_TIMEOUT_MS,
    );
    return parseTheme(data) || DEFAULT_THEME;
  } catch (error) {
    console.error(`Lettura tema fallita dopo ${Date.now() - started} ms, uso il default:`, error);
    return DEFAULT_THEME;
  }
}

export async function writeTheme(theme: Theme): Promise<void> {
  if (isDev) {
    await fs.writeFile(LOCAL_FILE, JSON.stringify(theme, null, 2));
    return;
  }
  await withTimeout(getStore(STORE).setJSON(KEY, theme), 8000);
}
