import { NextResponse } from "next/server";
import { getBoard } from "@/lib/rateSeries";
import { PairValidationError } from "@/lib/rateSeries";

export const dynamic = "force-static";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const quote = searchParams.get("quote") ?? "PEN";

  try {
    const entries = await getBoard(quote);
    return NextResponse.json({ quote, entries });
  } catch (error) {
    if (error instanceof PairValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("board: failed to build", error);
    return NextResponse.json(
      { error: "No se pudo construir la pizarra" },
      { status: 500 }
    );
  }
}
