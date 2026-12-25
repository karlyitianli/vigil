export type PageWindowItem = number | "ellipsis";

/**
 * Compact pagination window with at most seven slots.
 *
 * Examples for 33 pages:
 * - page 1: 1 2 3 ellipsis 33
 * - page 16: 1 ellipsis 15 16 17 ellipsis 33
 * - page 33: 1 ellipsis 31 32 33
 */
export function pageWindow(page: number, pageCount: number): PageWindowItem[] {
  const total = Math.max(1, Math.floor(pageCount) || 1);
  const current = Math.min(total, Math.max(1, Math.floor(page) || 1));

  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  if (current <= 3) {
    return [1, 2, 3, "ellipsis", total];
  }
  if (current >= total - 2) {
    return [1, "ellipsis", total - 2, total - 1, total];
  }
  return [1, "ellipsis", current - 1, current, current + 1, "ellipsis", total];
}
