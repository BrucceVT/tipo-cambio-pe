import { NextResponse } from "next/server";
import { getPairSeries, PairValidationError } from "@/lib/rateSeries";

export const dynamic = "force-static";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const base = searchParams.get("base") ?? "USD";
  const quote = searchParams.get("quote") ?? "PEN";

  try {
    const points = await getPairSeries(base, quote);
    return NextResponse.json({ base, quote, points });
  } catch (error) {
    if (error instanceof PairValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("rates: failed to build series", error);
    return NextResponse.json(
      { error: "No se pudo construir la serie" },
      { status: 500 }
    );
  }
}
