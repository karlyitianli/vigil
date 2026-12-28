import { useEffect, useRef } from "react";
import { X } from "@phosphor-icons/react";

/** Every binding below is verified against the shipped handlers in
    NotesView and DayCalendar. Keys render Mac style, with the Ctrl
    alternative named where both work. */
const GROUPS: { title?: string; rows: [string, string[]][] }[] = [
  {
    rows: [
      ["Split block at cursor", ["Enter"]],
      ["Select all notes", ["⌘", "A"]],
      ["Extend selection across blocks", ["Shift", "↑", "↓", "←", "→"]],
      ["Copy, cut, or paste selection", ["⌘", "C / X / V"]],
      ["Undo or redo", ["⌘", "Z / Shift+Z"]],
      ["New line in block", ["Shift", "Enter"]],
      ["Checkbox, at start of empty block", ["[", "]", "Space"]],
      ["Bullet, at start of empty block", ["-", "Space"]],
      ["Numbered list, at start of empty block", ["1", ".", "Space"]],
      ["Indent block or selection", ["⌘", "]"]],
      ["Outdent block or selection", ["⌘", "["]],
      ["Empty checkbox or list item to text, else outdent or delete", ["Backspace"]],
      ["Delete block, drag handle focused", ["Delete"]],
    ],
  },
  {
    title: "Navigation",
    rows: [
      ["Previous or next day, outside editing", ["←", "→"]],
      ["Move between blocks", ["↑", "↓"]],
      ["First or last block", ["⌘", "↑", "↓"]],
      ["Word left or right", ["⌥", "←", "→"]],
      ["Paragraph start or end", ["⌥", "↑", "↓"]],
      ["Move focus", ["Tab"]],
      ["Open month, week, or day menu", ["↓"]],
      ["Menu: move, first, last", ["↑", "↓", "Home", "End"]],
      ["Menu: choose", ["Enter"]],
      ["Resize panels, divider focused", ["←", "→"]],
      ["Reset panel split, divider focused", ["Home"]],
    ],
  },
  {
    title: "Drag and calendar",
    rows: [
      ["Pick up block or event", ["Space"]],
      ["Move picked-up block", ["↑", "↓"]],
      ["Move picked-up event, 15 minutes", ["↑", "↓"]],
      ["Resize event end, 5 minutes, event focused", ["Shift", "↑", "↓"]],
      ["Drop", ["Space"]],
      ["Cancel drag", ["Esc"]],
    ],
  },
  {
    title: "General",
    rows: [
      ["Notes help and keyboard shortcuts", ["⌘", "/"]],
      ["Close menu or dialog", ["Esc"]],
    ],
  },
];

export default function ShortcutsModal({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Focus lands on the close button, Tab cycles inside the dialog,
  // Escape closes, and focus returns to whatever opened it.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = [
        ...(dialogRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], [tabindex]:not([tabindex="-1"])',
        ) ?? []),
      ].filter((el) => !el.hasAttribute("disabled"));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      opener?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      data-shortcuts-overlay
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/40 px-4 py-10"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Notes help and keyboard shortcuts"
        data-shortcuts-modal
        className="w-full max-w-[520px] rounded-xl border border-border bg-popover text-popover-foreground shadow-xl"
      >
        <div className="flex items-center justify-between px-5 pb-1 pt-4">
          <h2 className="text-[18px] font-semibold leading-[24px] text-ink-strong">
            Notes help
          </h2>
          <button
            type="button"
            ref={closeRef}
            aria-label="Close notes help"
            onClick={onClose}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-faint transition-colors hover:bg-[var(--pill-hover)] hover:text-ink-strong active:bg-[var(--pill-hover)]"
          >
            <X size={16} />
          </button>
        </div>
        <div className="max-h-[min(640px,72dvh)] overflow-y-auto px-5 pb-5">
          <section aria-label="How Notes works" className="mt-2">
            <h3 className="text-[13px] font-medium leading-[18px] text-ink-faint">
              How Notes works
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-[21px] text-ink-body">
              <li>
                Type to create tasks. Start a block with [] and Space for a
                checkbox, or - and Space for a bullet.
              </li>
              <li>
                Put a time in the task, like 9a - 10a or 11p, and it appears
                on the calendar.
              </li>
              <li>Drag a task by its handle onto the calendar to schedule it.</li>
              <li>
                Drag a calendar block to move it, drag its top or bottom
                edge to resize.
              </li>
              <li>
                Arrow keys change days when not editing. The breadcrumb
                jumps by month, week, or day.
              </li>
              <li>
                Your notes and settings are private by default. Notes save
                separately for each day in this browser, and neither notes
                nor settings are sent to a server. Clearing site data or
                cookies for this site can erase them,
                private browsing may not keep them, and they will not appear
                in another browser or on another device. There is no
                account backup yet.
              </li>
            </ul>
          </section>
          <h3 className="mt-6 text-[13px] font-medium leading-[18px] text-ink-faint">
            Keyboard shortcuts
          </h3>
          {GROUPS.map((group, groupIndex) => (
            <section
              key={group.title ?? "editing-shortcuts"}
              aria-label={group.title ?? "Editing shortcuts"}
              className={groupIndex === 0 ? "mt-1" : "mt-4"}
            >
              {group.title ? (
                <h3 className="text-[13px] font-medium leading-[18px] text-ink-faint">
                  {group.title}
                </h3>
              ) : null}
              <dl className="mt-1">
                {group.rows.map(([label, keys]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-6 border-b border-border py-2 last:border-b-0"
                  >
                    <dt className="text-[15px] leading-[20px] text-ink-strong">{label}</dt>
                    <dd className="flex shrink-0 items-center gap-1">
                      {keys.map((key, index) =>
                        key === "or" ? (
                          <span
                            key={`${key}-${index}`}
                            className="px-0.5 text-[12px] leading-[16px] text-ink-faint"
                          >
                            or
                          </span>
                        ) : (
                          <kbd
                            key={`${key}-${index}`}
                            className="rounded-md border border-border bg-[var(--pill-hover)] px-1.5 py-0.5 font-sans text-[12px] leading-[16px] text-ink-body"
                          >
                            {key}
                          </kbd>
                        ),
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
          <p className="mt-4 text-[13px] leading-[18px] text-ink-faint">
            Ctrl works wherever ⌘ is shown.
          </p>
        </div>
      </div>
    </div>
  );
}
