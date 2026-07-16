import { CURRENCY_CODES } from "./currencies";

const EXTERNAL_RATE_API =
  process.env.EXTERNAL_RATE_API ?? "https://open.er-api.com/v6/latest/USD";

interface ExternalRateResponse {
  result: string;
  rates: Record<string, number>;
}

/**
 * Una sola llamada a la API externa (base USD) devuelve todas las monedas.
 * Filtramos al catálogo soportado; USD/USD (siempre 1) se excluye porque
 * no aporta información.
 */
export async function fetchUsdRates(): Promise<Record<string, number>> {
  const res = await fetch(EXTERNAL_RATE_API, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`External rate API responded with status ${res.status}`);
  }

  const data = (await res.json()) as ExternalRateResponse;
  if (data.result !== "success") {
    throw new Error(`External rate API returned result="${data.result}"`);
  }

  const rates: Record<string, number> = {};
  for (const code of CURRENCY_CODES) {
    if (code === "USD") continue;
    const rate = data.rates?.[code];
    if (typeof rate === "number" && rate > 0) {
      rates[code] = rate;
    }
  }

  if (Object.keys(rates).length === 0) {
    throw new Error("External rate API response has no supported currencies");
  }

  return rates;
}
