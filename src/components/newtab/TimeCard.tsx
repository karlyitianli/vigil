interface Props {
  /** Total tracked minutes for the period. */
  minutes: number;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export default function TimeCard({ minutes }: Props) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  return (
    <section className="mt-10 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] py-14">
      <div className="flex items-end justify-center gap-7">
        <Segment value={pad(hours)} label="Hours" />
        <Colon />
        <Segment value={pad(mins)} label="Minutes" />
        <Colon />
        <Segment value="00" label="Seconds" />
      </div>
    </section>
  );
}

function Segment({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className="text-[104px] font-bold leading-none tracking-[-0.02em] tabular-nums text-[#18181B]">
        {value}
      </span>
      <span className="mt-4 text-[13px] font-medium uppercase tracking-[0.18em] text-[#8A8A8A]">
        {label}
      </span>
    </div>
  );
}

function Colon() {
  return (
    <span className="pb-9 text-[104px] font-bold leading-none text-[#18181B]" aria-hidden="true">
      :
    </span>
  );
}
