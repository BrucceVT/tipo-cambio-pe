import { NextResponse } from "next/server";
import { getPairSeries, PairValidationError } from "@/lib/rateSeries";
import { computeSignal } from "@/lib/signal";

export const dynamic = "force-static";

const SIGNAL_WINDOW = 24; // últimas 24 lecturas (~1 día a cadencia horaria)

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const base = searchParams.get("base") ?? "USD";
  const quote = searchParams.get("quote") ?? "PEN";

  try {
    const points = await getPairSeries(base, quote);
    if (points.length === 0) {
      return NextResponse.json({ signal: null });
    }

    const window = points.slice(-SIGNAL_WINDOW).map((p) => p.value);
    const thresholdPct = Number(process.env.SIGNAL_THRESHOLD_PCT) || 0.5;
    return NextResponse.json(computeSignal(window, thresholdPct));
  } catch (error) {
    if (error instanceof PairValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("signal: failed to compute", error);
    return NextResponse.json(
      { error: "No se pudo calcular la señal" },
      { status: 500 }
    );
  }
}
