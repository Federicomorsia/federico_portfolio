import type { Metadata } from "next";
import { readTheme } from "@/lib/themeStore";
import ThemeStudio from "@/components/ThemeStudio";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mood room",
  robots: { index: false, follow: false },
};

/** Pagina nascosta (non linkata) per cambiare i colori del sito. */
export default async function MoodRoomPage() {
  return <ThemeStudio initialTheme={await readTheme()} />;
}
