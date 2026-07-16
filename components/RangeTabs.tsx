"use client";

export type RangeKey = "24H" | "7D" | "1M" | "3M" | "TODO";

export const RANGE_SECONDS: Record<RangeKey, number | null> = {
  "24H": 24 * 3600,
  "7D": 7 * 24 * 3600,
  "1M": 30 * 24 * 3600,
  "3M": 90 * 24 * 3600,
  TODO: null, // sin corte: todo el historial
};

const LABELS: Record<RangeKey, string> = {
  "24H": "24 h",
  "7D": "7 días",
  "1M": "1 mes",
  "3M": "3 meses",
  TODO: "Todo",
};

interface RangeTabsProps {
  value: RangeKey;
  onChange: (range: RangeKey) => void;
}

export function RangeTabs({ value, onChange }: RangeTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Rango de tiempo"
      className="inline-flex rounded-lg border border-hairline bg-surface-2 p-0.5"
    >
      {(Object.keys(RANGE_SECONDS) as RangeKey[]).map((key) => (
        <button
          key={key}
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            value === key
              ? "bg-baseline text-ink"
              : "text-ink-muted hover:text-ink-2"
          }`}
        >
          {LABELS[key]}
        </button>
      ))}
    </div>
  );
}
