import { useEffect, useMemo, useState } from "react";

import { formatClock, type CalendarEvent } from "@/lib/notes";
import { dayOfWeek, parseKey, type DateKey } from "@/lib/dates";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const FIRST_HOUR = 6; // 6 AM
const LAST_HOUR = 23; // 11 PM label, grid ends at midnight
const ROW_H = 36;

interface Props {
  day: DateKey;
  isToday: boolean;
  events: CalendarEvent[];
}

/** Day calendar panel: events derived from timed tasks in the notes, on an
    hour grid from 6 AM to 11 PM, with a blue now-line on today. */
export default function DayCalendar({ day, isToday, events }: Props) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const { m, d } = parseKey(day);
  const heading = `${DAY_NAMES[dayOfWeek(day)]}, ${MONTH_NAMES[m - 1]} ${d}`;
  const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i);
  const gridH = (LAST_HOUR - FIRST_HOUR + 1) * ROW_H;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNow =
    isToday && nowMinutes >= FIRST_HOUR * 60 && nowMinutes <= (LAST_HOUR + 1) * 60;

  const placed = useMemo(() => placeEvents(events), [events]);

  return (
    <section
      aria-label={`Calendar for ${heading}`}
      className="flex min-h-0 flex-col rounded-xl border border-border bg-card px-6 pb-6 pt-[26px]"
    >
      <h2 className="text-center text-[16px] font-normal leading-[21px] text-[#FAFAFA]">
        {heading}
      </h2>
      <div className="mt-4 border-t border-border" />

      <div className="relative mt-[18px]" style={{ height: gridH }}>
        {hours.map((hour) => (
          <div
            key={hour}
            className="absolute left-0 right-0 flex items-center gap-4"
            style={{ top: (hour - FIRST_HOUR) * ROW_H, height: ROW_H }}
          >
            <span className="w-11 shrink-0 text-right text-[11px] leading-[14px] text-[#52525B]">
              {formatClock(hour * 60).replace(":00", "")}
            </span>
            <span className="h-px flex-1 bg-[#232329]" />
          </div>
        ))}

        {placed.map(({ event, column, columns }) => {
          const top = ((event.start - FIRST_HOUR * 60) / 60) * ROW_H + ROW_H / 2;
          const height = Math.max(((event.end - event.start) / 60) * ROW_H, 30);
          const tall = event.end - event.start > 60;
          const left = `calc(68px + (100% - 84px) * ${column / columns})`;
          const width = `calc((100% - 84px) / ${columns} - ${columns > 1 ? 4 : 0}px)`;
          return (
            <article
              key={event.id}
              className="absolute overflow-hidden rounded-lg border border-[rgba(225,232,255,0.35)] bg-[rgba(225,232,255,0.10)] px-4"
              style={{ top, height, left, width, paddingTop: tall ? 14 : 9 }}
            >
              {tall ? (
                <>
                  <p className="truncate text-[13px] leading-4 text-[#E1E8FF]">{event.title}</p>
                  <p className="mt-1 text-[11px] leading-[14px] text-[#A1A1AA]">
                    {formatClock(event.start)} – {formatClock(event.end)}
                  </p>
                </>
              ) : (
                <p className="truncate text-[12px] leading-4 text-[#E1E8FF]">
                  {event.title} · {formatClock(event.start)} – {formatClock(event.end)}
                </p>
              )}
            </article>
          );
        })}

        {showNow ? (
          <div
            aria-hidden="true"
            className="absolute left-0 right-0 z-10 flex items-center"
            style={{ top: ((nowMinutes - FIRST_HOUR * 60) / 60) * ROW_H + ROW_H / 2 }}
          >
            <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#1F53FF]" />
            <span className="h-px flex-1 bg-[#1F53FF]" />
          </div>
        ) : null}
      </div>
    </section>
  );
}

interface Placed {
  event: CalendarEvent;
  column: number;
  columns: number;
}

/** Simple overlap packing: events that overlap in time split the width. */
function placeEvents(events: CalendarEvent[]): Placed[] {
  const placed: Placed[] = [];
  let cluster: CalendarEvent[] = [];
  let clusterEnd = -1;

  const flush = () => {
    if (cluster.length === 0) return;
    const columns: CalendarEvent[][] = [];
    for (const event of cluster) {
      const free = columns.findIndex(
        (col) => col[col.length - 1].end <= event.start,
      );
      if (free === -1) columns.push([event]);
      else columns[free].push(event);
    }
    columns.forEach((col, column) => {
      for (const event of col) {
        placed.push({ event, column, columns: columns.length });
      }
    });
    cluster = [];
    clusterEnd = -1;
  };

  for (const event of events) {
    if (cluster.length > 0 && event.start >= clusterEnd) flush();
    cluster.push(event);
    clusterEnd = Math.max(clusterEnd, event.end);
  }
  flush();
  return placed;
}
