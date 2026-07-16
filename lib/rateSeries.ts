import { prisma } from "./db";
import { CURRENCY_CODES, isSupportedCurrency } from "./currencies";
import {
  buildBoard,
  buildPairSeries,
  type BoardEntry,
  type SeriesPoint,
  type UsdRateRow,
} from "./rates";

const MAX_POINTS = 5000;

async function usdRowsFor(code: string): Promise<UsdRateRow[]> {
  if (code === "USD") return [];
  const rows = await prisma.rate.findMany({
    where: { pair: `USD/${code}` },
    orderBy: { fetchedAt: "desc" },
    take: MAX_POINTS,
  });
  return rows.reverse().map((r) => ({
    quote: code,
    rate: r.rate,
    fetchedAt: r.fetchedAt,
  }));
}

/**
 * Serie histórica del par base/quote (orden cronológico), derivada de las
 * filas USD/X guardadas. Valida las monedas; lanza si el par es inválido.
 */
export async function getPairSeries(
  base: string,
  quote: string
): Promise<SeriesPoint[]> {
  if (!isSupportedCurrency(base) || !isSupportedCurrency(quote)) {
    throw new PairValidationError("Moneda no soportada");
  }
  if (base === quote) {
    throw new PairValidationError("base y quote deben ser distintas");
  }

  const [baseRows, quoteRows] = await Promise.all([
    usdRowsFor(base),
    usdRowsFor(quote),
  ]);
  return buildPairSeries(base, quote, baseRows, quoteRows);
}

export class PairValidationError extends Error {}

/** Mapa code→tasa USD/code de la corrida guardada en `fetchedAt` exacto. */
async function snapshotAt(fetchedAt: Date): Promise<Record<string, number>> {
  const rows = await prisma.rate.findMany({ where: { fetchedAt } });
  const snapshot: Record<string, number> = {};
  for (const row of rows) {
    const code = row.pair.replace("USD/", "");
    snapshot[code] = row.rate;
  }
  return snapshot;
}

/**
 * Pizarra: 1 unidad de cada moneda expresada en `quote`, con variación vs
 * la corrida más cercana a 24 h atrás (null si aún no hay historial).
 */
export async function getBoard(quote: string): Promise<BoardEntry[]> {
  if (!isSupportedCurrency(quote)) {
    throw new PairValidationError("Moneda no soportada");
  }

  const latestRow = await prisma.rate.findFirst({
    orderBy: { fetchedAt: "desc" },
  });
  if (!latestRow) return [];

  const latest = await snapshotAt(latestRow.fetchedAt);

  const dayAgo = new Date(latestRow.fetchedAt.getTime() - 24 * 3600 * 1000);
  const prevRow = await prisma.rate.findFirst({
    where: { fetchedAt: { lte: dayAgo } },
    orderBy: { fetchedAt: "desc" },
  });
  const previous = prevRow ? await snapshotAt(prevRow.fetchedAt) : null;

  return buildBoard(quote, latest, previous, CURRENCY_CODES);
}
