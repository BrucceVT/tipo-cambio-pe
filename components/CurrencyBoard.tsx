"use client";

import { getCurrency } from "@/lib/currencies";
import type { BoardEntry } from "@/lib/rates";
import { formatPct, formatRate } from "@/lib/format";

interface CurrencyBoardProps {
  /** moneda local en la que se expresa cada cotización */
  quote: string;
  entries: BoardEntry[];
  /** moneda actualmente graficada (fila resaltada) */
  activeBase: string;
  onSelect: (base: string) => void;
}

function ChangeChip({ changePct }: { changePct: number | null }) {
  if (changePct === null) {
    return <span className="text-xs text-ink-muted">—</span>;
  }
  const tone =
    changePct > 0 ? "text-up" : changePct < 0 ? "text-down" : "text-ink-muted";
  return (
    <span className={`text-xs font-medium tabular-nums ${tone}`}>
      {formatPct(changePct)}
    </span>
  );
}

export function CurrencyBoard({
  quote,
  entries,
  activeBase,
  onSelect,
}: CurrencyBoardProps) {
  const quoteCur = getCurrency(quote);

  return (
    <section
      aria-label="Pizarra de cotizaciones"
      className="rounded-xl border border-hairline bg-surface p-4"
    >
      <h2 className="text-sm font-semibold text-ink-2">
        Cotizaciones en {quoteCur?.name.toLowerCase() ?? quote}
      </h2>
      <p className="mb-2 text-xs text-ink-muted">
        1 unidad de cada moneda · variación 24 h
      </p>

      <ul className="max-h-80 divide-y divide-hairline overflow-y-auto">
        {entries.map((entry) => {
          const cur = getCurrency(entry.code);
          const active = entry.code === activeBase;
          return (
            <li key={entry.code}>
              <button
                type="button"
                onClick={() => onSelect(entry.code)}
                aria-pressed={active}
                aria-label={`Ver ${cur?.name ?? entry.code} en el gráfico`}
                className={`flex w-full items-center justify-between gap-2 px-2 py-2 text-left transition-colors hover:bg-surface-2 ${
                  active ? "bg-surface-2" : ""
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span aria-hidden>{cur?.flag}</span>
                  <span className="text-sm font-medium text-ink">
                    {entry.code}
                  </span>
                  <span className="truncate text-xs text-ink-muted">
                    {cur?.name}
                  </span>
                </span>
                <span className="flex shrink-0 items-baseline gap-3">
                  <span className="text-sm font-semibold tabular-nums text-ink">
                    {formatRate(entry.rate)}
                  </span>
                  <ChangeChip changePct={entry.changePct} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
