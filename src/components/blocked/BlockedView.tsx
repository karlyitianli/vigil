import { useState } from "react";

import Candle from "@/components/newtab/Candle";
import { logAttempt, normalizeDomain } from "@/lib/blocked";

/**
 * Block page, simple block flow step 2 (Figma v2 frames 03 dark and
 * 04 light, Karl comments Dec 23, 2026). Reached at
 * #blocked?domain=mail.google.com for design review. The extension
 * redirect wiring (declarativeNetRequest) is a later step, no manifest
 * permissions yet. Continue anyway advances to the site for now,
 * until the Choose intent screen is built.
 */
export default function BlockedView({
  domain: rawDomain,
  theme,
  onToggleTheme,
}: {
  domain: string;
  theme: "dark" | "light";
  onToggleTheme: () => void;
}) {
  const normalizedDomain = normalizeDomain(rawDomain);
  const domain = normalizedDomain || "this site";
  // One attempt logged per block page view, counted per domain per day.
  const [attempts] = useState(() => logAttempt(domain));
  const toggleLabel =
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <div className="blocked-fade flex min-h-screen flex-col items-center justify-center bg-background px-5 py-16 text-foreground">
      <button
        type="button"
        aria-label={toggleLabel}
        title={toggleLabel}
        onClick={onToggleTheme}
        className="relative flex h-[120px] w-[80px] cursor-pointer items-end justify-center overflow-visible rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* Same candle as the nav mark, 80px slot scaled up, gust hover
            radius scaled with it. Dark theme blue flame and white wax,
            light theme amber candle on white, per frames 03 and 04. */}
        <span className="absolute bottom-0 left-1/2 w-[52px] origin-bottom -translate-x-1/2 scale-[1.5]">
          <Candle radius={270} />
        </span>
      </button>

      <h1 className="mt-10 text-center text-[32px] font-semibold leading-10 text-ink-strong">
        {domain} is under watch
      </h1>
      <p className="mt-3 text-center text-[15px] leading-6 text-ink-muted">
        {attempts} {attempts === 1 ? "attempt" : "attempts"} today. This site
        is blocked by Vigil.
      </p>

      <div className="mt-10 flex w-full max-w-[600px] flex-col gap-4">
        <button
          type="button"
          onClick={() => {
            window.location.hash = "notes";
          }}
          className="h-11 w-full cursor-pointer rounded-md bg-[var(--donate)] text-[15px] font-medium leading-5 text-white transition-colors hover:bg-[var(--donate-hover)]"
        >
          View notes
        </button>
        <button
          type="button"
          disabled={!normalizedDomain}
          onClick={() => {
            window.location.href = `https://${normalizedDomain}`;
          }}
          className="h-11 w-full cursor-pointer rounded-md border border-border bg-transparent text-[15px] font-medium leading-5 text-foreground transition-colors hover:bg-[var(--pill-hover)]"
        >
          Continue anyway
        </button>
      </div>
    </div>
  );
}
