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

export default function PeriodSelector({ periods, value, onChange }: Props) {
  return (
    <Tabs value={value} onValueChange={onChange}>
      <TabsList className="h-auto w-full justify-center gap-8 rounded-none bg-transparent p-0">
        {periods.map((p) => (
          <TabsTrigger
            key={p.id}
            value={p.id}
            className="h-11 flex-none rounded-full border-0 px-0 py-0 text-[20px] font-medium leading-7 text-[#1A1A1A]/20 shadow-none hover:text-[#1A1A1A]/40 data-[state=active]:bg-[#1A1A1A]/10 data-[state=active]:px-4 data-[state=active]:text-[#1A1A1A] data-[state=active]:shadow-none"
          >
            {p.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
