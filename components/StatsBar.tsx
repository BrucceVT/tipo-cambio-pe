import type { RangeStats } from "@/lib/rates";
import { formatPct, formatRate } from "@/lib/format";

interface StatsBarProps {
  stats: RangeStats;
  rangeLabel: string;
}

function Tile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "up" | "down";
}) {
  const valueColor =
    tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink";
  return (
    <div className="flex-1 rounded-xl border border-hairline bg-surface px-4 py-3">
      <div className="text-xs text-ink-muted">{label}</div>
      <div className={`mt-1 text-base font-semibold tabular-nums ${valueColor}`}>
        {value}
      </div>
    </div>
  );
}

export function StatsBar({ stats, rangeLabel }: StatsBarProps) {
  const tone =
    stats.changePct > 0 ? "up" : stats.changePct < 0 ? "down" : undefined;

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Tile
        label={`Variación (${rangeLabel})`}
        value={formatPct(stats.changePct)}
        tone={tone}
      />
      <Tile label="Máximo" value={formatRate(stats.max)} />
      <Tile label="Mínimo" value={formatRate(stats.min)} />
      <Tile label="Promedio" value={formatRate(stats.avg)} />
    </div>
  );
}
