/** Formateo de números para la UI (es-PE). Puro, importable desde cliente. */

const rateFormatter = new Intl.NumberFormat("es-PE", {
  maximumSignificantDigits: 5,
});

/** Tasas de cambio: 5 dígitos significativos (3.4077, 155.03, 0.0035912). */
export function formatRate(value: number): string {
  return rateFormatter.format(value);
}

/** Montos en una moneda con sus decimales típicos. */
export function formatAmount(value: number, decimals: number): string {
  return new Intl.NumberFormat("es-PE", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/** Porcentaje con signo: "+0.25 %" / "−1.30 %". */
export function formatPct(value: number): string {
  const abs = Math.abs(value).toFixed(2);
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${abs} %`;
}

export function formatDateTime(epochSeconds: number): string {
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(epochSeconds * 1000));
}
