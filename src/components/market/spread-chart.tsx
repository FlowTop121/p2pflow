export type SpreadPoint = { at: number; entry: number; exit: number };

export function SpreadChart({ points }: { points: SpreadPoint[] }) {
  const values = points.flatMap((p) => [p.entry, p.exit]);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const range = max - min || 1;
  const y = (value: number) => 5 + ((max - value) / range) * 190;
  const line = (key: "entry" | "exit") =>
    points
      .map((p, i) => `${(i / Math.max(points.length - 1, 1)) * 600},${y(p[key])}`)
      .join(" ");

  return (
    <div className="flex gap-2 text-xs text-zinc-500 tabular-nums">
      <svg viewBox="0 0 600 200" preserveAspectRatio="none" className="h-56 min-w-0 flex-1" role="img">
        <line x1="0" x2="600" y1={y(0)} y2={y(0)} stroke="currentColor" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" opacity="0.5" />
        {(["entry", "exit"] as const).map((key) => (
          <polyline
            key={key}
            points={line(key)}
            fill="none"
            stroke={key === "entry" ? "var(--color-green)" : "var(--color-red)"}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="flex h-56 flex-col justify-between text-right">
        <span>{max.toFixed(2)}%</span>
        <span>{min.toFixed(2)}%</span>
      </div>
    </div>
  );
}
