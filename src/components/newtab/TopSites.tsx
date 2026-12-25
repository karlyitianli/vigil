import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, CaretDown, Check, X } from "@phosphor-icons/react";
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableCaption,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Favicon from "@/components/newtab/Favicon";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import type { DomainRollup } from "@/lib/aggregate";
import { fmtPct } from "@/lib/format";
import {
  isBlockedDomain,
  loadBlockedDomains,
  saveBlockedDomains,
  toggleBlockedDomain,
} from "@/lib/blocked";
import { inExtension } from "@/lib/extension";
import { pageWindow } from "@/lib/pagination";

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50];

const HEAD_CELL = "h-[38px] px-0 text-[12px] font-medium leading-4 text-muted-foreground";
const BODY_CELL = "px-0 py-0 text-[14px] font-normal leading-5 text-foreground";

type SortKey = "rank" | "website" | "status" | "category" | "minutes" | "visits" | "share";
type SortDir = "asc" | "desc";
interface SortState {
  key: SortKey;
  dir: SortDir;
}

/** The direction a column sorts in on first click: numbers big-to-small, words a-to-z. */
const NATURAL_DIR: Record<SortKey, SortDir> = {
  rank: "asc",
  website: "asc",
  // Blocked (0) before Allowed (1) on first click.
  status: "asc",
  category: "asc",
  minutes: "desc",
  visits: "desc",
  share: "desc",
};

/** null -> natural -> opposite -> null. */
function nextSort(current: SortState | null, key: SortKey): SortState | null {
  if (!current || current.key !== key) return { key, dir: NATURAL_DIR[key] };
  const opposite: SortDir = current.dir === "asc" ? "desc" : "asc";
  if (current.dir === NATURAL_DIR[key]) return { key, dir: opposite };
  return null;
}

