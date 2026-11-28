import { dailySeries, type Session } from "../../lib/aggregate";
import { addDays, startOfWeek } from "../../lib/dates";
import { fmtDuration } from "../../lib/format";
import { cn } from "@/lib/utils";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The week at a glance: seven day cells with totals, tap to jump to a day. */
export function WeekStrip({
  sessions,
  date,
  onSelect,
}: {
  sessions: Session[];
  date: string;
  onSelect: (date: string) => void;
}) {
  const weekStart = startOfWeek(date);
  const days = dailySeries(sessions, { start: weekStart, end: addDays(weekStart, 6) });
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {days.map((d, i) => {
        const selected = d.date === date;
        return (
          <button
            key={d.date}
            type="button"
            onClick={() => onSelect(d.date)}
            aria-pressed={selected}
            className={cn(
              "rounded-lg border px-1 py-2 text-center transition-colors",
              selected
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card hover:bg-accent"
            )}
          >
            <div className={cn("text-[11px] font-medium tracking-wide uppercase", selected ? "" : "text-muted-foreground")}>
              {DAY_LABELS[i]}
            </div>
            <div className="text-base leading-tight font-semibold">{Number(d.date.slice(8, 10))}</div>
            <div className={cn("text-[11px]", selected ? "" : "text-muted-foreground")}>
              {fmtDuration(d.minutes)}
            </div>
          </button>
        );
      })}
    </div>
  );
}
