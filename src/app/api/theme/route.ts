import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { readTheme, writeTheme } from "@/lib/themeStore";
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
    // Rigenera tutte le pagine (condividono il layout) con i nuovi colori
    revalidatePath("/", "layout");
    return NextResponse.json(theme);
  } catch (error) {
    console.error("Salvataggio tema fallito:", error);
    return NextResponse.json({ error: "Salvataggio non riuscito" }, { status: 500 });
  }
}
