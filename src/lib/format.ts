// Small display formatters shared by the report views.

export function fmtDuration(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = minutes / 60;
  return `${h >= 100 ? Math.round(h).toLocaleString("en-US") : h.toFixed(1)} h`;
}

export function fmtDelta(minutes: number): string {
  const sign = minutes > 0 ? "+" : minutes < 0 ? "-" : "";
  return `${sign}${fmtDuration(Math.abs(minutes))}`;
}

export function fmtPct(fraction: number): string {
  return `${(fraction * 100).toFixed(1)}%`;
}

export function fmtDeltaPct(pct: number | null): string {
  if (pct === null) return "new";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${(pct * 100).toFixed(0)}%`;
}
