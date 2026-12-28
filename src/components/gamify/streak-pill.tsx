export function StreakPill({ days }: { days: number }) {
  const label = days === 1 ? "1 day streak" : `${days} day streak`;
  return (
    <span
      className={`inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-sm font-bold ${days > 0 ? "bg-orange-100 text-orange-700" : "bg-ink-100 text-ink-600"}`}
      aria-label={label}
      title={label}
    >
      <span aria-hidden="true">🔥</span>
      {days}
    </span>
  );
}
