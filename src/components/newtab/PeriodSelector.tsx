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
    <nav aria-label="Reporting period" className="flex items-center justify-center gap-9">
      {periods.map((p) => {
        const active = p.id === value;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(p.id)}
            className={
              active
                ? "rounded-full bg-[#F4F4F5] px-7 py-3 text-[17px] font-medium text-[#18181B]"
                : "rounded-full px-3 py-3 text-[17px] text-[#B9B9BE] transition-colors hover:text-[#18181B]"
            }
          >
            {p.label}
          </button>
        );
      })}
    </nav>
  );
}
