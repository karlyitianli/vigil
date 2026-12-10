import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import Favicon from "@/components/newtab/Favicon";
import type { DomainRollup } from "@/lib/aggregate";
import { fmtPct } from "@/lib/format";

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50];

const GRID =
  "grid grid-cols-[56px_minmax(0,1fr)_150px_120px_230px] items-center gap-x-4 px-6";

export default function TopSites({ rollups }: { rollups: DomainRollup[] }) {
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);

  const pageCount = Math.max(1, Math.ceil(rollups.length / rowsPerPage));

  useEffect(() => {
    setPage(1);
  }, [rollups, rowsPerPage]);

  const start = (page - 1) * rowsPerPage;
  const visible = rollups.slice(start, start + rowsPerPage);
  const topShare = useMemo(() => rollups[0]?.share ?? 0, [rollups]);

  if (rollups.length === 0) {
    return (
      <div className="rounded-xl border border-[#E4E4E7] bg-white py-16 text-center text-[15px] text-[#52525B]">
        No browsing recorded for this period.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
      <div className={`${GRID} border-b border-[#E4E4E7] bg-[#FAFAFA] py-4 text-[15px] font-medium text-[#18181B]`}>
        <span>Rank</span>
        <span>Website</span>
        <span>Category</span>
        <span className="text-right">Time spent</span>
        <span>Share</span>
      </div>

      <ul>
        {visible.map((row, i) => (
          <li
            key={row.domain}
            className={`${GRID} h-[58px] border-b border-[#F4F4F5] text-[15px] last:border-b-0`}
          >
            <span className="text-[#18181B]">{start + i + 1}</span>
            <span className="flex min-w-0 items-center gap-2.5">
              <Favicon domain={row.domain} />
              <span className="truncate text-[#18181B]">{row.domain}</span>
            </span>
            <span>
              <span className="inline-flex items-center rounded-md bg-[#F4F4F5] px-2.5 py-1 text-[13px] font-medium text-[#18181B]">
                {row.category}
              </span>
            </span>
            <span className="text-right text-[#18181B]">{fmtDurationShort(row.minutes)}</span>
            <span className="flex items-center gap-3">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F4F4F5]">
                <span
                  className="block h-full rounded-full bg-[#233E96]"
                  style={{ width: `${topShare > 0 ? (row.share / topShare) * 100 : 0}%` }}
                />
              </span>
              <span className="w-14 text-right tabular-nums text-[#18181B]">{fmtPct(row.share)}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between border-t border-[#E4E4E7] bg-[#FAFAFA] px-6 py-3">
        <label className="flex items-center gap-3 text-[14px] text-[#52525B]">
          Rows per page
          <select
            value={rowsPerPage}
            onChange={(e) => setRowsPerPage(Number(e.target.value))}
            className="rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-[14px] text-[#18181B] outline-none"
          >
            {ROWS_PER_PAGE_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-2">
          <span className="mr-2 text-[14px] text-[#52525B]">
            {start + 1}-{Math.min(start + rowsPerPage, rollups.length)} of {rollups.length}
          </span>
          <PageButton
            label="Previous page"
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </PageButton>
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setPage(n)}
              aria-current={n === page ? "page" : undefined}
              className={
                n === page
                  ? "flex h-8 w-8 items-center justify-center rounded-md bg-[#E9EEFF] text-[14px] font-medium text-[#233E96]"
                  : "flex h-8 w-8 items-center justify-center rounded-md text-[14px] text-[#18181B] hover:bg-[#F4F4F5]"
              }
            >
              {n}
            </button>
          ))}
          <PageButton
            label="Next page"
            disabled={page === pageCount}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </PageButton>
        </div>
      </div>
    </div>
  );
}

function PageButton({
  children,
  label,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center rounded-md text-[#18181B] disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function fmtDurationShort(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}
