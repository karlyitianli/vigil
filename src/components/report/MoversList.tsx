import { topMovers, type Summary } from "../../lib/aggregate";
import { fmtDelta, fmtDeltaPct, fmtDuration } from "../../lib/format";

export function MoversList({ current, previous, limit = 5 }: { current: Summary; previous: Summary; limit?: number }) {
  const movers = topMovers(current, previous, limit);
  if (movers.length === 0) return <p className="text-muted-foreground text-sm">No changes to show.</p>;
  return (
    <ul className="flex flex-col divide-y">
      {movers.map((m) => (
        <li key={m.domain} className="flex items-baseline gap-2 py-2 text-sm">
          <span className="font-medium">{m.domain}</span>
          <span className="text-muted-foreground text-xs">{m.category}</span>
          <span className="flex-1" />
          <span className="text-muted-foreground">
            {fmtDuration(m.previousMinutes)} → {fmtDuration(m.currentMinutes)}
          </span>
          <span className={m.deltaMinutes > 0 ? "text-[#b0654a]" : "text-[#4e7a51]"}>
            {fmtDelta(m.deltaMinutes)} ({fmtDeltaPct(m.deltaPct)})
          </span>
        </li>
      ))}
    </ul>
  );
}
