import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { fetchUsdRates } from "@/lib/externalRate";

export const dynamic = "force-static";

export async function GET() {
  try {
    const rates = await fetchUsdRates();
    // fetchedAt compartido: las series de distintas monedas se alinean por
    // este timestamp exacto al calcular cross-rates (ver CLAUDE.md).
    const fetchedAt = new Date();

    const rows = Object.entries(rates).map(([code, rate]) => ({
      pair: `USD/${code}`,
      rate,
      fetchedAt,
    }));
    await prisma.rate.createMany({ data: rows });

    return NextResponse.json({ ok: true, saved: rows.length, fetchedAt });
  } catch (error) {
    console.error("collect: failed to fetch/save rates", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo obtener las tasas externas" },
      { status: 502 }
    );
  }
}
