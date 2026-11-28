import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CategoryRollup } from "../../lib/aggregate";
import { fmtDuration, fmtPct } from "../../lib/format";
import { CATEGORY_COLORS } from "./chart-colors";

function DonutTooltip(props: {
  active?: boolean;
  payload?: { payload: CategoryRollup }[];
}) {
  if (!props.active || !props.payload?.length) return null;
  const c = props.payload[0].payload;
  return (
    <div className="bg-popover text-popover-foreground rounded-md border px-2.5 py-1.5 text-xs shadow-md">
      <div className="font-medium">{c.category}</div>
      <div>
        {fmtDuration(c.minutes)} · {fmtPct(c.share)}
      </div>
    </div>
  );
}

export function CategoryDonut({ categories, size = 190 }: { categories: CategoryRollup[]; size?: number }) {
  const data = categories.filter((c) => c.minutes > 0);
  if (data.length === 0) {
    return <p className="text-muted-foreground text-sm">No sessions in this period.</p>;
  }
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<DonutTooltip />} />
            <Pie data={data} dataKey="minutes" nameKey="category" innerRadius="62%" outerRadius="92%" paddingAngle={1.5} strokeWidth={0}>
              {data.map((c) => (
                <Cell key={c.category} fill={CATEGORY_COLORS[c.category] ?? "#9a938a"} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="min-w-44 flex-1 text-sm">
        {data.map((c) => (
          <li key={c.category} className="flex items-center gap-2 py-0.5">
            <span
              className="inline-block size-2.5 rounded-sm"
              style={{ backgroundColor: CATEGORY_COLORS[c.category] ?? "#9a938a" }}
            />
            <span className="flex-1">{c.category}</span>
            <span className="text-muted-foreground">{fmtDuration(c.minutes)}</span>
            <span className="text-muted-foreground w-12 text-right">{fmtPct(c.share)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
