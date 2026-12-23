"use client";

import { useState } from "react";

export type SpreadPoint = { at: number; entry?: number; exit?: number; past?: number };

const SERIES = [
  { key: "past", color: "#3b82f6" },
  { key: "entry", color: "var(--color-green)" },
  { key: "exit", color: "var(--color-red)" },
] as const;

export function SpreadChart({ points, locale }: { points: SpreadPoint[]; locale: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const values = points.flatMap((p) =>
    SERIES.flatMap(({ key }) => (p[key] == null ? [] : [p[key]])),
  );
  if (values.length === 0) return <div className="h-64" />;

  // Scale to the data, so small moves stay visible on a large spread.
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = Math.max((high - low) * 0.1, 0.05);
  const min = low - pad;
  const max = high + pad;
  const start = points[0].at;
  const span = points[points.length - 1].at - start || 1;
  const x = (at: number) => ((at - start) / span) * 600;
  const y = (value: number) => ((max - value) / (max - min)) * 200;
  const time = (at: number) =>
    new Date(at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const picked = hover == null ? undefined : points[hover];

  function pick(event: React.PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = start + ((event.clientX - box.left) / box.width) * span;
    let nearest = 0;
    points.forEach((p, i) => {
      if (Math.abs(p.at - at) < Math.abs(points[nearest].at - at)) nearest = i;
    });
    setHover(nearest);
  }

  return (
    <div className="text-xs text-zinc-500 tabular-nums">
      <div className="mb-1 h-4">
        {picked
          ? `${time(picked.at)} · ${SERIES.flatMap(({ key }) =>
              picked[key] == null ? [] : [`${picked[key].toFixed(2)}%`],
            ).join(" / ")}`
          : ""}
      </div>
      <div className="flex gap-2">
        <svg
          viewBox="0 0 600 200"
          preserveAspectRatio="none"
          className="h-56 min-w-0 flex-1 touch-pan-y"
          role="img"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setHover(null)}
        >
          {[0.1, 0.3, 0.5, 0.7, 0.9].map((part) => (
            <line key={part} x1="0" x2="600" y1={part * 200} y2={part * 200} stroke="currentColor" opacity="0.15" vectorEffect="non-scaling-stroke" />
          ))}
          {min < 0 && max > 0 ? (
            <line x1="0" x2="600" y1={y(0)} y2={y(0)} stroke="currentColor" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          ) : null}
          {SERIES.map(({ key, color }) => (
            <polyline
              key={key}
              points={points
                .flatMap((p) => (p[key] == null ? [] : [`${x(p.at)},${y(p[key])}`]))
                .join(" ")}
              fill="none"
              stroke={color}
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {picked ? (
            <line x1={x(picked.at)} x2={x(picked.at)} y1="0" y2="200" stroke="currentColor" vectorEffect="non-scaling-stroke" />
          ) : null}
        </svg>
        <div className="flex h-56 flex-col justify-between text-right">
          {[0.1, 0.3, 0.5, 0.7, 0.9].map((part) => (
            <span key={part}>{(max - (max - min) * part).toFixed(2)}%</span>
          ))}
        </div>
      </div>
      <div className="mt-1 flex justify-between pr-14">
        <span>{time(start)}</span>
        <span>{time(start + span / 2)}</span>
        <span>{time(start + span)}</span>
      </div>
    </div>
  );
}
