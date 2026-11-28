// Lane packing for the daily session timeline: sessions sorted by start,
// each placed in the first lane that is free, so overlaps stack instead of
// drawing over each other.

import type { Session } from "./aggregate";

export interface TimelineBlock {
  session: Session;
  lane: number;
  startMin: number; // minutes from midnight
  endMin: number; // capped at 1440
}

export function startMinuteOf(session: Session): number {
  return Number(session.start.slice(11, 13)) * 60 + Number(session.start.slice(14, 16));
}

export function packSessions(sessions: Session[]): { blocks: TimelineBlock[]; laneCount: number } {
  const sorted = [...sessions].sort((a, b) => startMinuteOf(a) - startMinuteOf(b));
  const laneEnds: number[] = [];
  const blocks: TimelineBlock[] = [];
  for (const session of sorted) {
    const startMin = startMinuteOf(session);
    const endMin = Math.min(1440, startMin + session.minutes);
    let lane = laneEnds.findIndex((end) => end <= startMin);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(endMin);
    } else {
      laneEnds[lane] = endMin;
    }
    blocks.push({ session, lane, startMin, endMin });
  }
  return { blocks, laneCount: Math.max(1, laneEnds.length) };
}
