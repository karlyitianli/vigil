import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { isWeekend } from "../../lib/dates";
import { fmtDuration } from "../../lib/format";
import { useChartTheme } from "./chart-colors";

export interface BarDatum {
  label: string;
  minutes: number;
  muted?: boolean;
  tooltipLabel: string;
}

function ChartTooltip(props: {
  active?: boolean;
  payload?: { payload: BarDatum }[];
}) {
  if (!props.active || !props.payload?.length) return null;
  const d = props.payload[0].payload;
  return (
    <div className="bg-popover text-popover-foreground rounded-md border px-2.5 py-1.5 text-xs shadow-md">
      <div className="font-medium">{d.tooltipLabel}</div>
      <div>{fmtDuration(d.minutes)}</div>
    </div>
  );
}

export function MinuteBars({ data, height = 220 }: { data: BarDatum[]; height?: number }) {
  const theme = useChartTheme();
  const chartData = data.map((d) => ({ ...d, hours: d.minutes / 60 }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={theme.grid} vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: theme.axis, fontSize: 11 }}
          axisLine={{ stroke: theme.grid }}
          tickLine={false}
          interval="preserveStartEnd"
          minTickGap={8}
        />
        <YAxis
          tick={{ fill: theme.axis, fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          width={36}
          tickFormatter={(v: number) => `${v}h`}
        />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: theme.grid }} />
        <Bar dataKey="hours" radius={[3, 3, 0, 0]}>
          {chartData.map((d) => (
            <Cell key={d.tooltipLabel} fill={d.muted ? theme.barMuted : theme.bar} fillOpacity={d.muted ? 0.45 : 0.9} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Daily bars for a period: day-of-month labels, weekend bars muted. */
export function DailyBars({ days, height }: { days: { date: string; minutes: number }[]; height?: number }) {
  const data: BarDatum[] = days.map((d) => ({
    label: d.date.slice(8, 10).replace(/^0/, ""),
    minutes: d.minutes,
    muted: isWeekend(d.date),
    tooltipLabel: d.date,
  }));
  return <MinuteBars data={data} height={height} />;
}
