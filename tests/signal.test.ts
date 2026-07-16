import { describe, expect, it } from "vitest";
import { computeSignal } from "../lib/signal";

describe("computeSignal", () => {
  it("recomienda VENDER cuando la tasa actual está muy por encima del promedio", () => {
    const result = computeSignal([3.7, 3.7, 3.7, 3.9], 0.5);
    expect(result.signal).toBe("VENDER");
    expect(result.diffPct).toBeGreaterThan(0.5);
  });

  it("recomienda COMPRAR cuando la tasa actual está muy por debajo del promedio", () => {
    const result = computeSignal([3.9, 3.9, 3.9, 3.7], 0.5);
    expect(result.signal).toBe("COMPRAR");
    expect(result.diffPct).toBeLessThan(-0.5);
  });

  it("recomienda ESPERAR cuando la tasa actual está cerca del promedio", () => {
    const result = computeSignal([3.8, 3.8, 3.81, 3.8], 0.5);
    expect(result.signal).toBe("ESPERAR");
  });

  it("trata el umbral exacto como señal (borde inclusivo)", () => {
    // diffPct = 0 exactamente (todas las lecturas iguales) con umbral 0
    // -> debe caer en VENDER porque la comparación es >=, no ESPERAR
    const result = computeSignal([3.8, 3.8, 3.8, 3.8], 0);
    expect(result.diffPct).toBe(0);
    expect(result.signal).toBe("VENDER");
  });

  it("funciona con un solo dato (diffPct siempre 0)", () => {
    const result = computeSignal([3.75], 0.5);
    expect(result.signal).toBe("ESPERAR");
    expect(result.diffPct).toBe(0);
    expect(result.avg).toBe(3.75);
  });

  it("lanza un error si no hay lecturas", () => {
    expect(() => computeSignal([], 0.5)).toThrow();
  });
});
