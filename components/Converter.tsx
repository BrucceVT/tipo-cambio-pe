"use client";

import { useState } from "react";
import { getCurrency } from "@/lib/currencies";
import { convert } from "@/lib/rates";
import { formatAmount, formatRate } from "@/lib/format";

interface ConverterProps {
  base: string;
  quote: string;
  /** tasa actual del par (unidades de quote por 1 base) */
  rate: number;
}

export function Converter({ base, quote, rate }: ConverterProps) {
  const [raw, setRaw] = useState("100");
  const amount = Number(raw);
  const valid = raw !== "" && Number.isFinite(amount) && amount >= 0;

  const baseCur = getCurrency(base);
  const quoteCur = getCurrency(quote);

  return (
    <section
      aria-label="Conversor"
      className="rounded-xl border border-hairline bg-surface p-4"
    >
      <h2 className="mb-3 text-sm font-semibold text-ink-2">Conversor</h2>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-ink-muted">
          Cantidad en {baseCur?.name ?? base}
        </span>
        <div className="flex items-center gap-2 rounded-lg border border-hairline bg-surface-2 px-3 py-2 transition-colors focus-within:border-series">
          <span className="text-sm text-ink-muted">{baseCur?.flag}</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            className="w-full bg-transparent text-right text-lg font-medium text-ink outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            aria-label={`Cantidad en ${base}`}
          />
          <span className="text-sm font-medium text-ink-2">{base}</span>
        </div>
      </label>

      <div className="my-3 text-center text-ink-muted" aria-hidden>
        =
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-hairline bg-surface-2 px-3 py-2">
        <span className="text-sm text-ink-muted">{quoteCur?.flag}</span>
        <output className="w-full text-right text-lg font-semibold text-ink">
          {valid ? formatAmount(convert(amount, rate), quoteCur?.decimals ?? 2) : "—"}
        </output>
        <span className="text-sm font-medium text-ink-2">{quote}</span>
      </div>

      <p className="mt-3 text-xs text-ink-muted">
        1 {base} = {formatRate(rate)} {quote} · 1 {quote} ={" "}
        {formatRate(1 / rate)} {base}
      </p>
    </section>
  );
}
