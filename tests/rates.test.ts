import { describe, expect, it } from "vitest";
import {
  buildBoard,
  buildPairSeries,
  convert,
  crossRate,
  rangeStats,
  type UsdRateRow,
} from "../lib/rates";

const at = (iso: string) => new Date(iso);

function row(quote: string, rate: number, iso: string): UsdRateRow {
  return { quote, rate, fetchedAt: at(iso) };
}

describe("crossRate", () => {
  it("deriva EUR/PEN desde USD/EUR y USD/PEN", () => {
    // 1 USD = 0.92 EUR, 1 USD = 3.68 PEN => 1 EUR = 4 PEN
    expect(crossRate(0.92, 3.68)).toBeCloseTo(4, 10);
  });

  it("rechaza base no positiva", () => {
    expect(() => crossRate(0, 3.68)).toThrow();
  });
});

describe("buildPairSeries", () => {
  const usdPen = [
    row("PEN", 3.4, "2026-07-01T00:00:00Z"),
    row("PEN", 3.5, "2026-07-02T00:00:00Z"),
  ];
  const usdEur = [
    row("EUR", 0.85, "2026-07-01T00:00:00Z"),
    row("EUR", 0.875, "2026-07-02T00:00:00Z"),
  ];

  it("par directo USD/X usa las filas tal cual", () => {
    const serie = buildPairSeries("USD", "PEN", [], usdPen);
    expect(serie).toHaveLength(2);
    expect(serie[0].value).toBe(3.4);
    expect(serie[0].t).toBe(Date.UTC(2026, 6, 1) / 1000);
  });

  it("par inverso X/USD invierte la tasa", () => {
    const serie = buildPairSeries("PEN", "USD", usdPen, []);
    expect(serie[0].value).toBeCloseTo(1 / 3.4, 10);
  });

  it("par cruzado X/Y alinea por timestamp y aplica cross-rate", () => {
    const serie = buildPairSeries("EUR", "PEN", usdEur, usdPen);
    expect(serie).toHaveLength(2);
    expect(serie[0].value).toBeCloseTo(3.4 / 0.85, 10);
    expect(serie[1].value).toBeCloseTo(3.5 / 0.875, 10);
  });

  it("descarta lecturas sin contraparte en el otro lado", () => {
    const eurConHueco = [usdEur[0]]; // solo día 1
    const serie = buildPairSeries("EUR", "PEN", eurConHueco, usdPen);
    expect(serie).toHaveLength(1);
  });

  it("rechaza base === quote", () => {
    expect(() => buildPairSeries("PEN", "PEN", [], [])).toThrow();
  });
});

describe("rangeStats", () => {
  it("calcula last/first/cambio/min/max/avg", () => {
    const stats = rangeStats([
      { t: 1, value: 4 },
      { t: 2, value: 2 },
      { t: 3, value: 6 },
    ]);
    expect(stats).not.toBeNull();
    expect(stats!.first).toBe(4);
    expect(stats!.last).toBe(6);
    expect(stats!.changeAbs).toBe(2);
    expect(stats!.changePct).toBeCloseTo(50, 10);
    expect(stats!.min).toBe(2);
    expect(stats!.max).toBe(6);
    expect(stats!.avg).toBe(4);
  });

  it("devuelve null sin datos", () => {
    expect(rangeStats([])).toBeNull();
  });
});

describe("convert", () => {
  it("multiplica monto por tasa", () => {
    expect(convert(100, 3.41)).toBeCloseTo(341, 10);
  });
});

describe("buildBoard", () => {
  const codes = ["PEN", "USD", "EUR"];
  const latest = { PEN: 3.4, EUR: 0.85 }; // USD implícito = 1

  it("expresa 1 unidad de cada moneda en la moneda local", () => {
    const board = buildBoard("PEN", latest, null, codes);
    expect(board).toHaveLength(2); // PEN excluida
    const usd = board.find((e) => e.code === "USD")!;
    const eur = board.find((e) => e.code === "EUR")!;
    expect(usd.rate).toBeCloseTo(3.4, 10);
    expect(eur.rate).toBeCloseTo(3.4 / 0.85, 10); // 1 EUR = 4 PEN
  });

  it("calcula variación % vs el snapshot anterior", () => {
    const previous = { PEN: 3.4, EUR: 0.8 }; // 1 EUR era 4.25 PEN
    const board = buildBoard("PEN", latest, previous, codes);
    const eur = board.find((e) => e.code === "EUR")!;
    expect(eur.changePct).toBeCloseTo(((4 - 4.25) / 4.25) * 100, 8);
    const usd = board.find((e) => e.code === "USD")!;
    expect(usd.changePct).toBeCloseTo(0, 10);
  });

  it("sin snapshot anterior la variación es null", () => {
    const board = buildBoard("PEN", latest, null, codes);
    expect(board.every((e) => e.changePct === null)).toBe(true);
  });

  it("funciona con USD como moneda local", () => {
    const board = buildBoard("USD", latest, null, codes);
    const pen = board.find((e) => e.code === "PEN")!;
    expect(pen.rate).toBeCloseTo(1 / 3.4, 10);
  });

  it("omite monedas ausentes en el snapshot actual", () => {
    const board = buildBoard("PEN", { PEN: 3.4 }, null, codes);
    expect(board.map((e) => e.code)).toEqual(["USD"]);
  });
});
