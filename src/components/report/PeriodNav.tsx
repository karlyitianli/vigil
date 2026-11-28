import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PeriodNav({
  label,
  onPrev,
  onNext,
  prevDisabled,
  nextDisabled,
  onLatest,
  showLatest,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
  onLatest?: () => void;
  showLatest?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" onClick={onPrev} disabled={prevDisabled} aria-label="Previous period">
        <ChevronLeft />
      </Button>
      <span className="min-w-0 flex-1 text-center text-base font-semibold sm:text-lg">{label}</span>
      <Button variant="outline" size="icon" onClick={onNext} disabled={nextDisabled} aria-label="Next period">
        <ChevronRight />
      </Button>
      {showLatest && onLatest ? (
        <Button variant="ghost" size="sm" onClick={onLatest}>
          Latest
        </Button>
      ) : null}
    </div>
  );
}
