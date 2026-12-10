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
  const measured = useRef(false);

  const measure = () => {
    const list = listRef.current;
    if (!list) return;
    const active = list.querySelector<HTMLElement>(
      '[data-slot="tabs-trigger"][data-state="active"]'
    );
    if (!active) return;
    setPill({ left: active.offsetLeft, width: active.offsetWidth });
    measured.current = true;
  };

  useLayoutEffect(measure, [value, periods]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  return (
    <Tabs value={value} onValueChange={onChange}>
      <TabsList ref={listRef} className="relative h-auto w-full justify-center gap-0 rounded-none bg-transparent p-0">
        <span
          aria-hidden="true"
          className="absolute top-0 h-11 rounded-full bg-[#1A1A1A]/10"
          style={
            pill
              ? {
                  width: pill.width,
                  transform: `translateX(${pill.left}px)`,
                  transition: measured.current
                    ? "transform 200ms ease, width 200ms ease"
                    : undefined,
                }
              : { display: "none" }
          }
        />
        {periods.map((p) => (
          <TabsTrigger
            key={p.id}
            value={p.id}
            className="relative h-11 flex-none rounded-full border-0 bg-transparent px-4 py-0 text-[20px] font-medium leading-7 text-[#1A1A1A]/20 shadow-none hover:text-[#1A1A1A]/40 data-[state=active]:bg-transparent data-[state=active]:text-[#1A1A1A] data-[state=active]:shadow-none"
          >
            {p.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
