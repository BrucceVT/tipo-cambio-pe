/**
 * Lógica pura de tasas de cambio. Sin IO: recibe filas/series y devuelve
 * valores. En BD solo existen pares con base USD; cualquier par X/Y se
 * deriva como (USD/Y) / (USD/X).
 */

export interface SeriesPoint {
  /** epoch en segundos (UTC) */
  t: number;
  value: number;
}

export interface UsdRateRow {
  /** código de la moneda cotizada contra USD, p.ej. "PEN" */
  quote: string;
  rate: number;
  fetchedAt: Date;
}

/** Cuántas unidades de `quote` vale 1 unidad de `base`. */
export function crossRate(usdToBase: number, usdToQuote: number): number {
  if (usdToBase <= 0) {
    throw new Error("crossRate: usdToBase debe ser positivo");
  }
  return usdToQuote / usdToBase;
}

function toPoint(row: UsdRateRow, value: number): SeriesPoint {
  return { t: Math.floor(row.fetchedAt.getTime() / 1000), value };
}

/**
 * Construye la serie del par base/quote a partir de las filas USD/base y
 * USD/quote. Los puntos se alinean por fetchedAt exacto (las corridas de
 * collect comparten timestamp); lecturas sin contraparte se descartan.
 */
export function buildPairSeries(
  base: string,
  quote: string,
  baseRows: UsdRateRow[],
  quoteRows: UsdRateRow[]
): SeriesPoint[] {
  if (base === quote) {
    throw new Error("buildPairSeries: base y quote no pueden ser iguales");
  }

  if (base === "USD") {
    return quoteRows.map((r) => toPoint(r, r.rate));
  }
  if (quote === "USD") {
    return baseRows.map((r) => toPoint(r, 1 / r.rate));
  }

  const quoteByTime = new Map(
    quoteRows.map((r) => [r.fetchedAt.getTime(), r.rate])
  );
  const points: SeriesPoint[] = [];
  for (const row of baseRows) {
    const usdToQuote = quoteByTime.get(row.fetchedAt.getTime());
    if (usdToQuote !== undefined) {
      points.push(toPoint(row, crossRate(row.rate, usdToQuote)));
    }
  }
  return points;
}

export interface RangeStats {
  last: number;
  first: number;
  changeAbs: number;
  changePct: number;
  min: number;
  max: number;
  avg: number;
}

/** Estadísticas de un rango de la serie (orden cronológico). */
export function rangeStats(points: SeriesPoint[]): RangeStats | null {
  if (points.length === 0) return null;

  const values = points.map((p) => p.value);
  const first = values[0];
  const last = values[values.length - 1];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;

  return {
    last,
    first,
    changeAbs: last - first,
    changePct: first === 0 ? 0 : ((last - first) / first) * 100,
    min,
    max,
    avg,
  };
}

/** Convierte un monto de base a quote con la tasa dada. */
export function convert(amount: number, rate: number): number {
  return amount * rate;
}

export interface BoardEntry {
  code: string;
  /** cuántas unidades de la moneda local vale 1 unidad de `code` */
  rate: number;
  /** variación % vs el snapshot anterior; null si no hay historial */
  changePct: number | null;
}

/** Tasa USD→code de un snapshot; USD vale 1 por definición. */
function usdTo(code: string, snapshot: Record<string, number>): number | undefined {
  return code === "USD" ? 1 : snapshot[code];
}

/**
 * Pizarra de cotizaciones: 1 unidad de cada moneda del catálogo expresada
 * en la moneda local (`quote`), con variación vs un snapshot anterior.
 * Los snapshots son mapas code→tasa USD/code de una misma corrida de collect.
 */
export function buildBoard(
  quote: string,
  latest: Record<string, number>,
  previous: Record<string, number> | null,
  codes: string[]
): BoardEntry[] {
  const usdToQuoteNow = usdTo(quote, latest);
  if (usdToQuoteNow === undefined) return [];
  const usdToQuotePrev = previous ? usdTo(quote, previous) : undefined;

  const entries: BoardEntry[] = [];
  for (const code of codes) {
    if (code === quote) continue;
    const usdToCodeNow = usdTo(code, latest);
    if (usdToCodeNow === undefined) continue;

    const rate = crossRate(usdToCodeNow, usdToQuoteNow);

    let changePct: number | null = null;
    const usdToCodePrev = previous ? usdTo(code, previous) : undefined;
    if (usdToCodePrev !== undefined && usdToQuotePrev !== undefined) {
      const prevRate = crossRate(usdToCodePrev, usdToQuotePrev);
      if (prevRate !== 0) {
        changePct = ((rate - prevRate) / prevRate) * 100;
      }
    }

    entries.push({ code, rate, changePct });
  }
  return entries;
}
