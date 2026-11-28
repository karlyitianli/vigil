import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PeriodNav({
  label,
  onPrev,
  onNext,
  prevDisabled,
  nextDisabled,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" onClick={onPrev} disabled={prevDisabled} aria-label="Previous period">
        <ChevronLeft />
      </Button>
      <span className="min-w-44 text-center text-lg font-semibold">{label}</span>
      <Button variant="outline" size="icon" onClick={onNext} disabled={nextDisabled} aria-label="Next period">
        <ChevronRight />
      </Button>
    </div>
  );
}
