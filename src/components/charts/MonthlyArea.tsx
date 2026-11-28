import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtDuration } from "../../lib/format";
import { useChartTheme } from "./chart-colors";

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function AreaTooltip(props: { active?: boolean; payload?: { payload: { label: string; minutes: number } }[] }) {
  if (!props.active || !props.payload?.length) return null;
  const d = props.payload[0].payload;
  return (
    <div className="bg-popover text-popover-foreground rounded-md border px-2.5 py-1.5 text-xs shadow-md">
      <div className="font-medium">{d.label}</div>
      <div>{fmtDuration(d.minutes)}</div>
    </div>
  );
}

/** Monthly totals as a filled area: the year's shape at a glance. */
export function MonthlyArea({ months, height = 240 }: { months: { month: string; minutes: number }[]; height?: number }) {
  const theme = useChartTheme();
  const data = months.map((m) => ({
    label: `${MONTH_SHORT[Number(m.month.slice(5, 7)) - 1]} ${m.month.slice(2, 4)}`,
    minutes: m.minutes,
    hours: Math.round((m.minutes / 60) * 10) / 10,
  }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={theme.grid} vertical={false} />
        <XAxis dataKey="label" tick={{ fill: theme.axis, fontSize: 11 }} axisLine={{ stroke: theme.grid }} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
        <YAxis tick={{ fill: theme.axis, fontSize: 11 }} axisLine={false} tickLine={false} width={36} tickFormatter={(v: number) => `${v}h`} />
        <Tooltip content={<AreaTooltip />} />
        <Area type="monotone" dataKey="hours" stroke={theme.bar} strokeWidth={2} fill={theme.bar} fillOpacity={0.2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
