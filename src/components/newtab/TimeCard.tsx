import { useEffect, useRef, useState } from "react";

import { Card, CardContent } from "@/components/ui/card";

/** Captured once per page load so accrued time stays continuous across period switches. */
const PAGE_LOAD_MS = Date.now();
const LOAD_DAY = localDayKey(new Date(PAGE_LOAD_MS));

function localDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function localMidnightMs(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

interface Props {
  /** Total tracked minutes for the period. */
  minutes: number;
  /** Week/Month/Quarter/Year render a days unit in front: DD:HH:MM:SS. */
  showDays?: boolean;
  /** Today resets to 00:00:00 once the local day rolls over. */
  resetAtMidnight?: boolean;
  /** The base minutes already update live (extension tracker); accrue
      locally from `asOfMs` while the dashboard is not the focused tab
      (the tracker never counts the dashboard itself, so every period's
      clock holds while it has focus and ticks while you are elsewhere). */
  live?: boolean;
  /** Timestamp of the tracker read behind `minutes`. The live clock
      accrues locally from it; the next changed read re-anchors. */
  asOfMs?: number;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export default function TimeCard({
  minutes,
  showDays = false,
  resetAtMidnight = false,
  live = false,
  asOfMs,
}: Props) {
  // Accrual anchors to the page load; when the local day flips under a
  // daily-reset period, it re-anchors to that midnight so the clock rolls
  // back to 00:00:00 and starts the new day from zero.
  const [anchor, setAnchor] = useState(() => ({ day: LOAD_DAY, ms: PAGE_LOAD_MS }));
  const [nowMs, setNowMs] = useState(() => Date.now());
  // Seconds earned locally since the last tracker read, counted only while
  // the dashboard tab does not have focus: while it is focused the tracker
  // accrues nothing (its own new tab is excluded), so the clock holds.
  const [earnedSeconds, setEarnedSeconds] = useState(0);
  const focusedRef = useRef(true);
  const lastTickRef = useRef(Date.now());

  useEffect(() => {
    const sync = () => {
      focusedRef.current = document.hasFocus();
    };
    sync();
    window.addEventListener("focus", sync);
    window.addEventListener("blur", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", sync);
    };
  }, []);

  // A changed tracker read absorbs the locally accrued time; start over.
  useEffect(() => {
    setEarnedSeconds(0);
    lastTickRef.current = Date.now();
  }, [asOfMs]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      if (resetAtMidnight) {
        const day = localDayKey(new Date(now));
        if (day !== anchor.day) {
          setAnchor({ day, ms: localMidnightMs(new Date(now)) });
          setEarnedSeconds(0);
          lastTickRef.current = now;
          return;
        }
      }
      // Wall-clock delta, not tick count: a throttled background tab still
      // earns the full elapsed span on its next wake.
      const delta = Math.max(0, Math.floor((now - lastTickRef.current) / 1000));
      lastTickRef.current = now;
      if (live && !focusedRef.current && delta > 0) {
        setEarnedSeconds((seconds) => seconds + delta);
      }
      setNowMs(now);
    }, 1000);
    return () => window.clearInterval(id);
  }, [anchor, resetAtMidnight, live]);

  const dayFlipped = resetAtMidnight && anchor.day !== LOAD_DAY;
  const baseSeconds = dayFlipped ? 0 : minutes * 60;
  const elapsedSeconds = Math.floor((nowMs - anchor.ms) / 1000);
  // Tracker minutes carry sub-second precision (seconds / 60); floor once
  // here so every segment renders a whole number instead of 44.57 or a
  // float artifact like 15.700000000000003 overflowing the card.
  const totalSeconds = dayFlipped
    ? elapsedSeconds
    : Math.floor(baseSeconds + (live ? earnedSeconds : elapsedSeconds));

  const days = showDays ? Math.floor(totalSeconds / 86400) : 0;
  const rest = totalSeconds % 86400;
  const hours = Math.floor(rest / 3600);
  const mins = Math.floor((rest % 3600) / 60);
  const secs = rest % 60;

  return (
    <Card className="rounded-lg border-[#E4E4E7] bg-[#FAFAFA] py-6 shadow-none">
      <CardContent className="flex items-start justify-center p-0">
        {showDays ? (
          <>
            <Segment value={pad(days)} label="Days" />
            <Colon />
          </>
        ) : null}
        <Segment value={pad(hours)} label="Hours" />
        <Colon />
        <Segment value={pad(mins)} label="Minutes" />
        <Colon />
        <Segment value={pad(secs)} label="Seconds" />
      </CardContent>
    </Card>
  );
}

function Segment({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-[2px] md:min-w-[112px]">
      <span className="text-[56px] font-semibold leading-[68px] text-[#1A1A1A] md:text-[80px] md:leading-[97px]">{value}</span>
      <span className="text-[13px] font-medium uppercase leading-[18px] tracking-[1.5px] text-[#1A1A1A]/50">
        {label}
      </span>
    </div>
  );
}

function Colon() {
  return (
    <span
      className="colon-blink w-4 text-center text-[56px] font-normal leading-[68px] text-[#1A1A1A] md:w-[31px] md:text-[80px] md:leading-[97px]"
      aria-hidden="true"
    >
      :
    </span>
  );
}
