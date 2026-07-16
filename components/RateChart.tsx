"use client";

import { useEffect, useRef, useState } from "react";
import {
  AreaSeries,
  ColorType,
  createChart,
  CrosshairMode,
  type UTCTimestamp,
} from "lightweight-charts";
import { formatDateTime, formatRate } from "@/lib/format";

export interface ChartPoint {
  time: UTCTimestamp;
  value: number;
}

interface RateChartProps {
  data: ChartPoint[];
  pairLabel: string; // p.ej. "USD → PEN"
}

const SERIES = "#3987e5";
const INK_MUTED = "#898781";
const HAIRLINE = "#2c2c2a";
const BASELINE = "#383835";

export function RateChart({ data, pairLabel }: RateChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ t: number; value: number } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: INK_MUTED,
        fontSize: 11,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: HAIRLINE },
        horzLines: { color: HAIRLINE },
      },
      crosshair: {
        mode: CrosshairMode.Magnet,
        vertLine: { color: BASELINE, labelBackgroundColor: BASELINE },
        horzLine: { color: BASELINE, labelBackgroundColor: BASELINE },
      },
      rightPriceScale: { borderColor: BASELINE },
      timeScale: {
        borderColor: BASELINE,
        timeVisible: true,
        secondsVisible: false,
      },
      localization: { priceFormatter: formatRate },
      width: container.clientWidth,
      height: 380,
    });

    const series = chart.addSeries(AreaSeries, {
      lineColor: SERIES,
      lineWidth: 2,
      topColor: "rgba(57, 135, 229, 0.28)",
      bottomColor: "rgba(57, 135, 229, 0.02)",
      priceLineColor: SERIES,
      crosshairMarkerRadius: 5,
    });
    series.setData(data);
    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param) => {
      const point = param.seriesData.get(series) as
        | { time: UTCTimestamp; value: number }
        | undefined;
      setHover(
        point ? { t: point.time as number, value: point.value } : null
      );
    });

    const observer = new ResizeObserver(() => {
      chart.applyOptions({ width: container.clientWidth });
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      chart.remove();
    };
  }, [data]);

  return (
    <div className="relative">
      <div
        className="pointer-events-none absolute left-3 top-2 z-10 rounded bg-surface-2/90 px-2.5 py-1.5 text-xs"
        aria-live="polite"
      >
        <span className="text-ink-muted">{pairLabel}</span>
        {hover && (
          <span className="ml-2 font-medium text-ink">
            {formatRate(hover.value)}
            <span className="ml-2 font-normal text-ink-2">
              {formatDateTime(hover.t)}
            </span>
          </span>
        )}
      </div>
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
