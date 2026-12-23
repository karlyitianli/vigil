import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
 * The active pill is an absolutely-positioned layer that slides under the
 * active tab. Labels never move; only the pill animates.
 */
export default function PeriodSelector({ periods, value, onChange }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  const measure = () => {
    const list = listRef.current;
    if (!list) return;
    const active = list.querySelector<HTMLElement>(
      '[data-slot="tabs-trigger"][data-state="active"]'
    );
    if (!active) return;
    setPill({ left: active.offsetLeft, width: active.offsetWidth });
  };

  useLayoutEffect(measure, [value, periods]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  return (
    <Tabs value={value} onValueChange={onChange}>
      <TabsList ref={listRef} className="relative h-auto w-full justify-center gap-1.5 rounded-none bg-transparent p-0 md:gap-2">
        <span
          aria-hidden="true"
          className="absolute left-0 top-0 h-11 rounded-full bg-secondary"
          style={
            pill
              ? {
                  width: pill.width,
                  transform: `translateX(${pill.left}px)`,
                  transition: "transform 200ms ease, width 200ms ease",
                }
              : { display: "none" }
          }
        />
        {periods.map((p) => (
          <TabsTrigger
            key={p.id}
            value={p.id}
            className="relative h-11 flex-none rounded-full border-0 bg-transparent px-2 py-0 text-[15px] font-medium leading-5 md:px-4 md:text-[20px] md:leading-7 text-muted-foreground shadow-none transition-colors duration-150 hover:bg-[var(--pill-hover)] hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
          >
            {p.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
