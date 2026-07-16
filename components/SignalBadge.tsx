import type { Signal } from "@/lib/signal";
import { formatPct } from "@/lib/format";

const STYLES: Record<Signal, { badge: string; dot: string }> = {
  COMPRAR: {
    badge: "border-up/40 bg-up/10 text-up",
    dot: "bg-up",
  },
  VENDER: {
    badge: "border-down/40 bg-down/10 text-down",
    dot: "bg-down",
  },
  ESPERAR: {
    badge: "border-hairline bg-surface-2 text-ink-2",
    dot: "bg-ink-muted",
  },
};

interface SignalBadgeProps {
  signal: Signal;
  diffPct: number;
}

export function SignalBadge({ signal, diffPct }: SignalBadgeProps) {
  const s = STYLES[signal];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${s.badge}`}
      title="Señal vs promedio de las últimas 24 lecturas"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />
      {signal}
      <span className="font-normal opacity-80">
        {formatPct(diffPct)} vs promedio
      </span>
    </span>
  );
}
