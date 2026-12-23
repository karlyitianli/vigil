import { useEffect, useLayoutEffect, useRef, useState } from "react";

interface PeriodOption {
  id: string;
  label: string;
}

interface Props {
  periods: PeriodOption[];
  value: string;
  onChange: (id: string) => void;
}

/**
 * Period pills are toggle buttons, not tabs: there is no tabpanel, the
 * whole view below re-renders. The active pill is an absolutely
 * positioned layer that slides under the active button. Labels never
 * move; only the pill animates, and only without reduced motion.
 */
export default function PeriodSelector({ periods, value, onChange }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  const measure = () => {
    const list = listRef.current;
    if (!list) return;
    const active = list.querySelector<HTMLElement>('[data-period][aria-pressed="true"]');
    if (!active) return;
    setPill({ left: active.offsetLeft, width: active.offsetWidth });
  };

  useLayoutEffect(measure, [value, periods]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  return (
    <div
      ref={listRef}
      role="group"
      aria-label="Time period"
      className="relative flex h-auto w-full justify-center gap-1.5 md:gap-2"
    >
      <span
        aria-hidden="true"
        className="period-pill absolute left-0 top-0 h-11 rounded-full bg-secondary"
        style={
          pill
            ? { width: pill.width, transform: `translateX(${pill.left}px)` }
            : { display: "none" }
        }
      />
      {periods.map((p) => (
        <button
          key={p.id}
          type="button"
          data-period={p.id}
          aria-pressed={value === p.id}
          onClick={() => onChange(p.id)}
          className={`relative h-11 flex-none cursor-pointer rounded-full px-2 py-0 text-[15px] font-medium leading-5 transition-colors duration-150 hover:bg-[var(--pill-hover)] hover:text-foreground md:px-4 md:text-[20px] md:leading-7 ${
            value === p.id ? "text-foreground" : "text-muted-foreground"
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
