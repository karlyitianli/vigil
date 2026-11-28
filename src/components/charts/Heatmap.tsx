import { dayOfWeek } from "../../lib/dates";
import { fmtDuration } from "../../lib/format";
import { useChartTheme } from "./chart-colors";

const CELL = 13;
const STEP = 15.5;
const ROW_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** GitHub-style rhythm heatmap: columns are weeks, rows are weekdays. */
export function Heatmap({ days }: { days: { date: string; minutes: number }[] }) {
  const theme = useChartTheme();
  const max = Math.max(1, ...days.map((d) => d.minutes));
  // Group into Monday-start weeks.
  const weeks: ({ date: string; minutes: number } | null)[][] = [];
  let current: ({ date: string; minutes: number } | null)[] = new Array(7).fill(null);
  for (const day of days) {
    const row = (dayOfWeek(day.date) + 6) % 7;
    if (row === 0 && current.some((c) => c !== null)) {
      weeks.push(current);
      current = new Array(7).fill(null);
    }
    current[row] = day;
  }
  if (current.some((c) => c !== null)) weeks.push(current);

  const width = 30 + weeks.length * STEP + 4;
  const height = 8 + 7 * STEP;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-2xl" role="img" aria-label="Daily rhythm heatmap">
      {ROW_LABELS.map((label, row) => (
        <text key={label} x={0} y={8 + row * STEP + CELL - 3} fontSize={9} fill="var(--muted-foreground)">
          {label}
        </text>
      ))}
      {weeks.map((week, col) =>
        week.map((day, row) =>
          day ? (
            <rect
              key={day.date}
              x={30 + col * STEP}
              y={8 + row * STEP}
              width={CELL}
              height={CELL}
              rx={2.5}
              fill={day.minutes === 0 ? "var(--muted)" : theme.bar}
              fillOpacity={day.minutes === 0 ? 1 : 0.14 + 0.86 * (day.minutes / max)}
            >
              <title>
                {day.date}: {fmtDuration(day.minutes)}
              </title>
            </rect>
          ) : null
        )
      )}
    </svg>
  );
}
