import { readTheme } from "@/lib/themeStore";
import { themeToCss } from "@/lib/theme";

export const dynamic = "force-dynamic";

/** Foglio di stile con i colori del tema salvato. Le pagine restano statiche. */
export async function GET() {
  const css = themeToCss(await readTheme());
  return new Response(css, {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      // Il browser chiede sempre conferma; la CDN di Netlify tiene la copia al massimo 30s
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Netlify-CDN-Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
    },
  });
}
