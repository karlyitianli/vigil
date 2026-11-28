import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { summarize, type Session } from "../../lib/aggregate";
import { rangeForMonth, type DateRange } from "../../lib/dates";
import { fmtDuration } from "../../lib/format";
import { CATEGORY_COLORS, useChartTheme } from "./chart-colors";

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CATEGORIES = Object.keys(CATEGORY_COLORS);

interface DriftDatum {
  label: string;
  total: number;
  [category: string]: number | string;
}

function DriftTooltip(props: { active?: boolean; payload?: { payload: DriftDatum }[] }) {
  if (!props.active || !props.payload?.length) return null;
  const d = props.payload[0].payload;
  return (
    <div className="bg-popover text-popover-foreground rounded-md border px-2.5 py-1.5 text-xs shadow-md">
      <div className="font-medium">{d.label}</div>
      <div>{fmtDuration(d.total)} total</div>
    </div>
  );
}

/** Stacked monthly bars: how the category mix drifts across a quarter or year. */
export function CategoryDrift({ sessions, range, height = 240 }: { sessions: Session[]; range: DateRange; height?: number }) {
  const theme = useChartTheme();
  const months: DriftDatum[] = [];
  let cursor = range.start.slice(0, 7);
  const last = range.end.slice(0, 7);
  while (cursor <= last) {
    const summary = summarize(sessions, rangeForMonth(`${cursor}-15`));
    const datum: DriftDatum = {
      label: `${MONTH_SHORT[Number(cursor.slice(5, 7)) - 1]} ${cursor.slice(2, 4)}`,
      total: summary.totalMinutes,
    };
    for (const c of summary.byCategory) datum[c.category] = Math.round((c.minutes / 60) * 10) / 10;
    months.push(datum);
    const y = Number(cursor.slice(0, 4));
    const m = Number(cursor.slice(5, 7));
    cursor = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  }
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={months} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={theme.grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: theme.axis, fontSize: 11 }} axisLine={{ stroke: theme.grid }} tickLine={false} />
          <YAxis tick={{ fill: theme.axis, fontSize: 11 }} axisLine={false} tickLine={false} width={36} tickFormatter={(v: number) => `${v}h`} />
          <Tooltip content={<DriftTooltip />} cursor={{ fill: theme.grid }} />
          {CATEGORIES.map((category) => (
            <Bar key={category} dataKey={category} stackId="mix" fill={CATEGORY_COLORS[category]} fillOpacity={0.9} />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {CATEGORIES.map((category) => (
          <li key={category} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ backgroundColor: CATEGORY_COLORS[category] }} />
            {category}
          </li>
        ))}
      </ul>
    </div>
  );
}
