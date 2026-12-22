import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { readTheme, writeTheme, THEME_CACHE_TAG } from "@/lib/themeStore";
import { parseTheme } from "@/lib/theme";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await readTheme());
}

export async function POST(request: NextRequest) {
  const theme = parseTheme(await request.json().catch(() => null));
  if (!theme) {
    return NextResponse.json({ error: "Tema non valido" }, { status: 400 });
  }
  try {
    await writeTheme(theme);
    // Svuota la cache della lettura del tema e rigenera tutte le pagine (condividono il layout)
    revalidateTag(THEME_CACHE_TAG);
    revalidatePath("/", "layout");
    return NextResponse.json(theme);
  } catch (error) {
    console.error("Salvataggio tema fallito:", error);
    return NextResponse.json({ error: "Salvataggio non riuscito" }, { status: 500 });
  }
}
