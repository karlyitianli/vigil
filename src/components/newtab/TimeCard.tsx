import { useEffect, useState } from "react";

import { Card, CardContent } from "@/components/ui/card";

/** Captured once per page load so accrued time stays continuous across period switches. */
const PAGE_LOAD_MS = Date.now();

interface Props {
  /** Total tracked minutes for the period. */
  minutes: number;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export default function TimeCard({ minutes }: Props) {
  const [accruedSeconds, setAccruedSeconds] = useState(() =>
    Math.floor((Date.now() - PAGE_LOAD_MS) / 1000)
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setAccruedSeconds(Math.floor((Date.now() - PAGE_LOAD_MS) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const totalSeconds = minutes * 60 + accruedSeconds;
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  return (
    <Card className="rounded-lg border-[#E4E4E7] bg-[#FAFAFA] py-6 shadow-none">
      <CardContent className="flex items-start justify-center p-0">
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
    <div className="flex min-w-[112px] flex-col items-center gap-[2px]">
      <span className="text-[80px] font-semibold leading-[97px] text-[#1A1A1A]">{value}</span>
      <span className="text-[13px] font-medium uppercase leading-[18px] tracking-[1.5px] text-[#1A1A1A]/50">
        {label}
      </span>
    </div>
  );
}

function Colon() {
  return (
    <span
      className="colon-blink w-[31px] text-center text-[80px] font-normal leading-[97px] text-[#1A1A1A]"
      aria-hidden="true"
    >
      :
    </span>
  );
}
