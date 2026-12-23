import Candle from "@/components/newtab/Candle";

export type Destination = "time" | "notes" | "about";

const DESTINATIONS: { id: Destination; label: string }[] = [
  { id: "time", label: "Time" },
  { id: "notes", label: "Notes" },
  { id: "about", label: "About" },
];

interface Props {
  value: Destination;
  onChange: (next: Destination) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
}

/** Global navigation from the Dec 22 frames: candle mark left, destinations
    and the Donate button right. Donate is a dead button until Karl picks a
    donation route (see PROJECT_STATUS.md, donate fee research). */
export default function TopNav({ value, onChange, theme, onToggleTheme }: Props) {
  const toggleLabel =
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return (
    <header className="flex h-[72px] items-center justify-between border-b border-border px-3 sm:px-5 md:px-10">
      <button
        type="button"
        aria-label={toggleLabel}
        title={toggleLabel}
        onClick={onToggleTheme}
        className="relative flex h-10 w-[30px] cursor-pointer items-end justify-center overflow-visible rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* The exact same candle as the full-size version, original 80px
            slot, halo, glow, and gust hover shiver included, uniformly
            scaled to 40px height. Transform origin is the base so the
            wax sits on the same baseline as the frame's mark. The gust
            radius is in screen px, so it halves with the mark. */}
        <span className="absolute bottom-0 left-1/2 w-[52px] origin-bottom -translate-x-1/2 scale-50">
          <Candle radius={90} />
        </span>
      </button>

      <nav className="flex items-center gap-2.5 sm:gap-5 md:gap-7" aria-label="Primary">
        {DESTINATIONS.map((d) => (
          <button
            key={d.id}
            type="button"
            aria-current={value === d.id ? "page" : undefined}
            onClick={() => onChange(d.id)}
            className={`flex min-h-6 cursor-pointer items-center px-1 text-[15px] leading-5 transition-colors ${
              value === d.id
                ? "font-medium text-ink-strong"
                : "font-normal text-ink-muted hover:text-ink-strong"
            }`}
          >
            {d.label}
          </button>
        ))}
        <button
          type="button"
          className="h-[34px] cursor-pointer rounded-md bg-[var(--donate)] px-2.5 text-[14px] sm:px-3.5 font-medium leading-5 text-white transition-colors hover:bg-[var(--donate-hover)]"
        >
          Donate
        </button>
      </nav>
    </header>
  );
}
