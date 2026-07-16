"use client";

import { CURRENCIES } from "@/lib/currencies";

interface PairSelectorProps {
  base: string;
  quote: string;
  onChange: (base: string, quote: string) => void;
}

function CurrencySelect({
  id,
  label,
  value,
  exclude,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  exclude: string;
  onChange: (code: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-ink-muted">{label}</span>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-hairline bg-surface-2 px-3 py-2 text-sm text-ink outline-none transition-colors hover:border-baseline focus:border-series"
      >
        {CURRENCIES.map((c) => (
          <option key={c.code} value={c.code} disabled={c.code === exclude}>
            {c.flag} {c.code} — {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function PairSelector({ base, quote, onChange }: PairSelectorProps) {
  return (
    <div className="flex items-end gap-2">
      <CurrencySelect
        id="base"
        label="De"
        value={base}
        exclude={quote}
        onChange={(code) => onChange(code, quote)}
      />
      <button
        type="button"
        onClick={() => onChange(quote, base)}
        title="Invertir par"
        aria-label="Invertir par"
        className="rounded-lg border border-hairline bg-surface-2 px-3 py-2 text-sm text-ink-2 transition-colors hover:border-baseline hover:text-ink"
      >
        ⇄
      </button>
      <CurrencySelect
        id="quote"
        label="A"
        value={quote}
        exclude={base}
        onChange={(code) => onChange(base, code)}
      />
    </div>
  );
}
