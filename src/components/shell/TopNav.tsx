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
}

/** Global navigation from the Dec 22 frames: candle mark left, destinations
    and the Donate button right. Donate is a dead button until Karl picks a
    donation route (see PROJECT_STATUS.md, donate fee research). */
export default function TopNav({ value, onChange }: Props) {
  return (
    <header className="flex h-[72px] items-center justify-between border-b border-border px-5 md:px-10">
      <button
        type="button"
        aria-label="Vigil candle"
        title="Vigil"
        onClick={() => {
          // No-op for now. Karl's future direction: clicking the candle
          // toggles themes (light vs dark etc). The button structure and
          // label are in place so that handler can land here later.
        }}
        className="relative flex h-10 w-[30px] cursor-pointer items-end justify-center overflow-visible"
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

      <nav className="flex items-center gap-5 md:gap-7" aria-label="Primary">
        {DESTINATIONS.map((d) => (
          <button
            key={d.id}
            type="button"
            aria-current={value === d.id ? "page" : undefined}
            onClick={() => onChange(d.id)}
            className={`cursor-pointer text-[15px] leading-5 transition-colors ${
              value === d.id
                ? "font-medium text-[#FAFAFA]"
                : "font-normal text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            {d.label}
          </button>
        ))}
        <button
          type="button"
          className="h-[34px] cursor-pointer rounded-md bg-[#1F53FF] px-3.5 text-[14px] font-medium leading-5 text-white transition-colors hover:bg-[#1a47d9]"
        >
          Donate
        </button>
      </nav>
    </header>
  );
}