export default function TopSites({ rollups }: { rollups: DomainRollup[] }) {
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<SortState | null>(null);
  const [blocked, setBlocked] = useState<string[]>(loadBlockedDomains);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    previous: string[];
  } | null>(null);
  const [extensionPopover, setExtensionPopover] = useState<{
    domain: string;
    left: number;
    top: number;
  } | null>(null);
  const extensionPopoverRef = useRef<HTMLDivElement | null>(null);
  const extensionAnchorRef = useRef<HTMLElement | null>(null);
  const toastTimer = useRef<number | null>(null);
  const toastDeadline = useRef(0);
  const toastRemaining = useRef(6000);

  useEffect(() => {
    saveBlockedDomains(blocked);
  }, [blocked]);

  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
  }, []);

  const startToastTimer = (duration: number) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastRemaining.current = duration;
    toastDeadline.current = Date.now() + duration;
    toastTimer.current = window.setTimeout(() => setToast(null), duration);
  };

  const pauseToastTimer = () => {
    if (toastTimer.current === null) return;
    window.clearTimeout(toastTimer.current);
    toastTimer.current = null;
    toastRemaining.current = Math.max(0, toastDeadline.current - Date.now());
  };

  const closeExtensionPopover = () => {
    setExtensionPopover(null);
    extensionAnchorRef.current?.focus();
  };

  useEffect(() => {
    if (!extensionPopover) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeExtensionPopover();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!extensionPopoverRef.current?.contains(event.target as Node)) {
        setExtensionPopover(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [extensionPopover]);

  const toggleStatus = (domain: string, anchor: HTMLElement) => {
    // Web demo: blocking needs the extension (frame 07). The pill
    // shows the popover instead of toggling; existing blocked state
    // stays displayed. Extension origin toggles normally.
    if (!inExtension()) {
      const rect = anchor.getBoundingClientRect();
      const width = Math.min(320, window.innerWidth - 32);
      extensionAnchorRef.current = anchor;
      setExtensionPopover({
        domain,
        left: Math.max(16, Math.min(rect.left, window.innerWidth - width - 16)),
        top: Math.min(rect.bottom + 8, window.innerHeight - 220),
      });
      return;
    }
    const wasBlocked = isBlockedDomain(domain, blocked);
    // No permission prompt: the worker redirects blocked tabs with
    // the tabs permission Vigil already has.
    const previous = blocked;
    setBlocked(toggleBlockedDomain(blocked, domain));
    setToast({
      id: Date.now(),
      message: `Successfully ${wasBlocked ? "allowed" : "blocked"} ${domain}`,
      previous,
    });
    startToastTimer(6000);
  };

  const undoToast = () => {
    if (!toast) return;
    setBlocked(toast.previous);
    setToast(null);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = null;
  };

  const pageCount = Math.max(1, Math.ceil(rollups.length / rowsPerPage));
  const currentPage = Math.min(page, pageCount);

  useEffect(() => {
    setPage(1);
  }, [rollups, rowsPerPage, sort]);

  // Rank is the site's position in the default (time-descending) order.
  const sorted = useMemo(() => {
    const rows = rollups.map((row, rank) => ({ ...row, rank }));
    if (!sort) return rows;
    const dir = sort.dir === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      switch (sort.key) {
        case "rank":
          return dir * (a.rank - b.rank);
        case "website":
          return dir * a.domain.localeCompare(b.domain);
        case "status": {
          const aStatus = isBlockedDomain(a.domain, blocked) ? 0 : 1;
          const bStatus = isBlockedDomain(b.domain, blocked) ? 0 : 1;
          // Time spent descending breaks ties within a status, either direction.
          return dir * (aStatus - bStatus) || b.minutes - a.minutes;
        }
        case "category":
          return dir * a.category.localeCompare(b.category);
        case "minutes":
          return dir * (a.minutes - b.minutes);
        case "visits":
          return dir * (a.sessions - b.sessions);
        case "share":
          return dir * (a.share - b.share);
      }
    });
    return rows;
  }, [rollups, sort, blocked]);

  const start = (currentPage - 1) * rowsPerPage;
  const visible = sorted.slice(start, start + rowsPerPage);
  if (rollups.length === 0) {
    return (
      <Card className="rounded-lg border-border bg-[var(--surface)] py-0 shadow-none">
        <div className="py-16 text-center text-[14px] text-muted-foreground">
          No browsing recorded for this period.
        </div>
      </Card>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden rounded-lg border-border bg-[var(--surface)] py-0 shadow-none">
      <Table>
        <TableCaption className="sr-only">
          Top sites by tracked time for the selected period
        </TableCaption>
        <colgroup>
          <col className="w-[44px] md:w-[62px]" />
          <col />
          <col className="w-[116px] md:w-[132px]" />
          <col className="hidden w-[180px] md:table-column" />
          <col className="hidden w-[88px] md:table-column" />
          <col className="w-[76px] md:w-[116px]" />
          <col className="hidden w-[220px] md:table-column" />
        </colgroup>
        <TableHeader>
          <TableRow className="h-[38px] border-b border-border bg-[var(--surface-band)] hover:bg-[var(--surface-band)]">
            <SortHead label="Rank" className={HEAD_CELL} pad="pl-4" sortKey="rank" sort={sort} onSort={setSort} />
            <SortHead label="Website" className={HEAD_CELL} pad="pl-4" sortKey="website" sort={sort} onSort={setSort} />
            <SortHead label="Status" className={HEAD_CELL} pad="pl-4" sortKey="status" sort={sort} onSort={setSort} />
            <SortHead label="Category" className={`${HEAD_CELL} hidden md:table-cell`} pad="pl-4" sortKey="category" sort={sort} onSort={setSort} />
            <SortHead
              label="Visits"
              className={`${HEAD_CELL} hidden md:table-cell`}
              pad="pl-4"
              sortKey="visits"
              sort={sort}
              onSort={setSort}
            />
            <SortHead
              label="Time spent"
              className={HEAD_CELL}
              pad="pr-4"
              align="right"
              sortKey="minutes"
              sort={sort}
              onSort={setSort}
            />
            <SortHead label="Share of time" className={`${HEAD_CELL} hidden md:table-cell`} pad="pl-4" sortKey="share" sort={sort} onSort={setSort} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((row) => (
            <TableRow
              key={row.domain}
              onClick={() => window.open(`https://${row.domain}`, "_blank", "noopener")}
              className="group h-[34px] cursor-pointer border-b border-border hover:bg-muted"
            >
              <TableCell className={`${BODY_CELL} pl-4`}>{row.rank + 1}</TableCell>
              <DomainCell row={row} />
              <TableCell className="px-0 py-0 pl-4">
                <StatusPill
                  domain={row.domain}
                  blocked={isBlockedDomain(row.domain, blocked)}
                  onToggle={(anchor) => toggleStatus(row.domain, anchor)}
                />
              </TableCell>
              <TableCell className="hidden px-0 py-0 pl-4 md:table-cell">
                <Badge className="h-[22px] rounded-md border-0 bg-accent px-2 py-0 text-[12px] font-medium leading-4 text-foreground">
                  {row.category}
                </Badge>
              </TableCell>
              <TableCell className={`${BODY_CELL} hidden pl-4 tabular-nums md:table-cell`}>
                {row.sessions}
              </TableCell>
              <TableCell className={`${BODY_CELL} text-right pr-4`}>
                {fmtDurationShort(row.minutes)}
              </TableCell>
              <TableCell className="hidden px-0 py-0 pr-4 md:table-cell">
                <span className="flex items-center gap-1 pl-4">
                  <span className="h-1.5 w-32 shrink-0 overflow-hidden rounded-[3px] bg-muted">
                    <span
                      className="block h-full rounded-[3px] bg-chart-1"
                      style={{
                        // The bar IS the label: the row's real share of the period's time, so
                      // every bar on the page sums to 100%.
                      width: `${row.share * 100}%`,
                      }}
                    />
                  </span>
                  <span className="w-12 text-right text-[14px] font-normal leading-5 tabular-nums text-foreground">
                    {fmtPct(row.share)}
                  </span>
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <div className="flex h-[52px] min-w-0 shrink-0 items-center justify-between gap-4 whitespace-nowrap border-t border-border bg-[var(--surface-band)] px-4">
        <label className="hidden shrink-0 items-center gap-2 whitespace-nowrap text-[12px] font-normal leading-4 text-muted-foreground md:flex">
          Rows per page
          <span className="relative block h-7 w-[54px]">
            <select
              value={rowsPerPage}
              onChange={(e) => setRowsPerPage(Number(e.target.value))}
              className="h-full w-full appearance-none rounded-md border border-border bg-[var(--surface)] pl-2 pr-1 text-[12px] font-medium leading-4 text-foreground"
            >
              {ROWS_PER_PAGE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          </span>
        </label>

        <div className="ml-auto flex shrink-0 items-center gap-3 whitespace-nowrap md:gap-4">
          <span className="whitespace-nowrap text-[12px] font-normal leading-4 tabular-nums text-muted-foreground">
            {start + 1}-{Math.min(start + rowsPerPage, rollups.length)} of {rollups.length}
          </span>
          <nav aria-label="Top sites pages" className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous page"
              disabled={currentPage === 1}
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              className="h-7 w-7 rounded-md p-0 text-foreground hover:bg-foreground/10 dark:hover:bg-foreground/10"
            >
              <ChevronLeft />
            </Button>
            <span className="whitespace-nowrap px-1 text-[12px] font-medium leading-4 tabular-nums text-foreground md:hidden">
              Page {currentPage} of {pageCount}
            </span>
            <span className="hidden items-center gap-1.5 md:flex">
              {pageWindow(currentPage, pageCount).map((item, index) =>
                item === "ellipsis" ? (
                  <span
                    key={`ellipsis-${index}`}
                    aria-hidden="true"
                    className="flex h-7 w-7 items-center justify-center text-[12px] font-medium leading-4 text-muted-foreground"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPage(item)}
                    aria-label={`Go to page ${item}`}
                    aria-current={item === currentPage ? "page" : undefined}
                    className={
                      item === currentPage
                        ? "flex h-7 min-w-7 items-center justify-center rounded-md bg-primary px-1 text-[12px] font-medium leading-4 tabular-nums text-primary-foreground"
                        : "flex h-7 min-w-7 cursor-pointer items-center justify-center rounded-md px-1 text-[12px] font-medium leading-4 tabular-nums text-foreground transition-colors hover:bg-foreground/10"
                    }
                  >
                    {item}
                  </button>
                ),
              )}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next page"
              disabled={currentPage === pageCount}
              onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
              className="h-7 w-7 rounded-md p-0 text-foreground hover:bg-foreground/10 dark:hover:bg-foreground/10"
            >
              <ChevronRight />
            </Button>
          </nav>
        </div>
      </div>
      {extensionPopover && (
        <div
          ref={extensionPopoverRef}
          role="dialog"
          aria-label="Blocking needs the extension"
          className="fixed z-50 w-[min(320px,calc(100vw-32px))] rounded-lg border border-border bg-popover p-4 text-popover-foreground shadow-lg"
          style={{ left: extensionPopover.left, top: extensionPopover.top }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-[15px] font-semibold leading-5">
              Blocking needs the extension
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={closeExtensionPopover}
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-[var(--pill-hover)] hover:text-foreground"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-2 text-[14px] font-normal leading-5 text-muted-foreground">
            This web demo shows your time only. The Vigil extension is
            what blocks sites like {extensionPopover.domain}.
          </p>
          <button
            type="button"
            disabled
            title="Extension link coming soon"
            className="mt-4 h-9 w-full cursor-not-allowed rounded-md bg-[var(--donate)] text-[14px] font-medium leading-5 text-white opacity-50"
          >
            Get the extension
          </button>
        </div>
      )}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          onMouseEnter={pauseToastTimer}
          onMouseLeave={() => startToastTimer(toastRemaining.current)}
          onFocus={pauseToastTimer}
          onBlur={() => startToastTimer(toastRemaining.current)}
          className="fixed bottom-6 left-1/2 z-50 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-6 rounded-lg border border-border bg-popover px-4 py-3 text-[14px] leading-5 text-popover-foreground shadow-lg"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Check size={16} aria-hidden="true" className="shrink-0" />
            <span className="truncate">{toast.message}</span>
          </span>
          <button
            type="button"
            onClick={undoToast}
            className="shrink-0 cursor-pointer font-medium text-[var(--accent-strong)] hover:underline"
          >
            Undo
          </button>
        </div>
      )}
    </Card>
  );
}

function StatusPill({
  domain,
  blocked,
  onToggle,
}: {
  domain: string;
  blocked: boolean;
  onToggle: (anchor: HTMLElement) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={blocked}
      aria-label={`${blocked ? "Allow" : "Block"} ${domain}`}
      title={blocked ? "Click to allow" : "Click to block"}
      onClick={(event) => {
        event.stopPropagation();
        onToggle(event.currentTarget);
      }}
      className="flex h-[22px] w-fit cursor-pointer items-center gap-1 rounded-md border border-border bg-transparent px-2 py-0 text-[12px] font-medium leading-4 text-foreground transition-colors hover:bg-[var(--pill-hover)]"
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full ${blocked ? "bg-red-500" : "bg-[#34d37a]"}`}
      />
      <span>{blocked ? "Blocked" : "Allowed"}</span>
      <CaretDown size={12} aria-hidden="true" className="shrink-0" />
    </button>
  );
}


/** Website cell: the domain is a real link. URL paths are a mouse-hover
    extra only, removed from keyboard and accessibility access at Karl's
    direction on Dec 22, 2026. */
function DomainCell({ row }: { row: DomainRollup & { rank: number } }) {
  const [open, setOpen] = useState(false);
  const hasPaths = !!row.paths && row.paths.length > 0;
  return (
    <TableCell
      className="group/cell px-0 py-0 pl-4"
      onMouseEnter={() => hasPaths && setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span className="flex items-center gap-2">
        <Favicon domain={row.domain} />
        <a
          href={`https://${row.domain}`}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open ${row.domain} in a new tab`}
          onClick={(e) => e.stopPropagation()}
          className="truncate text-[14px] font-medium leading-5 text-foreground group-hover/cell:underline group-hover/cell:decoration-2 group-hover/cell:decoration-dotted group-hover/cell:decoration-muted-foreground group-hover/cell:underline-offset-2"
        >
          {row.domain}
        </a>
        {hasPaths ? (
          <HoverCard open={open} onOpenChange={setOpen}>
            <HoverCardTrigger asChild>
              <span
                aria-hidden="true"
                tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-foreground"
              >
                <ArrowUpRight
                  size={16}
                  className="opacity-0 transition-opacity group-hover:opacity-100"
                />
              </span>
            </HoverCardTrigger>
            <HoverCardContent
              aria-hidden="true"
              className="w-[300px] rounded-lg p-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="px-2.5 pb-1 pt-1.5 text-[13px] font-normal leading-4 text-muted-foreground">
                URL paths
              </p>
              <ul>
                {row.paths!.map((path, i) => (
                  <li key={path.path}>
                    <a
                      href={`https://${row.domain}${path.path}`}
                      target="_blank"
                      rel="noreferrer"
                      tabIndex={-1}
                      aria-hidden="true"
                      onClick={(e) => e.currentTarget.blur()}
                      className="group/path flex h-[38px] items-center gap-2.5 rounded-md px-2.5 transition-colors hover:bg-muted"
                    >
                      <span className="w-2.5 text-[14px] leading-5 text-muted-foreground">
                        {i + 1}
                      </span>
                      <span className="flex-1 truncate text-[14px] leading-5 text-foreground group-hover/path:text-chart-1 dark:group-hover/path:text-white">
                        {path.path}
                      </span>
                      <ExternalLink
                        size={16}
                        strokeWidth={1.75}
                        className="shrink-0 text-muted-foreground group-hover/path:text-foreground"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </HoverCardContent>
          </HoverCard>
        ) : (
          <ArrowUpRight
            size={16}
            aria-hidden="true"
            className="shrink-0 text-foreground opacity-0 transition-opacity group-hover:opacity-100"
          />
        )}
      </span>
    </TableCell>
  );
}

function fmtDurationShort(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

interface SortHeadProps {
  label: string;
  className: string;
  pad?: string;
  sortKey: SortKey;
  align?: "left" | "right";
  sort: SortState | null;
  onSort: (next: SortState | null) => void;
}

function SortHead({ label, className, pad = "", sortKey, align = "left", sort, onSort }: SortHeadProps) {
  const active = sort !== null && sort.key === sortKey;
  const Icon = active ? (sort.dir === "asc" ? ArrowUp : ArrowDown) : null;
  return (
    <TableHead
      scope="col"
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
      className={className}
    >
      <button
        type="button"
        onClick={() => onSort(nextSort(sort, sortKey))}
        aria-label={`Sort by ${label.toLowerCase()}${active ? `, currently ${sort.dir === "asc" ? "ascending" : "descending"}` : ""}`}
        className={`flex h-full w-full cursor-pointer items-center gap-1 hover:bg-foreground/10 ${pad} ${
          align === "right" ? "justify-end" : ""
        }`}
      >
        {label}
        {Icon !== null && (
          <Icon size={12} className="text-foreground" aria-hidden="true" />
        )}
      </button>
    </TableHead>
  );
}
