import { promises as fs } from "fs";
import path from "path";
import { getStore } from "@netlify/blobs";
import { DEFAULT_THEME, parseTheme, type Theme } from "./theme";

const STORE = "site-theme";
const KEY = "current";
/** Tag della cache di Next.js per la lettura del tema: invalidato a ogni salvataggio. */
export const THEME_CACHE_TAG = "theme";
// Oltre questo tempo si rinuncia: la generazione delle pagine non deve mai restare appesa.
const READ_TIMEOUT_MS = 3000;
// In locale (next dev senza Netlify) il tema finisce in questo file
const LOCAL_FILE = path.join(process.cwd(), ".theme.local.json");
const isDev = process.env.NODE_ENV === "development";
const isBuild = process.env.NEXT_PHASE === "phase-production-build";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout dopo ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Le pagine hanno revalidate = 60, quindi Next.js mette in cache anche questa fetch:
// il tag permette di svuotare quella cache appena si salva un tema nuovo.
const taggedFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, next: { tags: [THEME_CACHE_TAG] } });

async function readFromBlobs(): Promise<unknown> {
  try {
    // "strong": legge subito l'ultimo valore salvato, senza il ritardo di propagazione
    return await getStore({ name: STORE, consistency: "strong", fetch: taggedFetch }).get(KEY, { type: "json" });
  } catch (error) {
    if ((error as Error)?.name !== "BlobsConsistencyError") throw error;
    return getStore({ name: STORE, fetch: taggedFetch }).get(KEY, { type: "json" });
  }
}

/**
 * Legge il tema salvato. Se la lettura fallisce durante la build usa i colori di default;
 * a sito online invece lancia l'errore, così Next.js tiene la versione precedente della
 * pagina invece di salvare in cache il tema sbagliato.
 */
export async function readTheme(): Promise<Theme> {
  if (isDev) {
    const raw = await fs.readFile(LOCAL_FILE, "utf8").catch(() => null);
    return (raw && parseTheme(JSON.parse(raw))) || DEFAULT_THEME;
  }
  const started = Date.now();
  try {
    const data = await withTimeout(readFromBlobs(), READ_TIMEOUT_MS);
    // Nessun tema salvato finora: si usa il default
    return parseTheme(data) || DEFAULT_THEME;
  } catch (error) {
    console.error(`Lettura tema fallita dopo ${Date.now() - started} ms:`, error);
    if (isBuild) return DEFAULT_THEME;
    throw error;
  }
}

export async function writeTheme(theme: Theme): Promise<void> {
  if (isDev) {
    await fs.writeFile(LOCAL_FILE, JSON.stringify(theme, null, 2));
    return;
  }
  await withTimeout(getStore(STORE).setJSON(KEY, theme), 8000);
}
