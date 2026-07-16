export type Signal = "COMPRAR" | "VENDER" | "ESPERAR";

export function computeSignal(
  rates: number[], // últimas N lecturas, orden cronológico
  thresholdPct = 0.5 // sensibilidad configurable
): { signal: Signal; diffPct: number; avg: number } {
  if (rates.length === 0) {
    throw new Error("computeSignal requires at least one rate");
  }

  const avg = rates.reduce((a, b) => a + b, 0) / rates.length;
  const current = rates[rates.length - 1];
  const diffPct = ((current - avg) / avg) * 100;

  if (diffPct >= thresholdPct) return { signal: "VENDER", diffPct, avg };
  if (diffPct <= -thresholdPct) return { signal: "COMPRAR", diffPct, avg };
  return { signal: "ESPERAR", diffPct, avg };
}
