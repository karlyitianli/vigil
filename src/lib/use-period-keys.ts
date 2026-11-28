import { useEffect } from "react";

/**
 * Left and right arrow keys move between periods. Ignored while typing, while
 * a modifier is held, and inside the tab list (Radix uses arrows there to
 * move between tabs).
 */
export function usePeriodKeys(
  onPrev: () => void,
  onNext: () => void,
  canPrev = true,
  canNext = true
) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.isContentEditable) return;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (target.closest('[role="tablist"]')) return;
      if (e.key === "ArrowLeft" && canPrev) {
        e.preventDefault();
        onPrev();
      } else if (e.key === "ArrowRight" && canNext) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onPrev, onNext, canPrev, canNext]);
}
