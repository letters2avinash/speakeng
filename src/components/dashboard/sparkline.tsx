/** Score trend without a chart library. Points are 0-100, oldest first. */
export function Sparkline({ points, label }: { points: number[]; label: string }) {
  if (points.length < 2) {
    return <p className="text-sm text-ink-500">Score a few answers to see your trend.</p>;
  }
  const w = 320;
  const h = 80;
  const step = w / (points.length - 1);
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)},${(h - (p / 100) * h).toFixed(1)}`).join(" ");
  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="h-24 w-full">
        <path d={d} fill="none" stroke="currentColor" strokeWidth={2.5} className="text-brand-600" />
      </svg>
      <figcaption className="mt-1 text-xs text-ink-500">
        {label}: first {points[0]}, latest {points[points.length - 1]}
      </figcaption>
    </figure>
  );
}
