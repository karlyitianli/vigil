import type { Summary } from "../../lib/aggregate";
import { fmtDuration, fmtPct } from "../../lib/format";
import { CATEGORY_COLORS } from "../charts/chart-colors";

export function TopSites({ summary, limit = 8 }: { summary: Summary; limit?: number }) {
  const top = summary.byDomain.slice(0, limit);
  const max = top[0]?.minutes ?? 1;
  return (
    <ul className="flex flex-col gap-2.5">
      {top.map((d, i) => (
        <li key={d.domain}>
          <div className="flex items-baseline gap-2 text-sm">
            <span className="text-muted-foreground w-5">{i + 1}.</span>
            <span className="font-medium">{d.domain}</span>
            <span className="text-muted-foreground text-xs">{d.category}</span>
            <span className="flex-1" />
            <span>{fmtDuration(d.minutes)}</span>
            <span className="text-muted-foreground w-12 text-right">{fmtPct(d.share)}</span>
          </div>
          <div className="bg-muted mt-1 ml-7 h-1.5 rounded-full">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(2, (d.minutes / max) * 100)}%`,
                backgroundColor: CATEGORY_COLORS[d.category] ?? "#9a938a",
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
