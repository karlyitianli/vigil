import type { Session } from "../../lib/aggregate";
import { fmtDuration } from "../../lib/format";
import { packSessions } from "../../lib/timeline";
import { CATEGORY_COLORS } from "./chart-colors";

const WIDTH = 720; // 0.5 px per minute
const LANE_HEIGHT = 22;
const AXIS_HEIGHT = 20;

/** One day's sessions as blocks on a 24-hour axis, overlaps stacked in lanes. */
export function SessionTimeline({ sessions }: { sessions: Session[] }) {
  if (sessions.length === 0) {
    return <p className="text-muted-foreground text-sm">No sessions recorded this day.</p>;
  }
  const { blocks, laneCount } = packSessions(sessions);
  const height = AXIS_HEIGHT + laneCount * LANE_HEIGHT + 4;
  const hourMarks = [0, 3, 6, 9, 12, 15, 18, 21, 24];
  return (
    <svg viewBox={`0 0 ${WIDTH} ${height}`} className="w-full" role="img" aria-label="Session timeline for the day">
      {hourMarks.map((h) => (
        <g key={h}>
          <line
            x1={h * 30}
            x2={h * 30}
            y1={AXIS_HEIGHT - 4}
            y2={height - 2}
            stroke="var(--border)"
            strokeWidth={1}
          />
          <text x={h * 30 + (h === 0 ? 0 : h === 24 ? -4 : 2)} y={12} fontSize={10} fill="var(--muted-foreground)">
            {h === 24 ? "24" : String(h).padStart(2, "0")}
          </text>
        </g>
      ))}
      {blocks.map((b, i) => (
        <rect
          key={i}
          x={b.startMin * 0.5}
          y={AXIS_HEIGHT + b.lane * LANE_HEIGHT}
          width={Math.max(3, (b.endMin - b.startMin) * 0.5)}
          height={LANE_HEIGHT - 5}
          rx={4}
          fill={CATEGORY_COLORS[b.session.category] ?? "#9a938a"}
          fillOpacity={0.88}
        >
          <title>
            {b.session.domain} · {b.session.start.slice(11, 16)} · {fmtDuration(b.session.minutes)}
          </title>
        </rect>
      ))}
    </svg>
  );
}
