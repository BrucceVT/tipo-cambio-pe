"use client";

import { useEffect, useMemo, useState } from "react";
import type { UTCTimestamp } from "lightweight-charts";
import { Converter } from "@/components/Converter";
import { CurrencyBoard } from "@/components/CurrencyBoard";
import { PairSelector } from "@/components/PairSelector";
import { RangeTabs, RANGE_SECONDS, type RangeKey } from "@/components/RangeTabs";
import { RateChart } from "@/components/RateChart";
import { SignalBadge } from "@/components/SignalBadge";
import { StatsBar } from "@/components/StatsBar";
import { rangeStats, type BoardEntry, type SeriesPoint } from "@/lib/rates";
import type { Signal } from "@/lib/signal";
import { formatDateTime, formatPct, formatRate } from "@/lib/format";

interface SignalResponse {
  signal: Signal | null;
  diffPct?: number;
}

interface PairData {
  key: string;
  points: SeriesPoint[];
  signal: SignalResponse;
}

export default function Home() {
  const [base, setBase] = useState("USD");
  const [quote, setQuote] = useState("PEN");
  const [range, setRange] = useState<RangeKey>("1M");
  const [result, setResult] = useState<PairData | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [board, setBoard] = useState<{
    key: string;
    entries: BoardEntry[];
  } | null>(null);

  const pairKey = `${base}/${quote}`;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const qs = `base=${base}&quote=${quote}`;
        const [ratesRes, signalRes] = await Promise.all([
          fetch(`/api/rates?${qs}`),
          fetch(`/api/signal?${qs}`),
        ]);
        if (!ratesRes.ok || !signalRes.ok) {
          throw new Error(`rates=${ratesRes.status} signal=${signalRes.status}`);
        }
        const ratesData = await ratesRes.json();
        const signalData = await signalRes.json();
        if (!cancelled) {
          setResult({ key: `${base}/${quote}`, points: ratesData.points, signal: signalData });
        }
      } catch (err) {
        console.error("No se pudo cargar rates/signal", err);
        if (!cancelled) setErrorKey(`${base}/${quote}`);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [base, quote]);

  // la pizarra solo depende de la moneda local; si falla no rompe la página
  useEffect(() => {
    let cancelled = false;

    async function loadBoard() {
      try {
        const res = await fetch(`/api/board?quote=${quote}`);
        if (!res.ok) throw new Error(`board=${res.status}`);
        const data = await res.json();
        if (!cancelled) setBoard({ key: quote, entries: data.entries });
      } catch (err) {
        console.error("No se pudo cargar la pizarra", err);
      }
    }

    loadBoard();
    return () => {
      cancelled = true;
    };
  }, [quote]);

  // datos vigentes solo si corresponden al par seleccionado (si no: cargando)
  const points = result?.key === pairKey ? result.points : null;
  const signal = result?.key === pairKey ? result.signal : null;
  const error = errorKey === pairKey;

  const visible = useMemo(() => {
    if (!points || points.length === 0) return [];
    const cutoff = RANGE_SECONDS[range];
    if (cutoff === null) return points;
    // corte relativo a la última lectura (no al reloj): funciona igual con
    // datos históricos y evita depender de Date.now() en render
    const since = points[points.length - 1].t - cutoff;
    return points.filter((p) => p.t >= since);
  }, [points, range]);

  const stats = useMemo(() => rangeStats(visible), [visible]);
  const last = points && points.length > 0 ? points[points.length - 1] : null;

  const chartData = useMemo(
    () => visible.map((p) => ({ time: p.t as UTCTimestamp, value: p.value })),
    [visible]
  );

  const changeTone =
    stats && stats.changePct > 0
      ? "text-up"
      : stats && stats.changePct < 0
        ? "text-down"
        : "text-ink-2";

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Tipo Cambio PE</h1>
          <p className="text-xs text-ink-muted">
            Historial y señales de tipo de cambio
          </p>
        </div>
        <PairSelector
          base={base}
          quote={quote}
          onChange={(b, q) => {
            setBase(b);
            setQuote(q);
          }}
        />
      </header>

      {error && (
        <div className="rounded-xl border border-down/40 bg-down/10 p-4 text-sm text-down">
          No se pudo cargar la información. Intenta de nuevo más tarde.
        </div>
      )}

      {!error && points === null && (
        <div className="grid animate-pulse gap-5 lg:grid-cols-[1fr_300px]">
          <div className="h-[480px] rounded-xl bg-surface" />
          <div className="h-[480px] rounded-xl bg-surface" />
        </div>
      )}

      {!error && points !== null && points.length === 0 && (
        <div className="rounded-xl border border-hairline bg-surface p-6 text-sm text-ink-2">
          <p className="font-semibold text-ink">Sin datos todavía</p>
          <p className="mt-2">
            El cron guarda una lectura por hora en producción. Para sembrar
            datos locales:{" "}
            <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">
              curl localhost:3000/api/collect
            </code>{" "}
            (una lectura real) o{" "}
            <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">
              curl localhost:3000/api/dev/seed
            </code>{" "}
            (historial de prueba).
          </p>
        </div>
      )}

      {!error && last && stats && (
        <main className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <section
            aria-label="Gráfico del par"
            className="rounded-xl border border-hairline bg-surface p-4"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-bold tabular-nums tracking-tight">
                    {formatRate(last.value)}
                  </span>
                  <span className="text-sm text-ink-muted">
                    {quote} por 1 {base}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-3 text-xs">
                  <span className={`font-semibold ${changeTone}`}>
                    {stats.changePct > 0 ? "▲" : stats.changePct < 0 ? "▼" : "•"}{" "}
                    {formatPct(stats.changePct)}
                  </span>
                  <span className="text-ink-muted">
                    Última lectura: {formatDateTime(last.t)}
                  </span>
                </div>
              </div>
              <RangeTabs value={range} onChange={setRange} />
            </div>

            {visible.length > 1 ? (
              <RateChart data={chartData} pairLabel={`${base} → ${quote}`} />
            ) : (
              <div className="flex h-[380px] items-center justify-center text-sm text-ink-muted">
                No hay suficientes lecturas en este rango — prueba un rango
                mayor.
              </div>
            )}

            <div className="mt-4">
              <StatsBar
                stats={stats}
                rangeLabel={range === "TODO" ? "todo" : range}
              />
            </div>
          </section>

          <aside className="flex flex-col gap-5">
            {signal?.signal && (
              <section
                aria-label="Señal"
                className="rounded-xl border border-hairline bg-surface p-4"
              >
                <h2 className="mb-3 text-sm font-semibold text-ink-2">
                  Señal (últimas 24 lecturas)
                </h2>
                <SignalBadge
                  signal={signal.signal}
                  diffPct={signal.diffPct ?? 0}
                />
              </section>
            )}
            <Converter base={base} quote={quote} rate={last.value} />
            {board?.key === quote && board.entries.length > 0 && (
              <CurrencyBoard
                quote={quote}
                entries={board.entries}
                activeBase={base}
                onSelect={setBase}
              />
            )}
          </aside>
        </main>
      )}

      <footer className="mt-auto border-t border-hairline pt-4 text-xs leading-relaxed text-ink-muted">
        Esta herramienta compara el tipo de cambio contra tu propio historial
        guardado. Es una referencia personal, no asesoría financiera, y puede
        diferir del tipo de cambio real que ofrezca tu banco o casa de cambio.
      </footer>
    </div>
  );
}
