import { useEffect, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Favicon from "@/components/newtab/Favicon";
import type { DomainRollup } from "@/lib/aggregate";
import { fmtPct } from "@/lib/format";

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50];

/** The mockup's longest bar fills 78.43px of the 128px track (61.27%). */
const TOP_BAR_FILL_PCT = 61.27;

const HEAD_CELL = "h-[38px] px-0 text-[12px] font-medium leading-4 text-[#18181B]";
const BODY_CELL = "px-0 py-0 text-[14px] font-normal leading-5 text-[#18181B]";

export default function TopSites({ rollups }: { rollups: DomainRollup[] }) {
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);

  const pageCount = Math.max(1, Math.ceil(rollups.length / rowsPerPage));

  useEffect(() => {
    setPage(1);
  }, [rollups, rowsPerPage]);

  const start = (page - 1) * rowsPerPage;
  const visible = rollups.slice(start, start + rowsPerPage);
  const topMinutes = rollups[0]?.minutes ?? 0;

  if (rollups.length === 0) {
    return (
      <Card className="rounded-lg border-[#E4E4E7] bg-white py-0 shadow-none">
        <div className="py-16 text-center text-[14px] text-[#52525B]">
          No browsing recorded for this period.
        </div>
      </Card>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden rounded-lg border-[#E4E4E7] bg-white py-0 shadow-none">
      <Table>
        <colgroup>
          <col className="w-[62px]" />
          <col />
          <col className="w-[180px]" />
          <col className="w-[116px]" />
          <col className="w-[220px]" />
        </colgroup>
        <TableHeader>
          <TableRow className="h-[38px] border-b border-[#E4E4E7] bg-[#FAFAFA] hover:bg-[#FAFAFA]">
            <TableHead className={`${HEAD_CELL} pl-4`}>Rank</TableHead>
            <TableHead className={HEAD_CELL}>Website</TableHead>
            <TableHead className={HEAD_CELL}>Category</TableHead>
            <TableHead className={`${HEAD_CELL} text-right`}>Time spent</TableHead>
            <TableHead className={`${HEAD_CELL} pl-8`}>Share</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((row, i) => (
            <TableRow
              key={row.domain}
              className="h-[34px] border-b border-[#E4E4E7] hover:bg-transparent"
            >
              <TableCell className={`${BODY_CELL} pl-4`}>{start + i + 1}</TableCell>
              <TableCell className="px-0 py-0">
                <span className="flex items-center gap-2">
                  <Favicon domain={row.domain} />
                  <span className="truncate text-[14px] font-medium leading-5 text-[#18181B]">
                    {row.domain}
                  </span>
                </span>
              </TableCell>
              <TableCell className="px-0 py-0">
                <Badge className="h-[22px] rounded-md border-0 bg-[#F4F4F5] px-2 py-0 text-[12px] font-medium leading-4 text-[#18181B]">
                  {row.category}
                </Badge>
              </TableCell>
              <TableCell className={`${BODY_CELL} text-right`}>
                {fmtDurationShort(row.minutes)}
              </TableCell>
              <TableCell className="px-0 py-0 pr-4">
                <span className="flex items-center gap-3 pl-8">
                  <span className="h-1.5 w-32 shrink-0 overflow-hidden rounded-[3px] bg-[#F4F4F5]">
                    <span
                      className="block h-full rounded-[3px] bg-[#233E96]"
                      style={{
                        width: `${topMinutes > 0 ? (row.minutes / topMinutes) * TOP_BAR_FILL_PCT : 0}%`,
                      }}
                    />
                  </span>
                  <span className="w-12 text-right text-[14px] font-normal leading-5 tabular-nums text-[#18181B]">
                    {fmtPct(row.share)}
                  </span>
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <div className="flex h-[52px] shrink-0 items-center justify-between border-t border-[#E4E4E7] bg-[#FAFAFA] px-4">
        <label className="flex items-center gap-2 text-[12px] font-normal leading-4 text-[#52525B]">
          Rows per page
          <span className="relative block h-7 w-[54px]">
            <select
              value={rowsPerPage}
              onChange={(e) => setRowsPerPage(Number(e.target.value))}
              className="h-full w-full appearance-none rounded-md border border-[#E4E4E7] bg-white pl-2 pr-1 text-[12px] font-medium leading-4 text-[#18181B] outline-none"
            >
              {ROWS_PER_PAGE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1 top-1/2 size-4 -translate-y-1/2 text-[#52525B]" />
          </span>
        </label>

        <div className="flex items-center gap-4">
          <span className="text-[12px] font-normal leading-4 text-[#52525B]">
            {start + 1}-{Math.min(start + rowsPerPage, rollups.length)} of {rollups.length}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous page"
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 w-7 rounded-md p-0 text-[#1A1A1A] hover:bg-black/5"
            >
              <ChevronLeft />
            </Button>
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                aria-current={n === page ? "page" : undefined}
                className={
                  n === page
                    ? "flex h-7 w-7 items-center justify-center rounded-md bg-[#E9EEFF] text-[12px] font-medium leading-4 text-[#18181B]"
                    : "flex h-7 w-7 items-center justify-center rounded-md text-[12px] font-medium leading-4 text-[#18181B]"
                }
              >
                {n}
              </button>
            ))}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next page"
              disabled={page === pageCount}
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              className="h-7 w-7 rounded-md p-0 text-[#1A1A1A] hover:bg-black/5"
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function fmtDurationShort(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}
